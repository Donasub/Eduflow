import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { one, all, run, uid, now, tx, UPLOAD_DIR } from '../db.ts';
import { requireAuth } from '../auth.ts';
import {
  HttpError,
  requireMember,
  requireSubmissionAccess,
  feedbackVisible,
  SUBMISSION_SELECT,
  toSubmission,
  getSubmission,
  listComments,
  toComment,
  notify,
  notifyReviewers,
} from '../access.ts';
import { str, num } from '../validate.ts';
import {
  CO2_KG_PER_SHEET,
  SHEETS_PER_TREE,
  computeSavings,
  type Annotation,
  type ImpactStats,
  type SubmissionDetail,
  type VoiceNote,
} from '../../shared/types.ts';

export const submissions = Router();
submissions.use(requireAuth);

const MAX_PDF_MB = Number(process.env.MAX_UPLOAD_MB || 50);
const pdfUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_PDF_MB * 1024 * 1024, files: 1 } });
const audioUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });

const SUB_DIR = path.join(UPLOAD_DIR, 'submissions');
const VOICE_DIR = path.join(UPLOAD_DIR, 'voice');
fs.mkdirSync(SUB_DIR, { recursive: true });
fs.mkdirSync(VOICE_DIR, { recursive: true });

function safeFileName(name: string) {
  const base = name.replace(/[^\w.\- ()]+/g, '_').slice(0, 120) || 'document.pdf';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

// ---- Create a submission (new version) ----

submissions.post('/workspaces/:id/submissions', pdfUpload.single('file'), async (req, res) => {
  const user = req.user!;
  const { ws, role } = requireMember(String(req.params.id), user.id);
  if (role !== 'student') throw new HttpError(403, 'Only students submit work. Lecturers review it.');
  const file = req.file;
  if (!file) throw new HttpError(400, 'Attach a PDF file.');
  if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new HttpError(400, 'The file must be a PDF. Export from Word with File → Save As → PDF, or upload photos of your pages.');
  }
  let pageCount: number;
  try {
    const pdf = await PDFDocument.load(file.buffer, { ignoreEncryption: true, updateMetadata: false });
    pageCount = pdf.getPageCount();
  } catch {
    throw new HttpError(400, 'That PDF could not be opened. It may be damaged or password protected.');
  }
  const milestone = one('SELECT * FROM milestones WHERE id = ? AND workspace_id = ?', String(req.body.milestoneId), ws.id);
  if (!milestone) throw new HttpError(400, 'Choose which milestone this submission is for.');

  const latest = one(
    'SELECT * FROM submissions WHERE milestone_id = ? AND student_id = ? ORDER BY version DESC LIMIT 1',
    milestone.id,
    user.id,
  );
  if (latest?.status === 'approved') throw new HttpError(409, `${milestone.title} is already approved.`);
  if (latest && (latest.status === 'submitted' || latest.status === 'in_review')) {
    throw new HttpError(409, `Version ${latest.version} is still awaiting review. Withdraw it first if you need to replace it.`);
  }

  let addressed: string[] = [];
  try {
    const parsed = JSON.parse(String(req.body.addressedCommentIds || '[]'));
    if (Array.isArray(parsed)) addressed = parsed.map(String).slice(0, 500);
  } catch {
    /* ignore malformed list */
  }

  const id = uid();
  const filePath = path.join(SUB_DIR, `${id}.pdf`);
  fs.writeFileSync(filePath, file.buffer);
  const version = (latest?.version ?? 0) + 1;
  tx(() => {
    run(
      `INSERT INTO submissions (id, workspace_id, milestone_id, student_id, version, title, note, file_name, file_path, size_bytes, page_count, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'submitted', ?)`,
      id,
      ws.id,
      milestone.id,
      user.id,
      version,
      str(req.body.title ?? '', 'Title', { max: 200 }),
      str(req.body.note ?? '', 'Note', { max: 2000 }),
      safeFileName(file.originalname),
      path.relative(UPLOAD_DIR, filePath),
      file.size,
      pageCount,
      now(),
    );
    if (latest && addressed.length) {
      const prevIds = all<{ id: string }>('SELECT id FROM submissions WHERE milestone_id = ? AND student_id = ?', milestone.id, user.id).map(
        (r) => r.id,
      );
      for (const cid of addressed) {
        run(
          `UPDATE comments SET resolved = 1 WHERE id = ? AND submission_id IN (${prevIds.map(() => '?').join(',')})`,
          cid,
          ...prevIds,
        );
      }
    }
  });
  notifyReviewers(
    ws.id,
    user.id,
    'submission',
    `${user.name} submitted ${milestone.title}${version > 1 ? ` (version ${version})` : ''}`,
    `${pageCount} page${pageCount === 1 ? '' : 's'} in ${ws.name}`,
    `/s/${id}`,
  );
  res.status(201).json({ submission: getSubmission(id) });
});

