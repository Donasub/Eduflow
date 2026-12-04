/**
 * End-to-end API tests for both collaboration flows and the permission rules
 * that keep feedback private until it is returned.
 * Runs against a throwaway SQLite database in a temp directory.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { PDFDocument } from 'pdf-lib';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eduflow-test-'));
process.env.DATA_DIR = tmp;

let server: Server;
let base = '';

before(async () => {
  const { createApp, onError } = await import('../server/app.ts');
  const app = createApp({ demoMode: false });
  app.use(onError);
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(() => {
  server?.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

/** A tiny cookie-keeping client, one per simulated person. */
function client() {
  let cookie = '';
  async function call(method: string, url: string, body?: unknown) {
    const isForm = body instanceof FormData;
    const res = await fetch(base + url, {
      method,
      headers: { ...(cookie ? { cookie } : {}), ...(body && !isForm ? { 'content-type': 'application/json' } : {}) },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.arrayBuffer();
    return { status: res.status, data: data as any };
  }
  return {
    get: (u: string) => call('GET', u),
    post: (u: string, b?: unknown) => call('POST', u, b ?? {}),
    put: (u: string, b?: unknown) => call('PUT', u, b ?? {}),
    del: (u: string) => call('DELETE', u),
  };
}

async function pdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([595, 842]).drawText(`Page ${i + 1}`, { x: 50, y: 780 });
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

async function submit(c: ReturnType<typeof client>, workspaceId: string, milestoneId: string, pages: number, extra: Record<string, string> = {}) {
  const form = new FormData();
  form.append('file', await pdf(pages), 'chapter.pdf');
  form.append('milestoneId', milestoneId);
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  return c.post(`/workspaces/${workspaceId}/submissions`, form);
}

let n = 0;
async function signup(role: 'student' | 'lecturer') {
  const c = client();
  const email = `${role}${++n}@test.example`;
  const r = await c.post('/auth/register', { name: `${role === 'lecturer' ? 'Dr. Test' : 'Student'} ${n}`, email, password: 'password123', role });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return { c, email, user: r.data.user };
}

test('auth: register, me, wrong password, logout', async () => {
  const { c, email } = await signup('student');
  assert.equal((await c.get('/auth/me')).data.user.email, email);
  const bad = await client().post('/auth/login', { email, password: 'nope-nope' });
  assert.equal(bad.status, 401);
  const dup = await client().post('/auth/register', { name: 'Again', email, password: 'password123' });
  assert.equal(dup.status, 409);
  await c.post('/auth/logout');
  assert.equal((await c.get('/auth/me')).data.user, null);
  assert.equal((await c.get('/workspaces')).status, 401);
});

test('flow 1: lecturer creates a class, student joins by code, submits, gets feedback, resubmits', async () => {
  const lec = await signup('lecturer');
  const stu = await signup('student');
  const other = await signup('student');

  const created = await lec.c.post('/workspaces', { name: 'CSC 499 Projects', template: 'fyp' });
  assert.equal(created.status, 201);
  const wsId = created.data.id;
  const ws = (await lec.c.get(`/workspaces/${wsId}`)).data.workspace;
  assert.equal(ws.kind, 'class');
  assert.ok(ws.milestones.length >= 5, 'FYP template seeds chapter milestones');
  assert.match(ws.inviteCode, /^[A-HJ-NP-Z2-9]{6}$/);

  // Preview works signed-out; joining needs an account.
  assert.equal((await client().get(`/join/${ws.inviteCode.toLowerCase()}`)).data.workspace.name, 'CSC 499 Projects');
  assert.equal((await stu.c.post(`/join/${ws.inviteCode}`)).data.workspaceId, wsId);
  await other.c.post(`/join/${ws.inviteCode}`);

  // Lecturers cannot submit; non-PDFs are rejected; page count is read from the file.
  const ms = ws.milestones[0];
  assert.equal((await submit(lec.c, wsId, ms.id, 1)).status, 403);
  const fake = new FormData();
  fake.append('file', new Blob(['hello']), 'x.pdf');
  fake.append('milestoneId', ms.id);
  assert.equal((await stu.c.post(`/workspaces/${wsId}/submissions`, fake)).status, 400);
  const s1 = await submit(stu.c, wsId, ms.id, 12);
  assert.equal(s1.status, 201, JSON.stringify(s1.data));
  const subId = s1.data.submission.id;
  assert.equal(s1.data.submission.pageCount, 12);
  assert.equal(s1.data.submission.version, 1);

  // The lecturer is notified and sees it in the queue.
  const notes = (await lec.c.get('/notifications')).data.notifications;
  assert.ok(notes.some((x: any) => x.link === `/s/${subId}`));
  assert.equal((await lec.c.get('/review-queue')).data.submissions.length, 1);

  // Classmates cannot see each other's work in a class.
  assert.equal((await other.c.get(`/submissions/${subId}`)).status, 403);
  assert.equal((await other.c.get(`/submissions/${subId}/file`)).status, 403);

  // Opening starts review; marks stay hidden from the student until returned.
  await lec.c.post(`/submissions/${subId}/start-review`);
  const commentId = crypto.randomUUID();
  const ann = await lec.c.put(`/submissions/${subId}/annotations/${crypto.randomUUID()}`, {
    page: 1, kind: 'ink', data: { points: [[10, 10], [100, 100]], color: '#dc2626', width: 3 },
  });
  assert.equal(ann.status, 200, JSON.stringify(ann.data));
  const c1 = await lec.c.put(`/submissions/${subId}/comments/${commentId}`, { body: 'Cite your sources here.', page: 2, x: 400, y: 300 });
  assert.equal(c1.status, 200, JSON.stringify(c1.data));
  // Same id again is idempotent (offline retry).
  await lec.c.put(`/submissions/${subId}/comments/${commentId}`, { body: 'Cite your sources here.', page: 2, x: 400, y: 300 });

  let view = (await stu.c.get(`/submissions/${subId}`)).data;
  assert.equal(view.submission.status, 'in_review');
  assert.equal(view.feedbackVisible, false);
  assert.equal(view.comments.length, 0);
  assert.equal(view.annotations.length, 0);
  assert.equal((await stu.c.put(`/submissions/${subId}/comments/${crypto.randomUUID()}`, { body: 'hi', parentId: commentId })).status, 403);

  // Students cannot make decisions.
  assert.equal((await stu.c.post(`/submissions/${subId}/decision`, { decision: 'approved' })).status, 403);
  const dec = await lec.c.post(`/submissions/${subId}/decision`, { decision: 'changes_requested', feedback: 'Good start. Fix the citations.', score: 58 });
  assert.equal(dec.data.submission.status, 'changes_requested');

  view = (await stu.c.get(`/submissions/${subId}`)).data;
  assert.equal(view.feedbackVisible, true);
  assert.equal(view.comments.length, 1);
  assert.equal(view.annotations.length, 1);
  assert.equal(view.submission.score, 58);

  // Student replies; lecturer is notified.
  const reply = await stu.c.put(`/submissions/${subId}/comments/${crypto.randomUUID()}`, { body: 'Done, added APA references.', parentId: commentId });
  assert.equal(reply.status, 200, JSON.stringify(reply.data));
  // Students reply but cannot pin new comments.
  assert.equal((await stu.c.put(`/submissions/${subId}/comments/${crypto.randomUUID()}`, { body: 'new', page: 1, x: 1, y: 1 })).status, 403);

  // Resubmit only this milestone with a checklist of what was fixed.
  const s2 = await submit(stu.c, wsId, ms.id, 13, { note: 'Fixed citations', addressedCommentIds: JSON.stringify([commentId]) });
  assert.equal(s2.status, 201, JSON.stringify(s2.data));
  assert.equal(s2.data.submission.version, 2);
  const v2 = (await lec.c.get(`/submissions/${s2.data.submission.id}`)).data;
  assert.equal(v2.versions.length, 2);
  assert.equal(v2.previousFeedback.version, 1);
  assert.equal(v2.previousFeedback.comments[0].resolved, true);

  // Approve; a further upload is refused.
  await lec.c.post(`/submissions/${s2.data.submission.id}/decision`, { decision: 'approved', score: 74 });
  assert.equal((await submit(stu.c, wsId, ms.id, 1)).status, 409);

  // Progress grid reflects the approval.
  const prog = (await lec.c.get(`/workspaces/${wsId}/progress`)).data;
  assert.equal(prog.rows.length, 2, 'lecturer sees every student');
  const mine = prog.rows.find((r: any) => r.student.id === stu.user.id);
  assert.equal(mine.cells[ms.id].status, 'approved');
  const own = (await stu.c.get(`/workspaces/${wsId}/progress`)).data;
  assert.deepEqual(own.rows.map((r: any) => r.student.id), [stu.user.id], 'a student sees only their own row');

  // Impact: 12 + 13 pages and two submissions not printed.
  const impact = (await stu.c.get('/stats/impact')).data;
  assert.equal(impact.pages, 25);
  assert.equal(impact.submissions, 2);
});

test('flow 2: student starts a project and invites a lecturer by email', async () => {
  const stu = await signup('student');
  const mate = await signup('student');
  const lecEmail = `supervisor${++n}@test.example`;

  const created = await stu.c.post('/workspaces', { name: 'IoT Irrigation Study', template: 'paper', inviteEmails: [lecEmail, mate.email] });
  assert.equal(created.status, 201);
  const wsId = created.data.id;
  const ws = (await stu.c.get(`/workspaces/${wsId}`)).data.workspace;
  assert.equal(ws.kind, 'project');
  assert.equal(ws.invitations.length, 2);

  // The lecturer signs up later and the invitation is waiting.
  const lec = client();
  const reg = await lec.post('/auth/register', { name: 'Prof. Late', email: lecEmail, password: 'password123', role: 'lecturer' });
  assert.equal(reg.data.pendingInvitations, 1);
  const inv = (await lec.get('/invitations')).data.invitations;
  assert.equal(inv.length, 1);
  assert.equal((await mate.c.post(`/invitations/${inv[0].id}/accept`)).status, 404, 'cannot accept someone else\'s invite');
  assert.equal((await lec.post(`/invitations/${inv[0].id}/accept`)).status, 200);

  const after = (await lec.get(`/workspaces/${wsId}`)).data.workspace;
  assert.equal(after.myRole, 'reviewer');
  assert.equal(after.canManage, true);

  // The project owner is told the lecturer joined.
  const notes = (await stu.c.get('/notifications')).data.notifications;
  assert.ok(notes.length >= 1);

  // In a project, teammates can see each other's work.
  const mateInv = (await mate.c.get('/invitations')).data.invitations[0];
  await mate.c.post(`/invitations/${mateInv.id}/accept`);
  const s = await submit(stu.c, wsId, after.milestones[0].id, 3);
  assert.equal((await mate.c.get(`/submissions/${s.data.submission.id}`)).status, 200);
  assert.equal((await lec.get('/review-queue')).data.submissions.length, 1);
});

test('access: outsiders and bad codes are refused', async () => {
  const owner = await signup('lecturer');
  const outsider = await signup('student');
  const { data } = await owner.c.post('/workspaces', { name: 'Private class' });
  assert.equal((await outsider.c.get(`/workspaces/${data.id}`)).status, 403);
  assert.equal((await outsider.c.get('/join/ZZZZZZ')).status, 404);
  assert.equal((await outsider.c.del(`/workspaces/${data.id}`)).status, 403);
  assert.equal((await client().get('/review-queue')).status, 401);
});
