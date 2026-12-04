import { one, all, run, uid, now } from './db.ts';
import type {
  MemberRole,
  Submission,
  Comment,
  Milestone,
  Invitation,
  WorkspaceSummary,
} from '../shared/types.ts';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function membership(workspaceId: string, userId: string) {
  return one<{ role: MemberRole }>('SELECT role FROM memberships WHERE workspace_id = ? AND user_id = ?', workspaceId, userId);
}

export function requireMember(workspaceId: string, userId: string) {
  const ws = one('SELECT * FROM workspaces WHERE id = ?', workspaceId);
  if (!ws) throw new HttpError(404, 'Workspace not found.');
  const m = membership(workspaceId, userId);
  if (!m) throw new HttpError(403, 'You are not a member of this workspace.');
  return { ws, role: m.role, isOwner: ws.owner_id === userId, canManage: ws.owner_id === userId || m.role === 'reviewer' };
}

export function requireManager(workspaceId: string, userId: string) {
  const ctx = requireMember(workspaceId, userId);
  if (!ctx.canManage) throw new HttpError(403, 'Only the workspace owner or a lecturer can do that.');
  return ctx;
}

/** Who may see a submission: its author, reviewers, and teammates in student-led project workspaces. */
export function requireSubmissionAccess(submissionId: string, userId: string) {
  const sub = one('SELECT * FROM submissions WHERE id = ?', submissionId);
  if (!sub) throw new HttpError(404, 'Submission not found.');
  const ctx = requireMember(sub.workspace_id, userId);
  const isAuthor = sub.student_id === userId;
  if (ctx.role !== 'reviewer' && !isAuthor && ctx.ws.kind !== 'project') {
    throw new HttpError(403, 'You can only view your own submissions.');
  }
  return { sub, ...ctx, isAuthor };
}

export function feedbackVisible(status: string, role: MemberRole) {
  return role === 'reviewer' || status === 'changes_requested' || status === 'approved';
}

export function notify(userId: string, type: string, title: string, body: string, link: string) {
  run(
    'INSERT INTO notifications (id, user_id, type, title, body, link, read, created_at) VALUES (?,?,?,?,?,?,0,?)',
    uid(),
    userId,
    type,
    title,
    body,
    link,
    now(),
  );
}

export function notifyReviewers(workspaceId: string, exceptUserId: string, type: string, title: string, body: string, link: string) {
  const reviewers = all<{ user_id: string }>(
    "SELECT user_id FROM memberships WHERE workspace_id = ? AND role = 'reviewer' AND user_id != ?",
    workspaceId,
    exceptUserId,
  );
  for (const r of reviewers) notify(r.user_id, type, title, body, link);
}

export function notifyManagers(workspaceId: string, exceptUserId: string, type: string, title: string, body: string, link: string) {
  const ws = one('SELECT owner_id FROM workspaces WHERE id = ?', workspaceId);
  const ids = new Set(
    all<{ user_id: string }>("SELECT user_id FROM memberships WHERE workspace_id = ? AND role = 'reviewer'", workspaceId).map((r) => r.user_id),
  );
  if (ws) ids.add(ws.owner_id);
  ids.delete(exceptUserId);
  for (const id of ids) notify(id, type, title, body, link);
}

const SUBMISSION_SELECT = `
  SELECT s.*, w.name AS workspace_name, m.title AS milestone_title, m.due_date AS milestone_due,
         u.name AS student_name, r.name AS reviewer_name,
         (SELECT COUNT(*) FROM comments c WHERE c.submission_id = s.id AND c.parent_id IS NULL) AS comment_count,
         (SELECT COUNT(*) FROM voice_notes v WHERE v.submission_id = s.id) AS voice_count
  FROM submissions s
  JOIN workspaces w ON w.id = s.workspace_id
  JOIN milestones m ON m.id = s.milestone_id
  JOIN users u ON u.id = s.student_id
  LEFT JOIN users r ON r.id = s.reviewed_by
`;
export { SUBMISSION_SELECT };