// Students can withdraw a version nobody has started reviewing (e.g. wrong file).
submissions.delete('/submissions/:id', (req, res) => {
  const { sub, isAuthor } = requireSubmissionAccess(req.params.id, req.user!.id);
  if (!isAuthor) throw new HttpError(403, 'Only the student who submitted can withdraw it.');
  if (sub.status !== 'submitted') throw new HttpError(409, 'Review has already started, so this version can no longer be withdrawn.');
  run('DELETE FROM submissions WHERE id = ?', sub.id);
  fs.rm(path.join(UPLOAD_DIR, sub.file_path), () => {});
  res.json({ ok: true });
});

// ---- Lists ----

submissions.get('/workspaces/:id/submissions', (req, res) => {
  const { ws, role } = requireMember(req.params.id, req.user!.id);
  const seeAll = role === 'reviewer' || ws.kind === 'project';
  const rows = all(
    `${SUBMISSION_SELECT} WHERE s.workspace_id = ? ${seeAll ? '' : 'AND s.student_id = ?'} ORDER BY s.created_at DESC`,
    ...(seeAll ? [ws.id] : [ws.id, req.user!.id]),
  );
  res.json({ submissions: rows.map(toSubmission) });
});

submissions.get('/review-queue', (req, res) => {
  const rows = all(
    `${SUBMISSION_SELECT}
     JOIN memberships mb ON mb.workspace_id = s.workspace_id AND mb.user_id = ? AND mb.role = 'reviewer'
     WHERE s.status IN ('submitted','in_review') ORDER BY s.created_at ASC`,
    req.user!.id,
  );
  res.json({ submissions: rows.map(toSubmission) });
});

submissions.get('/my-submissions', (req, res) => {
  const rows = all(`${SUBMISSION_SELECT} WHERE s.student_id = ? ORDER BY s.created_at DESC LIMIT 100`, req.user!.id);
  res.json({ submissions: rows.map(toSubmission) });
});

// ---- Detail ----

