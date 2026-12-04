import { Router } from 'express';
import { one, all, run, uid, now, tx } from '../db.ts';
import { hashPassword, verifyPassword, createSession, destroySession, toUser, requireAuth, rateLimit } from '../auth.ts';
import { HttpError, INVITATION_SELECT, toInvitation, addMember, memberRoleFor, notify, notifyManagers } from '../access.ts';
import { str, email as emailField, num } from '../validate.ts';

export const accounts = Router();

accounts.post('/auth/register', rateLimit(20, 15 * 60_000), (req, res) => {
  const name = str(req.body.name, 'Name', { min: 2, max: 80 });
  const email = emailField(req.body.email);
  const password = str(req.body.password, 'Password', { min: 8, max: 200, trim: false });
  const role = req.body.role === 'lecturer' ? 'lecturer' : 'student';
  const institution = str(req.body.institution ?? '', 'Institution', { max: 120 });
  if (one('SELECT 1 FROM users WHERE email = ?', email)) {
    throw new HttpError(409, 'An account with this email already exists. Try signing in.');
  }
  const id = uid();
  run(
    `INSERT INTO users (id, name, email, password_hash, role, institution, created_at) VALUES (?,?,?,?,?,?,?)`,
    id,
    name,
    email,
    hashPassword(password),
    role,
    institution,
    now(),
  );
  createSession(res, id);
  const pending = one<{ n: number }>("SELECT COUNT(*) AS n FROM invitations WHERE email = ? AND status = 'pending'", email)!.n;
  res.status(201).json({ user: toUser(one('SELECT * FROM users WHERE id = ?', id)), pendingInvitations: pending });
});

accounts.post('/auth/login', rateLimit(30, 15 * 60_000), (req, res) => {
  const email = emailField(req.body.email);
  const password = String(req.body.password ?? '');
  const row = one('SELECT * FROM users WHERE email = ?', email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new HttpError(401, 'That email and password combination is not correct.');
  }
  createSession(res, row.id);
  res.json({ user: toUser(row) });
});

accounts.post('/auth/logout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

accounts.get('/auth/me', (req, res) => {
  res.json({ user: req.user ?? null });
});

accounts.patch('/me', requireAuth, (req, res) => {
  const u = req.user!;
  const b = req.body ?? {};
  const name = b.name !== undefined ? str(b.name, 'Name', { min: 2, max: 80 }) : u.name;
  const institution = b.institution !== undefined ? str(b.institution, 'Institution', { max: 120 }) : u.institution;
  const department = b.department !== undefined ? str(b.department, 'Department', { max: 120 }) : u.department;
  const matricNo = b.matricNo !== undefined ? str(b.matricNo, 'Matric number', { max: 40 }) : u.matricNo;
  const currency = b.currency !== undefined ? str(b.currency, 'Currency', { min: 1, max: 6 }) : u.currency;
  const costPerPage = b.costPerPage !== undefined ? num(b.costPerPage, 'Cost per page', 0, 100000) : u.costPerPage;
  const bindingCost = b.bindingCost !== undefined ? num(b.bindingCost, 'Binding cost', 0, 1000000) : u.bindingCost;
  run(
    `UPDATE users SET name=?, institution=?, department=?, matric_no=?, currency=?, cost_per_page=?, binding_cost=? WHERE id=?`,
    name,
    institution,
    department,
    matricNo,
    currency,
    costPerPage,
    bindingCost,
    u.id,
  );
  res.json({ user: toUser(one('SELECT * FROM users WHERE id = ?', u.id)) });
});

accounts.post('/me/password', requireAuth, (req, res) => {
  const row = one('SELECT password_hash FROM users WHERE id = ?', req.user!.id)!;
  if (!verifyPassword(String(req.body.currentPassword ?? ''), row.password_hash)) {
    throw new HttpError(400, 'Your current password is not correct.');
  }
  const next = str(req.body.newPassword, 'New password', { min: 8, max: 200, trim: false });
  run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(next), req.user!.id);
  res.json({ ok: true });
});

// ---- Invitations addressed to me ----

accounts.get('/invitations', requireAuth, (req, res) => {
  const rows = all(`${INVITATION_SELECT} WHERE i.email = ? AND i.status = 'pending' ORDER BY i.created_at DESC`, req.user!.email);
  res.json({ invitations: rows.map(toInvitation) });
});

accounts.post('/invitations/:id/:action', requireAuth, (req, res) => {
  const { id, action } = req.params;
  if (action !== 'accept' && action !== 'decline') throw new HttpError(404, 'Unknown action.');
  const inv = one(`${INVITATION_SELECT} WHERE i.id = ?`, id);
  if (!inv || inv.email.toLowerCase() !== req.user!.email.toLowerCase()) throw new HttpError(404, 'Invitation not found.');
  if (inv.status !== 'pending') throw new HttpError(409, 'This invitation has already been answered.');
  const user = req.user!;
  tx(() => {
    run('UPDATE invitations SET status = ?, responded_at = ? WHERE id = ?', action === 'accept' ? 'accepted' : 'declined', now(), id);
    if (action === 'accept') addMember(inv.workspace_id, user.id, memberRoleFor(user.role));
  });
  if (action === 'accept') {
    notifyManagers(
      inv.workspace_id,
      user.id,
      'member_joined',
      `${user.name} joined ${inv.workspace_name}`,
      user.role === 'lecturer' ? 'A lecturer accepted your invitation and can now review submissions.' : 'They accepted your invitation.',
      `/w/${inv.workspace_id}/people`,
    );
  } else {
    notify(inv.invited_by, 'invite_declined', `${user.name} declined your invitation`, inv.workspace_name, `/w/${inv.workspace_id}/people`);
  }
  res.json({ ok: true, workspaceId: inv.workspace_id });
});

// ---- Pilot requests from the landing page ----

accounts.post('/leads', rateLimit(10, 60 * 60_000), (req, res) => {
  const b = req.body ?? {};
  run(
    `INSERT INTO leads (id, name, email, institution, role, students, message, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    uid(),
    str(b.name, 'Name', { min: 2, max: 80 }),
    emailField(b.email),
    str(b.institution, 'Institution', { min: 2, max: 160 }),
    str(b.role ?? '', 'Role', { max: 80 }),
    b.students ? Math.round(num(b.students, 'Number of students', 0, 1_000_000)) : null,
    str(b.message ?? '', 'Message', { max: 2000 }),
    now(),
  );
  res.status(201).json({ ok: true });
});
