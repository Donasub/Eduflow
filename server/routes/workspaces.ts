import { Router } from 'express';
import { one, all, run, uid, now, tx, newInviteCode } from '../db.ts';
import { requireAuth } from '../auth.ts';
import {
  HttpError,
  requireMember,
  requireManager,
  workspaceSummary,
  toMilestone,
  toInvitation,
  INVITATION_SELECT,
  addMember,
  memberRoleFor,
  notify,
  notifyManagers,
  membership,
} from '../access.ts';
import { str, date, emailList } from '../validate.ts';
import type { Member, ProgressMatrix, WorkspaceDetail } from '../../shared/types.ts';

export const workspaces = Router();

export const TEMPLATES: Record<string, { title: string; description: string; weeks: number }[]> = {
  fyp: [
    { title: 'Project Proposal', description: 'Topic, problem statement, aims and objectives.', weeks: 2 },
    { title: 'Chapter 1: Introduction', description: 'Background, problem, objectives, scope and significance.', weeks: 4 },
    { title: 'Chapter 2: Literature Review', description: 'Review of related work and theoretical framework.', weeks: 7 },
    { title: 'Chapter 3: Methodology', description: 'Research design, data collection and analysis plan.', weeks: 10 },
    { title: 'Chapter 4: Results & Discussion', description: 'Findings, implementation and analysis.', weeks: 14 },
    { title: 'Chapter 5: Conclusion', description: 'Summary, recommendations and further work.', weeks: 17 },
    { title: 'Final Draft', description: 'Complete project, formatted for the department.', weeks: 20 },
  ],
  coursework: [
    { title: 'Assignment 1', description: '', weeks: 2 },
    { title: 'Assignment 2', description: '', weeks: 5 },
    { title: 'Term Paper', description: '', weeks: 9 },
  ],
  paper: [
    { title: 'Outline', description: 'Structure and key arguments.', weeks: 1 },
    { title: 'First Draft', description: '', weeks: 4 },
    { title: 'Final Draft', description: '', weeks: 7 },
  ],
  blank: [],
};

function addWeeks(weeks: number) {
  const d = new Date(Date.now() + weeks * 7 * 86400_000);
  return d.toISOString().slice(0, 10);
}

/** Creates invitations, notifying anyone who already has an account. Returns emails invited. */
export function inviteEmails(workspaceId: string, inviterId: string, inviterName: string, emails: string[]) {
  const ws = one('SELECT * FROM workspaces WHERE id = ?', workspaceId)!;
  const invited: string[] = [];
  const skipped: { email: string; reason: string }[] = [];
  for (const email of emails) {
    const existingUser = one('SELECT id FROM users WHERE email = ?', email);
    if (existingUser && membership(workspaceId, existingUser.id)) {
      skipped.push({ email, reason: 'already a member' });
      continue;
    }
    if (one("SELECT 1 FROM invitations WHERE workspace_id = ? AND email = ? AND status = 'pending'", workspaceId, email)) {
      skipped.push({ email, reason: 'already invited' });
      continue;
    }
    run(
      'INSERT INTO invitations (id, workspace_id, email, invited_by, status, created_at) VALUES (?,?,?,?,?,?)',
      uid(),
      workspaceId,
      email,
      inviterId,
      'pending',
      now(),
    );
    if (existingUser) {
      notify(
        existingUser.id,
        'invitation',
        `${inviterName} invited you to ${ws.name}`,
        ws.kind === 'project' ? 'You have been asked to assess this project.' : 'Join to submit your work digitally.',
        '/inbox',
      );
    }
    invited.push(email);
  }
  return { invited, skipped };
}

workspaces.use(requireAuth);

workspaces.get('/workspaces', (req, res) => {
  const rows = all(
    `SELECT w.* FROM workspaces w JOIN memberships m ON m.workspace_id = w.id WHERE m.user_id = ? ORDER BY w.created_at DESC`,
    req.user!.id,
  );
  res.json({ workspaces: rows.map((w) => workspaceSummary(w, req.user!.id)) });
});