submissions.get('/submissions/:id', (req, res) => {
  const { sub, role } = requireSubmissionAccess(req.params.id, req.user!.id);
  const visible = feedbackVisible(sub.status, role);
  const annotations: Annotation[] = visible
    ? all('SELECT * FROM annotations WHERE submission_id = ? ORDER BY created_at', sub.id).map((a) => ({
        id: a.id,
        submissionId: a.submission_id,
        authorId: a.author_id,
        page: a.page,
        kind: a.kind,
        data: JSON.parse(a.data),
        createdAt: a.created_at,
      }))
    : [];
  const voiceNotes: VoiceNote[] = visible
    ? all(
        'SELECT v.*, u.name AS author_name FROM voice_notes v JOIN users u ON u.id = v.author_id WHERE v.submission_id = ? ORDER BY v.created_at',
        sub.id,
      ).map((v) => ({ id: v.id, submissionId: v.submission_id, authorName: v.author_name, durationSec: v.duration_sec, createdAt: v.created_at }))
    : [];
  const versions = all(
    'SELECT id, version, status, created_at FROM submissions WHERE milestone_id = ? AND student_id = ? ORDER BY version',
    sub.milestone_id,
    sub.student_id,
  ).map((v) => ({ id: v.id, version: v.version, status: v.status, createdAt: v.created_at }));

  let previousFeedback: SubmissionDetail['previousFeedback'] = null;
  const prev = one(
    'SELECT id, version FROM submissions WHERE milestone_id = ? AND student_id = ? AND version < ? ORDER BY version DESC LIMIT 1',
    sub.milestone_id,
    sub.student_id,
    sub.version,
  );
  if (prev) {
    previousFeedback = {
      version: prev.version,
      submissionId: prev.id,
      comments: listComments(prev.id, sub.workspace_id).filter((c) => !c.parentId),
    };
  }

  const detail: SubmissionDetail = {
    submission: getSubmission(sub.id)!,
    myRole: role,
    canReview: role === 'reviewer',
    feedbackVisible: visible,
    annotations,
    comments: visible ? listComments(sub.id, sub.workspace_id) : [],
    voiceNotes,
    versions,
    previousFeedback,
  };
  res.json(detail);
});

submissions.get('/submissions/:id/file', (req, res) => {
  const { sub } = requireSubmissionAccess(req.params.id, req.user!.id);
  const abs = path.join(UPLOAD_DIR, sub.file_path);
  if (!abs.startsWith(UPLOAD_DIR) || !fs.existsSync(abs)) throw new HttpError(404, 'The file is missing.');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
  const disposition = req.query.download ? 'attachment' : 'inline';
  res.setHeader('Content-Disposition', `${disposition}; filename="${sub.file_name.replace(/"/g, '')}"`);
  fs.createReadStream(abs).pipe(res);
});

// ---- Review lifecycle ----

function requireReviewer(submissionId: string, userId: string) {
  const ctx = requireSubmissionAccess(submissionId, userId);
  if (ctx.role !== 'reviewer') throw new HttpError(403, 'Only lecturers in this workspace can review.');
  return ctx;
}

submissions.post('/submissions/:id/start-review', (req, res) => {
  const user = req.user!;
  const { sub } = requireReviewer(req.params.id, user.id);
  if (sub.status === 'submitted') {
    run("UPDATE submissions SET status = 'in_review', review_started_at = ?, reviewed_by = ? WHERE id = ?", now(), user.id, sub.id);
    const ms = one('SELECT title FROM milestones WHERE id = ?', sub.milestone_id);
    notify(sub.student_id, 'review_started', `${user.name} is reviewing your ${ms?.title ?? 'submission'}`, 'You will be notified when feedback is ready.', `/s/${sub.id}`);
  }
  res.json({ submission: getSubmission(sub.id) });
});

submissions.post('/submissions/:id/decision', (req, res) => {
  const user = req.user!;
  const { sub, ws } = requireReviewer(req.params.id, user.id);
  const decision = req.body.decision;
  if (decision !== 'approved' && decision !== 'changes_requested') throw new HttpError(400, 'Choose approve or request changes.');
  const feedback = str(req.body.feedback ?? '', 'Feedback', { max: 10000 });
  const score = req.body.score === null || req.body.score === undefined || req.body.score === '' ? null : num(req.body.score, 'Score', 0, 100);
  run(
    'UPDATE submissions SET status = ?, feedback = ?, score = ?, reviewed_by = ?, reviewed_at = ?, review_started_at = COALESCE(review_started_at, ?) WHERE id = ?',
    decision,
    feedback,
    score,
    user.id,
    now(),
    now(),
    sub.id,
  );
  const ms = one('SELECT title FROM milestones WHERE id = ?', sub.milestone_id);
  notify(
    sub.student_id,
    'feedback',
    decision === 'approved' ? `${ms?.title} approved` : `Changes requested on ${ms?.title}`,
    `${user.name} returned your feedback in ${ws.name}.`,
    `/s/${sub.id}`,
  );
  res.json({ submission: getSubmission(sub.id) });
});