export function toSubmission(row: any): Submission {
  const due: string | null = row.milestone_due;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    workspaceName: row.workspace_name,
    milestoneId: row.milestone_id,
    milestoneTitle: row.milestone_title,
    milestoneDueDate: due,
    studentId: row.student_id,
    studentName: row.student_name,
    version: row.version,
    title: row.title,
    note: row.note,
    fileName: row.file_name,
    sizeBytes: row.size_bytes,
    pageCount: row.page_count,
    status: row.status,
    score: row.score,
    feedback: row.feedback,
    reviewedByName: row.reviewer_name ?? null,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    // Late = the first version arrived after the end of the due day.
    isLate: row.version === 1 && !!due && row.created_at > `${due}T23:59:59.999Z`,
    commentCount: row.comment_count ?? 0,
    voiceNoteCount: row.voice_count ?? 0,
  };
}

export function getSubmission(id: string): Submission | undefined {
  const row = one(`${SUBMISSION_SELECT} WHERE s.id = ?`, id);
  return row ? toSubmission(row) : undefined;
}

export function toComment(row: any): Comment {
  return {
    id: row.id,
    submissionId: row.submission_id,
    authorId: row.author_id,
    authorName: row.author_name,
    authorRole: row.author_role ?? 'student',
    parentId: row.parent_id,
    page: row.page,
    x: row.x,
    y: row.y,
    body: row.body,
    resolved: !!row.resolved,
    createdAt: row.created_at,
  };
}

export function listComments(submissionId: string, workspaceId: string): Comment[] {
  return all(
    `SELECT c.*, u.name AS author_name, mb.role AS author_role
     FROM comments c JOIN users u ON u.id = c.author_id
     LEFT JOIN memberships mb ON mb.user_id = c.author_id AND mb.workspace_id = ?
     WHERE c.submission_id = ? ORDER BY c.created_at`,
    workspaceId,
    submissionId,
  ).map(toComment);
}

export function toMilestone(row: any): Milestone {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    position: row.position,
  };
}

export function toInvitation(row: any): Invitation {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    workspaceName: row.workspace_name,
    workspaceKind: row.workspace_kind,
    email: row.email,
    invitedByName: row.invited_by_name,
    status: row.status,
    createdAt: row.created_at,
  };
}

export const INVITATION_SELECT = `
  SELECT i.*, w.name AS workspace_name, w.kind AS workspace_kind, u.name AS invited_by_name
  FROM invitations i JOIN workspaces w ON w.id = i.workspace_id JOIN users u ON u.id = i.invited_by
`;

export function workspaceSummary(ws: any, userId: string): WorkspaceSummary {
  const m = membership(ws.id, userId)!;
  const counts = one<{ students: number; reviewers: number }>(
    `SELECT SUM(role = 'student') AS students, SUM(role = 'reviewer') AS reviewers FROM memberships WHERE workspace_id = ?`,
    ws.id,
  )!;
  const awaiting =
    m.role === 'reviewer'
      ? one<{ n: number }>(`SELECT COUNT(*) AS n FROM submissions WHERE workspace_id = ? AND status IN ('submitted','in_review')`, ws.id)!.n
      : one<{ n: number }>(
          `SELECT COUNT(*) AS n FROM submissions WHERE workspace_id = ? AND student_id = ? AND status IN ('submitted','in_review')`,
          ws.id,
          userId,
        )!.n;
  const today = new Date().toISOString().slice(0, 10);
  const next = one(
    `SELECT title, due_date FROM milestones WHERE workspace_id = ? AND due_date >= ? ORDER BY due_date LIMIT 1`,
    ws.id,
    today,
  );
  const owner = one('SELECT name FROM users WHERE id = ?', ws.owner_id);
  return {
    id: ws.id,
    name: ws.name,
    description: ws.description,
    kind: ws.kind,
    ownerId: ws.owner_id,
    ownerName: owner?.name ?? '',
    myRole: m.role,
    isOwner: ws.owner_id === userId,
    canManage: ws.owner_id === userId || m.role === 'reviewer',
    studentCount: counts.students ?? 0,
    reviewerCount: counts.reviewers ?? 0,
    awaitingReview: awaiting,
    nextMilestone: next ? { title: next.title, dueDate: next.due_date } : null,
    createdAt: ws.created_at,
  };
}

export function memberRoleFor(accountRole: string): MemberRole {
  return accountRole === 'lecturer' ? 'reviewer' : 'student';
}

export function addMember(workspaceId: string, userId: string, role: MemberRole) {
  run(
    'INSERT OR IGNORE INTO memberships (workspace_id, user_id, role, joined_at) VALUES (?,?,?,?)',
    workspaceId,
    userId,
    role,
    now(),
  );
}