workspaces.post('/workspaces', (req, res) => {
  const user = req.user!;
  const name = str(req.body.name, 'Workspace name', { min: 2, max: 100 });
  const description = str(req.body.description ?? '', 'Description', { max: 500 });
  const template = TEMPLATES[req.body.template] ? req.body.template : user.role === 'lecturer' ? 'fyp' : 'paper';
  const emails = emailList(req.body.inviteEmails ?? []).filter((e) => e !== user.email.toLowerCase());
  const kind = user.role === 'lecturer' ? 'class' : 'project';
  const id = uid();
  tx(() => {
    run(
      'INSERT INTO workspaces (id, name, description, kind, owner_id, invite_code, created_at) VALUES (?,?,?,?,?,?,?)',
      id,
      name,
      description,
      kind,
      user.id,
      newInviteCode(),
      now(),
    );
    addMember(id, user.id, memberRoleFor(user.role));
    TEMPLATES[template].forEach((m, i) => {
      run(
        'INSERT INTO milestones (id, workspace_id, title, description, due_date, position) VALUES (?,?,?,?,?,?)',
        uid(),
        id,
        m.title,
        m.description,
        addWeeks(m.weeks),
        i,
      );
    });
  });
  const result = inviteEmails(id, user.id, user.name, emails);
  res.status(201).json({ id, ...result });
});

workspaces.get('/workspaces/:id', (req, res) => {
  const { ws, canManage } = requireMember(req.params.id, req.user!.id);
  const members: Member[] = all(
    `SELECT u.id, u.name, u.email, u.matric_no, m.role, m.joined_at FROM memberships m JOIN users u ON u.id = m.user_id
     WHERE m.workspace_id = ? ORDER BY m.role DESC, u.name`,
    ws.id,
  ).map((r) => ({
    userId: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    isOwner: r.id === ws.owner_id,
    matricNo: r.matric_no,
    joinedAt: r.joined_at,
  }));
  const milestones = all('SELECT * FROM milestones WHERE workspace_id = ? ORDER BY position, due_date', ws.id).map(toMilestone);
  const invitations = canManage
    ? all(`${INVITATION_SELECT} WHERE i.workspace_id = ? AND i.status = 'pending' ORDER BY i.created_at DESC`, ws.id).map(toInvitation)
    : [];
  const detail: WorkspaceDetail = {
    ...workspaceSummary(ws, req.user!.id),
    inviteCode: ws.invite_code,
    members,
    milestones,
    invitations,
  };
  res.json({ workspace: detail });
});

workspaces.patch('/workspaces/:id', (req, res) => {
  const { ws } = requireManager(req.params.id, req.user!.id);
  const name = req.body.name !== undefined ? str(req.body.name, 'Workspace name', { min: 2, max: 100 }) : ws.name;
  const description = req.body.description !== undefined ? str(req.body.description, 'Description', { max: 500 }) : ws.description;
  run('UPDATE workspaces SET name = ?, description = ? WHERE id = ?', name, description, ws.id);
  res.json({ ok: true });
});

workspaces.delete('/workspaces/:id', (req, res) => {
  const { ws, isOwner } = requireMember(req.params.id, req.user!.id);
  if (!isOwner) throw new HttpError(403, 'Only the owner can delete this workspace.');
  run('DELETE FROM workspaces WHERE id = ?', ws.id);
  res.json({ ok: true });
});

workspaces.post('/workspaces/:id/regenerate-code', (req, res) => {
  const { ws } = requireManager(req.params.id, req.user!.id);
  const code = newInviteCode();
  run('UPDATE workspaces SET invite_code = ? WHERE id = ?', code, ws.id);
  res.json({ inviteCode: code });
});