// ---- Annotations (ink + highlight). Client generates ids so offline retries are idempotent. ----

const COLOR_RE = /^(#[0-9a-f]{6}|#[0-9a-f]{8})$/i;

submissions.put('/submissions/:id/annotations/:annId', (req, res) => {
  const user = req.user!;
  const { sub } = requireReviewer(req.params.id, user.id);
  const { page, kind, data } = req.body ?? {};
  if (!Number.isInteger(page) || page < 1 || page > sub.page_count) throw new HttpError(400, 'Invalid page.');
  if (kind !== 'ink' && kind !== 'highlight') throw new HttpError(400, 'Invalid annotation kind.');
  if (!data || !Array.isArray(data.points) || data.points.length < 1 || data.points.length > 5000) throw new HttpError(400, 'Invalid stroke.');
  const points = data.points.map((p: unknown) => {
    if (!Array.isArray(p) || p.length !== 2 || !p.every((n) => typeof n === 'number' && Number.isFinite(n))) throw new HttpError(400, 'Invalid stroke.');
    return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
  });
  if (!COLOR_RE.test(String(data.color))) throw new HttpError(400, 'Invalid colour.');
  const width = num(data.width, 'Width', 0.5, 60);
  const id = String(req.params.annId).slice(0, 64);
  const existing = one('SELECT submission_id FROM annotations WHERE id = ?', id);
  if (existing && existing.submission_id !== sub.id) throw new HttpError(409, 'Annotation id conflict.');
  if (!existing) {
    run(
      'INSERT INTO annotations (id, submission_id, author_id, page, kind, data, created_at) VALUES (?,?,?,?,?,?,?)',
      id,
      sub.id,
      user.id,
      page,
      kind,
      JSON.stringify({ points, color: data.color, width }),
      now(),
    );
  }
  res.json({ ok: true });
});

submissions.delete('/annotations/:id', (req, res) => {
  const a = one('SELECT * FROM annotations WHERE id = ?', req.params.id);
  if (!a) return res.json({ ok: true }); // already gone: idempotent for offline replays
  requireReviewer(a.submission_id, req.user!.id);
  run('DELETE FROM annotations WHERE id = ?', a.id);
  res.json({ ok: true });
});

// ---- Comments: pinned to a page spot, general, or replies ----

submissions.put('/submissions/:id/comments/:commentId', (req, res) => {
  const user = req.user!;
  const { sub, role, ws } = requireSubmissionAccess(req.params.id, user.id);
  if (!feedbackVisible(sub.status, role)) throw new HttpError(403, 'You can reply once your lecturer returns the feedback.');
  const id = String(req.params.commentId).slice(0, 64);
  const body = str(req.body.body, 'Comment', { min: 1, max: 4000 });
  const parentId = req.body.parentId ? String(req.body.parentId) : null;
  let page: number | null = null;
  let x: number | null = null;
  let y: number | null = null;
  let parent: any = null;
  if (parentId) {
    parent = one('SELECT * FROM comments WHERE id = ? AND submission_id = ?', parentId, sub.id);
    if (!parent) throw new HttpError(400, 'The comment you are replying to no longer exists.');
  } else {
    if (role !== 'reviewer') throw new HttpError(403, 'Students can reply to comments but not add new ones.');
    if (req.body.page !== null && req.body.page !== undefined) {
      page = Math.round(num(req.body.page, 'Page', 1, sub.page_count));
      x = num(req.body.x, 'x', 0, 1000);
      y = num(req.body.y, 'y', 0, 5000);
    }
  }
  const existing = one('SELECT submission_id FROM comments WHERE id = ?', id);
  if (existing && existing.submission_id !== sub.id) throw new HttpError(409, 'Comment id conflict.');
  if (!existing) {
    run(
      'INSERT INTO comments (id, submission_id, author_id, parent_id, page, x, y, body, resolved, created_at) VALUES (?,?,?,?,?,?,?,?,0,?)',
      id,
      sub.id,
      user.id,
      parentId,
      page,
      x,
      y,
      body,
      now(),
    );
    if (parent) {
      // Tell the other side of the conversation.
      const link = `/s/${sub.id}?c=${parent.id}`;
      if (role === 'student') {
        const threadReviewers = new Set(
          all<{ author_id: string }>(
            `SELECT DISTINCT c.author_id FROM comments c JOIN memberships m ON m.user_id = c.author_id AND m.workspace_id = ? AND m.role = 'reviewer'
             WHERE c.id = ? OR c.parent_id = ?`,
            ws.id,
            parent.id,
            parent.id,
          ).map((r) => r.author_id),
        );
        for (const rid of threadReviewers) notify(rid, 'reply', `${user.name} replied to your comment`, body.slice(0, 140), link);
      } else if (sub.student_id !== user.id) {
        notify(sub.student_id, 'reply', `${user.name} replied on your submission`, body.slice(0, 140), link);
      }
    }
  }
  const row = one(
    `SELECT c.*, u.name AS author_name, mb.role AS author_role FROM comments c JOIN users u ON u.id = c.author_id
     LEFT JOIN memberships mb ON mb.user_id = c.author_id AND mb.workspace_id = ? WHERE c.id = ?`,
    ws.id,
    id,
  );
  res.json({ comment: toComment(row) });
});

submissions.patch('/comments/:id', (req, res) => {
  const user = req.user!;
  const c = one('SELECT * FROM comments WHERE id = ?', req.params.id);
  if (!c) throw new HttpError(404, 'Comment not found.');
  const { sub, role } = requireSubmissionAccess(c.submission_id, user.id);
  if (req.body.body !== undefined) {
    if (c.author_id !== user.id) throw new HttpError(403, 'You can only edit your own comments.');
    run('UPDATE comments SET body = ? WHERE id = ?', str(req.body.body, 'Comment', { min: 1, max: 4000 }), c.id);
  }
  if (req.body.resolved !== undefined) {
    if (!(role === 'reviewer' || sub.student_id === user.id)) throw new HttpError(403, 'Not allowed.');
    run('UPDATE comments SET resolved = ? WHERE id = ?', req.body.resolved ? 1 : 0, c.id);
  }
  res.json({ ok: true });
});

submissions.delete('/comments/:id', (req, res) => {
  const c = one('SELECT * FROM comments WHERE id = ?', req.params.id);
  if (!c) return res.json({ ok: true });
  requireSubmissionAccess(c.submission_id, req.user!.id);
  if (c.author_id !== req.user!.id) throw new HttpError(403, 'You can only delete your own comments.');
  run('DELETE FROM comments WHERE id = ?', c.id);
  res.json({ ok: true });
});

// ---- Voice notes ----

const AUDIO_EXT: Record<string, string> = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac' };

submissions.post('/submissions/:id/voice', audioUpload.single('audio'), (req, res) => {
  const user = req.user!;
  const { sub } = requireReviewer(String(req.params.id), user.id);
  const file = req.file;
  if (!file) throw new HttpError(400, 'No recording received.');
  const mime = file.mimetype.split(';')[0];
  const ext = AUDIO_EXT[mime];
  if (!ext) throw new HttpError(400, 'Unsupported audio format.');
  const id = uid();
  const rel = path.join('voice', `${id}.${ext}`);
  fs.writeFileSync(path.join(UPLOAD_DIR, rel), file.buffer);
  const duration = Math.min(Math.max(Number(req.body.durationSec) || 0, 0), 3600);
  run(
    'INSERT INTO voice_notes (id, submission_id, author_id, file_path, mime, duration_sec, created_at) VALUES (?,?,?,?,?,?,?)',
    id,
    sub.id,
    user.id,
    rel,
    mime,
    duration,
    now(),
  );
  const note: VoiceNote = { id, submissionId: sub.id, authorName: user.name, durationSec: duration, createdAt: now() };
  res.status(201).json({ voiceNote: note });
});

submissions.get('/voice/:id', (req, res) => {
  const v = one('SELECT * FROM voice_notes WHERE id = ?', req.params.id);
  if (!v) throw new HttpError(404, 'Voice note not found.');
  const { sub, role } = requireSubmissionAccess(v.submission_id, req.user!.id);
  if (!feedbackVisible(sub.status, role)) throw new HttpError(403, 'Not available yet.');
  res.setHeader('Content-Type', v.mime);
  res.sendFile(path.join(UPLOAD_DIR, v.file_path));
});

submissions.delete('/voice/:id', (req, res) => {
  const v = one('SELECT * FROM voice_notes WHERE id = ?', req.params.id);
  if (!v) return res.json({ ok: true });
  requireReviewer(v.submission_id, req.user!.id);
  if (v.author_id !== req.user!.id) throw new HttpError(403, 'You can only delete your own voice notes.');
  run('DELETE FROM voice_notes WHERE id = ?', v.id);
  fs.rm(path.join(UPLOAD_DIR, v.file_path), () => {});
  res.json({ ok: true });
});

// ---- Impact: what going paperless has saved ----

submissions.get('/stats/impact', (req, res) => {
  const user = req.user!;
  const isReviewer = user.role === 'lecturer';
  const scope = isReviewer
    ? `s.workspace_id IN (SELECT workspace_id FROM memberships WHERE user_id = ? AND role = 'reviewer')`
    : `s.student_id = ?`;
  const agg = one<{ n: number; pages: number }>(`SELECT COUNT(*) AS n, COALESCE(SUM(page_count), 0) AS pages FROM submissions s WHERE ${scope}`, user.id)!;
  const reviewed = all<{ created_at: string; reviewed_at: string }>(
    `SELECT created_at, reviewed_at FROM submissions s WHERE ${scope} AND reviewed_at IS NOT NULL ${isReviewer ? 'AND reviewed_by = ?' : ''}`,
    ...(isReviewer ? [user.id, user.id] : [user.id]),
  );
  const hours = reviewed.map((r) => (Date.parse(r.reviewed_at) - Date.parse(r.created_at)) / 3_600_000).filter((h) => h >= 0);
  const stats: ImpactStats = {
    submissions: agg.n,
    pages: agg.pages,
    sheetsSaved: agg.pages,
    moneySaved: Math.round(computeSavings(agg.pages, agg.n, user.costPerPage, user.bindingCost)),
    currency: user.currency,
    treesSaved: agg.pages / SHEETS_PER_TREE,
    co2Kg: Math.round(agg.pages * CO2_KG_PER_SHEET * 10) / 10,
    reviewsCompleted: reviewed.length,
    avgTurnaroundHours: hours.length ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10 : null,
    printShopTripsAvoided: agg.n,
  };
  res.json(stats);
});

// ---- Notifications ----

submissions.get('/notifications', (req, res) => {
  const rows = all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60', req.user!.id);
  const unread = one<{ n: number }>('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0', req.user!.id)!.n;
  const pendingInvites = one<{ n: number }>("SELECT COUNT(*) AS n FROM invitations WHERE email = ? AND status = 'pending'", req.user!.email)!.n;
  res.json({
    unread,
    pendingInvites,
    notifications: rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, read: !!n.read, createdAt: n.created_at })),
  });
});

submissions.post('/notifications/read-all', (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE user_id = ?', req.user!.id);
  res.json({ ok: true });
});

submissions.post('/notifications/:id/read', (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?', req.params.id, req.user!.id);
  res.json({ ok: true });
});