workspaces.delete('/workspaces/:id/members/:userId', (req, res) => {
  const me = req.user!.id;
  const target = req.params.userId;
  const { ws, canManage } = requireMember(req.params.id, me);
  if (target === ws.owner_id) throw new HttpError(400, 'The owner cannot be removed. Delete the workspace instead.');
  if (target !== me && !canManage) throw new HttpError(403, 'You can only remove yourself.');
  if (target !== me && ws.owner_id !== me && membership(ws.id, target)?.role === 'reviewer') {
    throw new HttpError(403, 'Only the owner can remove a lecturer.');
  }
  run('DELETE FROM memberships WHERE workspace_id = ? AND user_id = ?', ws.id, target);
  if (target !== me) notify(target, 'removed', `You were removed from ${ws.name}`, '', '/app');
  res.json({ ok: true });
});

// ---- Invitations sent from a workspace ----

workspaces.post('/workspaces/:id/invitations', (req, res) => {
  const user = req.user!;
  const { ws, role, isOwner } = requireMember(req.params.id, user.id);
  // In a student-led project the owner (and lecturers) invite; in a class, lecturers invite.
  if (!(isOwner || role === 'reviewer')) throw new HttpError(403, 'Only the owner or a lecturer can invite people.');
  const emails = emailList(req.body.emails);
  if (emails.length === 0) throw new HttpError(400, 'Add at least one email address.');
  if (emails.length > 300) throw new HttpError(400, 'You can invite up to 300 people at a time.');
  res.json(inviteEmails(ws.id, user.id, user.name, emails.filter((e) => e !== user.email.toLowerCase())));
});

workspaces.delete('/invitations/:id', (req, res) => {
  const inv = one('SELECT * FROM invitations WHERE id = ?', req.params.id);
  if (!inv) throw new HttpError(404, 'Invitation not found.');
  requireManager(inv.workspace_id, req.user!.id);
  run("UPDATE invitations SET status = 'revoked', responded_at = ? WHERE id = ?", now(), inv.id);
  res.json({ ok: true });
});

// ---- Milestones ----

workspaces.post('/workspaces/:id/milestones', (req, res) => {
  const { ws } = requireManager(req.params.id, req.user!.id);
  const pos = one<{ p: number }>('SELECT COALESCE(MAX(position), -1) + 1 AS p FROM milestones WHERE workspace_id = ?', ws.id)!.p;
  const id = uid();
  run(
    'INSERT INTO milestones (id, workspace_id, title, description, due_date, position) VALUES (?,?,?,?,?,?)',
    id,
    ws.id,
    str(req.body.title, 'Title', { min: 1, max: 120 }),
    str(req.body.description ?? '', 'Description', { max: 1000 }),
    date(req.body.dueDate, 'Due date'),
    pos,
  );
  const students = all<{ user_id: string }>("SELECT user_id FROM memberships WHERE workspace_id = ? AND role = 'student' AND user_id != ?", ws.id, req.user!.id);
  for (const s of students) notify(s.user_id, 'milestone', `New milestone in ${ws.name}`, String(req.body.title), `/w/${ws.id}`);
  res.status(201).json({ milestone: toMilestone(one('SELECT * FROM milestones WHERE id = ?', id)) });
});

workspaces.patch('/milestones/:id', (req, res) => {
  const m = one('SELECT * FROM milestones WHERE id = ?', req.params.id);
  if (!m) throw new HttpError(404, 'Milestone not found.');
  requireManager(m.workspace_id, req.user!.id);
  const b = req.body;
  run(
    'UPDATE milestones SET title = ?, description = ?, due_date = ?, position = ? WHERE id = ?',
    b.title !== undefined ? str(b.title, 'Title', { min: 1, max: 120 }) : m.title,
    b.description !== undefined ? str(b.description, 'Description', { max: 1000 }) : m.description,
    b.dueDate !== undefined ? date(b.dueDate, 'Due date') : m.due_date,
    typeof b.position === 'number' ? Math.round(b.position) : m.position,
    m.id,
  );
  res.json({ milestone: toMilestone(one('SELECT * FROM milestones WHERE id = ?', m.id)) });
});

workspaces.delete('/milestones/:id', (req, res) => {
  const m = one('SELECT * FROM milestones WHERE id = ?', req.params.id);
  if (!m) throw new HttpError(404, 'Milestone not found.');
  requireManager(m.workspace_id, req.user!.id);
  const n = one<{ n: number }>('SELECT COUNT(*) AS n FROM submissions WHERE milestone_id = ?', m.id)!.n;
  if (n > 0 && req.query.force !== 'true') {
    throw new HttpError(409, `This milestone has ${n} submission${n === 1 ? '' : 's'}. Deleting it removes them too.`);
  }
  run('DELETE FROM milestones WHERE id = ?', m.id);
  res.json({ ok: true });
});

// ---- Progress matrix: students × milestones, latest version status ----

workspaces.get('/workspaces/:id/progress', (req, res) => {
  const { ws, role } = requireMember(req.params.id, req.user!.id);
  const milestones = all('SELECT * FROM milestones WHERE workspace_id = ? ORDER BY position, due_date', ws.id).map(toMilestone);
  const students = all(
    `SELECT u.id, u.name, u.matric_no FROM memberships m JOIN users u ON u.id = m.user_id
     WHERE m.workspace_id = ? AND m.role = 'student' ${role === 'reviewer' || ws.kind === 'project' ? '' : 'AND u.id = ?'} ORDER BY u.name`,
    ...(role === 'reviewer' || ws.kind === 'project' ? [ws.id] : [ws.id, req.user!.id]),
  );
  const latest = all(
    `SELECT s.id, s.student_id, s.milestone_id, s.status, s.version FROM submissions s
     WHERE s.workspace_id = ? AND s.version = (
       SELECT MAX(version) FROM submissions s2 WHERE s2.milestone_id = s.milestone_id AND s2.student_id = s.student_id)`,
    ws.id,
  );
  const map = new Map(latest.map((s) => [`${s.student_id}:${s.milestone_id}`, s]));
  const matrix: ProgressMatrix = {
    milestones,
    rows: students.map((st) => ({
      student: { id: st.id, name: st.name, matricNo: st.matric_no },
      cells: Object.fromEntries(
        milestones.map((m) => {
          const s = map.get(`${st.id}:${m.id}`);
          return [m.id, s ? { status: s.status, version: s.version, submissionId: s.id } : null];
        }),
      ),
    })),
  };
  res.json(matrix);
});

// ---- Join by code (works for both flows) ----

export const join = Router();

join.get('/join/:code', (req, res) => {
  const ws = one('SELECT w.*, u.name AS owner_name, u.institution AS owner_institution FROM workspaces w JOIN users u ON u.id = w.owner_id WHERE w.invite_code = ?', req.params.code.toUpperCase());
  if (!ws) throw new HttpError(404, 'That invite code does not match any workspace. Check it with the person who shared it.');
  const isMember = req.user ? !!membership(ws.id, req.user.id) : false;
  res.json({
    workspace: { id: ws.id, name: ws.name, description: ws.description, kind: ws.kind, ownerName: ws.owner_name, ownerInstitution: ws.owner_institution },
    isMember,
  });
});

join.post('/join/:code', requireAuth, (req, res) => {
  const user = req.user!;
  const ws = one('SELECT * FROM workspaces WHERE invite_code = ?', String(req.params.code).toUpperCase());
  if (!ws) throw new HttpError(404, 'That invite code does not match any workspace.');
  if (!membership(ws.id, user.id)) {
    const role = memberRoleFor(user.role);
    tx(() => {
      addMember(ws.id, user.id, role);
      run("UPDATE invitations SET status = 'accepted', responded_at = ? WHERE workspace_id = ? AND email = ? AND status = 'pending'", now(), ws.id, user.email);
    });
    notifyManagers(
      ws.id,
      user.id,
      'member_joined',
      `${user.name} joined ${ws.name}`,
      role === 'reviewer' ? 'They joined as a lecturer and can review submissions.' : 'They joined with your invite code.',
      `/w/${ws.id}/people`,
    );
  }
  res.json({ workspaceId: ws.id });
});
