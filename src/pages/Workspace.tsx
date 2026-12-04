import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  CalendarDays,
  Check,
  Copy,
  FileText,
  Link2,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  UserMinus,
  Users,
  Eye,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useFetch, useWorkspaces } from '../lib/data';
import { useSession } from '../lib/session';
import { dueLabel, shortDate, ago } from '../lib/format';
import { cn } from '../lib/utils';
import { Avatar, Button, ButtonLink, EmptyState, ErrorNote, Modal, PageLoader, Pill, StatusBadge, Tabs, toast } from '../components/ui';
import { SubmissionRow } from '../components/SubmissionRow';
import { SubmitWorkModal } from '../components/SubmitWorkModal';
import type { Milestone, ProgressMatrix, Submission, SubmissionStatus, WorkspaceDetail } from '../../shared/types';

type Tab = 'overview' | 'submissions' | 'milestones' | 'people' | 'settings';

export default function WorkspacePage() {
  const { id = '', tab = 'overview' } = useParams();
  const nav = useNavigate();
  const { data, error, loading, reload } = useFetch<{ workspace: WorkspaceDetail }>(`/workspaces/${id}`);
  const ws = data?.workspace;

  if (loading && !ws) return <PageLoader />;
  if (error || !ws) {
    return <EmptyState icon={Users} title="Workspace not available" action={<ButtonLink to="/app" variant="secondary">Back to home</ButtonLink>}>{error}</EmptyState>;
  }

  const isReviewer = ws.myRole === 'reviewer';
  const tabs: { value: Tab; label: string }[] = [
    { value: 'overview', label: isReviewer ? 'Progress' : 'My milestones' },
    { value: 'submissions', label: 'Submissions' },
    { value: 'milestones', label: 'Milestones' },
    { value: 'people', label: `People (${ws.members.length})` },
    { value: 'settings', label: 'Settings' },
  ];
  const current = (tabs.find((t) => t.value === tab)?.value ?? 'overview') as Tab;

  return (
    <div>
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={ws.kind === 'class' ? 'brand' : 'soon'}>{ws.kind === 'class' ? 'Class' : 'Student project'}</Pill>
          <span className="text-[13px] text-ink-soft">
            {ws.kind === 'class' ? 'Run by' : 'Created by'} {ws.isOwner ? 'you' : ws.ownerName}
          </span>
        </div>
        <h1 className="mt-2 font-display text-[28px] leading-tight font-semibold tracking-tight sm:text-[32px]">{ws.name}</h1>
        {ws.description && <p className="mt-1.5 max-w-3xl text-ink-soft">{ws.description}</p>}
      </div>
      <div className="mb-6 border-b border-line pb-3">
        <Tabs value={current} onChange={(t) => nav(`/w/${id}${t === 'overview' ? '' : `/${t}`}`)} items={tabs} />
      </div>

      {current === 'overview' && (isReviewer ? <ProgressTab ws={ws} /> : <StudentTimeline ws={ws} />)}
      {current === 'submissions' && <SubmissionsTab ws={ws} />}
      {current === 'milestones' && <MilestonesTab ws={ws} reload={reload} />}
      {current === 'people' && <PeopleTab ws={ws} reload={reload} />}
      {current === 'settings' && <SettingsTab ws={ws} reload={reload} />}
    </div>
  );
}

// ---------------------------------------------------------------- Lecturer: progress grid

const CELL: Record<SubmissionStatus, { cls: string; icon: typeof Clock; label: string }> = {
  submitted: { cls: 'bg-amber-100 text-amber-800 hover:bg-amber-200', icon: Clock, label: 'Awaiting review' },
  in_review: { cls: 'bg-sky-100 text-sky-800 hover:bg-sky-200', icon: Eye, label: 'In review' },
  changes_requested: { cls: 'bg-orange-100 text-orange-800 hover:bg-orange-200', icon: RotateCcw, label: 'Changes requested' },
  approved: { cls: 'bg-brand-600 text-white hover:bg-brand-700', icon: Check, label: 'Approved' },
};

function ProgressTab({ ws }: { ws: WorkspaceDetail }) {
  const { data } = useFetch<ProgressMatrix>(`/workspaces/${ws.id}/progress`);
  if (!data) return <PageLoader />;
  const cells = data.rows.flatMap((r) => Object.values(r.cells));
  const count = (s: SubmissionStatus) => cells.filter((c) => c?.status === s).length;
  const total = data.rows.length * data.milestones.length;

  if (data.rows.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={Users}
          title={ws.kind === 'class' ? 'No students yet' : 'No students in this project yet'}
          action={<ButtonLink to={`/w/${ws.id}/people`}>Invite students</ButtonLink>}
        >
          Share the join link or code. As soon as students join and submit, their progress shows up here.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['To review', count('submitted') + count('in_review'), 'text-amber-700'],
          ['Returned for changes', count('changes_requested'), 'text-orange-700'],
          ['Approved', count('approved'), 'text-brand-700'],
          ['Overall completion', `${total ? Math.round((count('approved') / total) * 100) : 0}%`, 'text-ink'],
        ].map(([label, value, cls]) => (
          <div key={label as string} className="card px-4 py-3.5">
            <p className={cn('font-display text-2xl font-semibold', cls as string)}>{value}</p>
            <p className="text-[13px] text-ink-soft">{label}</p>
          </div>
        ))}
      </div>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] table-fixed border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-paper">
                <th className="sticky left-0 z-10 w-52 bg-paper px-4 py-3 text-left font-medium text-ink-soft">Student</th>
                {data.milestones.map((m) => {
                  const d = dueLabel(m.dueDate);
                  return (
                    <th key={m.id} className="px-2 py-3 text-center align-bottom font-medium">
                      <span className="block max-w-[120px] truncate text-[12.5px] text-ink" title={m.title}>{m.title.replace(/^Chapter (\d+):.*/, 'Ch. $1')}</span>
                      <span className={cn('block text-[11px] font-normal', d.tone === 'late' ? 'text-ink-soft/60' : d.tone === 'soon' ? 'text-amber-700' : 'text-ink-soft')}>{m.dueDate ? shortDate(m.dueDate).slice(0, -5) : ''}</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.student.id} className="border-b border-line last:border-0">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={r.student.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{r.student.name}</p>
                        {r.student.matricNo && <p className="text-[11.5px] text-ink-soft">{r.student.matricNo}</p>}
                      </div>
                    </div>
                  </td>
                  {data.milestones.map((m) => {
                    const c = r.cells[m.id];
                    if (!c) {
                      const overdue = m.dueDate && dueLabel(m.dueDate).tone === 'late';
                      return (
                        <td key={m.id} className="px-2 py-2.5 text-center">
                          <span className={cn('mx-auto block h-8 w-full max-w-[96px] rounded-lg border border-dashed', overdue ? 'border-red-300 bg-red-50/50' : 'border-line')} title={overdue ? 'Overdue, not submitted' : 'Not submitted'} />
                        </td>
                      );
                    }
                    const s = CELL[c.status];
                    return (
                      <td key={m.id} className="px-2 py-2.5 text-center">
                        <Link to={`/s/${c.submissionId}`} className={cn('mx-auto flex h-8 w-full max-w-[96px] items-center justify-center gap-1 rounded-lg text-[12px] font-semibold transition', s.cls)} title={`${s.label} · v${c.version}`}>
                          <s.icon className="size-3.5" />
                          {c.version > 1 && `v${c.version}`}
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line bg-paper px-4 py-3 text-[12.5px] text-ink-soft">
          {Object.entries(CELL).map(([k, v]) => (
            <span key={k} className="flex items-center gap-1.5"><span className={cn('size-3 rounded', v.cls.split(' ')[0])} />{v.label}</span>
          ))}
          <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-dashed border-red-300 bg-red-50" />Overdue</span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Student: milestone timeline

function StudentTimeline({ ws }: { ws: WorkspaceDetail }) {
  const me = useSession((s) => s.user)!;
  const { data, reload } = useFetch<{ submissions: Submission[] }>(`/workspaces/${ws.id}/submissions`);
  const [submitFor, setSubmitFor] = useState<{ m: Milestone; prev: Submission | null } | null>(null);
  const mine = (data?.submissions ?? []).filter((s) => s.studentId === me.id);
  const latestFor = (mid: string) => mine.filter((s) => s.milestoneId === mid).sort((a, b) => b.version - a.version)[0] ?? null;
  const approvedCount = ws.milestones.filter((m) => latestFor(m.id)?.status === 'approved').length;
  const reviewers = ws.members.filter((m) => m.role === 'reviewer');

  if (!data) return <PageLoader />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div>
        {ws.milestones.length === 0 ? (
          <div className="card">
            <EmptyState icon={CalendarDays} title="No milestones yet" action={ws.canManage ? <ButtonLink to={`/w/${ws.id}/milestones`}>Add milestones</ButtonLink> : undefined}>
              {ws.canManage ? 'Add the stages of your work, such as chapters or drafts, so you can submit each one.' : 'Your lecturer hasn’t set any milestones yet.'}
            </EmptyState>
          </div>
        ) : (
          <ol className="relative space-y-3">
            {ws.milestones.map((m, i) => {
              const s = latestFor(m.id);
              const due = dueLabel(m.dueDate);
              const done = s?.status === 'approved';
              const canSubmit = !s || s.status === 'changes_requested';
              return (
                <li key={m.id} className={cn('card flex flex-col gap-4 p-5 sm:flex-row sm:items-center', done && 'bg-brand-50/30')}>
                  <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full font-display font-semibold', done ? 'bg-brand-600 text-white' : s ? 'bg-paper-deep text-ink' : 'border-2 border-dashed border-line text-ink-soft')}>
                    {done ? <Check className="size-5" /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{m.title}</p>
                      {s ? <StatusBadge status={s.status} /> : <Pill tone={due.tone}>{due.text}</Pill>}
                    </div>
                    <p className="mt-0.5 text-[13.5px] text-ink-soft">
                      {s
                        ? `Version ${s.version} · submitted ${ago(s.createdAt)}${s.isLate ? ' (late)' : ''}${s.score !== null ? ` · score ${s.score}` : ''}`
                        : m.description || (m.dueDate ? `Due ${shortDate(m.dueDate)}` : 'No deadline')}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {s && (
                      <ButtonLink to={`/s/${s.id}`} variant={s.status === 'changes_requested' ? 'outline' : 'secondary'} size="sm">
                        {s.status === 'changes_requested' || s.status === 'approved' ? 'View feedback' : 'View'}
                      </ButtonLink>
                    )}
                    {canSubmit && (
                      <Button size="sm" onClick={() => setSubmitFor({ m, prev: s })}>
                        <Upload className="size-3.5" /> {s ? 'Resubmit' : 'Submit'}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <aside className="space-y-4">
        <div className="card p-5">
          <p className="text-[13px] text-ink-soft">Progress</p>
          <p className="mt-1 font-display text-3xl font-semibold">
            {approvedCount}<span className="text-lg text-ink-soft">/{ws.milestones.length}</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-deep">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${ws.milestones.length ? (approvedCount / ws.milestones.length) * 100 : 0}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-ink-soft">milestones approved</p>
        </div>
        <div className="card p-5">
          <p className="text-[13px] font-medium">{reviewers.length === 1 ? 'Your assessor' : 'Assessors'}</p>
          {reviewers.length === 0 ? (
            <div className="mt-2 text-[13.5px] text-ink-soft">
              No lecturer has joined yet.
              {ws.isOwner && <Link to={`/w/${ws.id}/people`} className="mt-2 block font-medium text-brand-700">Invite your lecturer →</Link>}
            </div>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {reviewers.map((r) => (
                <li key={r.userId} className="flex items-center gap-2.5 text-sm">
                  <Avatar name={r.name} size="sm" />
                  {r.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      <SubmitWorkModal open={!!submitFor} onClose={() => setSubmitFor(null)} workspaceId={ws.id} milestone={submitFor?.m ?? null} previous={submitFor?.prev ?? null} onDone={() => reload()} />
    </div>
  );
}

// ---------------------------------------------------------------- Submissions

function SubmissionsTab({ ws }: { ws: WorkspaceDetail }) {
  const { data } = useFetch<{ submissions: Submission[] }>(`/workspaces/${ws.id}/submissions`);
  const [filter, setFilter] = useState<'all' | 'waiting' | 'changes_requested' | 'approved'>('all');
  if (!data) return <PageLoader />;
  const subs = data.submissions.filter((s) =>
    filter === 'all' ? true : filter === 'waiting' ? s.status === 'submitted' || s.status === 'in_review' : s.status === filter,
  );
  const perspective = ws.myRole === 'reviewer' || ws.kind === 'project' ? 'reviewer' : 'student';
  return (
    <div>
      <div className="mb-4">
        <Tabs
          value={filter}
          onChange={setFilter}
          items={[
            { value: 'all', label: 'All' },
            { value: 'waiting', label: 'Awaiting review' },
            { value: 'changes_requested', label: 'Changes requested' },
            { value: 'approved', label: 'Approved' },
          ]}
        />
      </div>
      <div className="card overflow-hidden">
        {subs.length === 0 ? (
          <EmptyState icon={FileText} title="No submissions here">Every version ever submitted is kept, so you'll always have the full history.</EmptyState>
        ) : (
          <div className="divide-y divide-line">
            {subs.map((s) => (
              <SubmissionRow key={s.id} s={s} perspective={perspective} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Milestones

function MilestonesTab({ ws, reload }: { ws: WorkspaceDetail; reload: () => void }) {
  const [editing, setEditing] = useState<Milestone | 'new' | null>(null);
  return (
    <div className="max-w-3xl">
      {ws.canManage && (
        <div className="mb-4 flex justify-end">
          <Button onClick={() => setEditing('new')}><Plus className="size-4" /> Add milestone</Button>
        </div>
      )}
      <div className="card overflow-hidden">
        {ws.milestones.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No milestones yet">Milestones are the stages students submit, like chapters or drafts, each with a deadline.</EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {ws.milestones.map((m, i) => {
              const d = dueLabel(m.dueDate);
              return (
                <li key={m.id} className="flex items-center gap-4 px-5 py-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper-deep font-display text-sm font-semibold">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{m.title}</p>
                    {m.description && <p className="truncate text-[13.5px] text-ink-soft">{m.description}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-sm">{m.dueDate ? shortDate(m.dueDate) : 'No deadline'}</p>
                    {m.dueDate && <Pill tone={d.tone} className="mt-0.5">{d.text}</Pill>}
                  </div>
                  {ws.canManage && (
                    <button onClick={() => setEditing(m)} className="rounded-lg p-2 text-ink-soft hover:bg-paper-deep hover:text-ink" aria-label={`Edit ${m.title}`}>
                      <Pencil className="size-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {editing && <MilestoneModal ws={ws} milestone={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </div>
  );
}

function MilestoneModal({ ws, milestone, onClose, onSaved }: { ws: WorkspaceDetail; milestone: Milestone | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ title: milestone?.title ?? '', description: milestone?.description ?? '', dueDate: milestone?.dueDate ?? '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const del = async (force: boolean) => {
    setBusy(true);
    setError('');
    try {
      await api.del(`/milestones/${milestone!.id}${force ? '?force=true' : ''}`);
      toast('Milestone deleted');
      onSaved();
      onClose();
    } catch (e) {
      const msg = errorMessage(e);
      if (msg.includes('submission')) setConfirmDelete(msg);
      else setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={milestone ? 'Edit milestone' : 'Add milestone'}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            if (milestone) await api.patch(`/milestones/${milestone.id}`, f);
            else await api.post(`/workspaces/${ws.id}/milestones`, f);
            toast(milestone ? 'Milestone updated' : 'Milestone added. Students were notified.');
            onSaved();
            onClose();
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <div>
          <label className="label" htmlFor="m-title">Title</label>
          <input id="m-title" className="field" required autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Chapter 3: Methodology" />
        </div>
        <div>
          <label className="label" htmlFor="m-desc">What should be submitted? <span className="font-normal text-ink-soft/70">(optional)</span></label>
          <textarea id="m-desc" className="field min-h-[72px]" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="m-due">Due date</label>
          <input id="m-due" type="date" className="field" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
        </div>
        {confirmDelete && (
          <div className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {confirmDelete}
            <Button type="button" size="sm" variant="danger" className="mt-2" onClick={() => del(true)} loading={busy}>Delete milestone and its submissions</Button>
          </div>
        )}
        <ErrorNote>{error}</ErrorNote>
        <div className="flex items-center justify-between gap-2 pt-1">
          {milestone ? (
            <Button type="button" variant="ghost" className="text-red-700" onClick={() => del(false)} disabled={busy}>
              <Trash2 className="size-4" /> Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Save</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------- People and invitations

function PeopleTab({ ws, reload }: { ws: WorkspaceDetail; reload: () => void }) {
  const me = useSession((s) => s.user)!;
  const [params] = useSearchParams();
  const canInvite = ws.isOwner || ws.myRole === 'reviewer';
  const [emails, setEmails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const link = `${window.location.origin}/join/${ws.inviteCode}`;
  const inviteWho = ws.kind === 'class' ? 'students' : 'your lecturer';
  const shareText =
    ws.kind === 'class'
      ? `Join "${ws.name}" on EduFlow to submit your work digitally, no printing needed: ${link} (code ${ws.inviteCode})`
      : `Hello, I'd like you to assess my work "${ws.name}" on EduFlow. You can review and mark it on your phone or laptop: ${link}`;

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copied`);
    } catch {
      toast('Could not copy. Select and copy it manually.', 'error');
    }
  };

  const students = ws.members.filter((m) => m.role === 'student');
  const reviewers = ws.members.filter((m) => m.role === 'reviewer');

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-6">
        {canInvite && (
          <section className={cn('card overflow-hidden', params.has('created') && 'ring-2 ring-brand-500')}>
            <div className="bg-brand-800 px-6 py-5 text-white">
              <p className="text-[12px] font-semibold tracking-[0.14em] text-brand-200 uppercase">{params.has('created') ? 'Workspace ready. Now invite people' : `Invite ${inviteWho}`}</p>
              <p className="mt-1 text-[15px] text-white/80">
                {ws.kind === 'class' ? 'Students open the link (or enter the code) and join in seconds.' : 'Your lecturer opens the link, signs in, and can start reviewing straight away.'}
              </p>
              <div className="mt-4 flex items-center gap-3">
                <span className="rounded-xl bg-white/10 px-4 py-2 font-mono text-2xl font-semibold tracking-[0.25em]">{ws.inviteCode}</span>
                <Button size="sm" className="bg-white text-brand-900 hover:bg-brand-50" onClick={() => copy(ws.inviteCode, 'Code')}><Copy className="size-3.5" /> Copy code</Button>
              </div>
            </div>
            <div className="space-y-3 p-6">
              <div className="flex items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2">
                <Link2 className="size-4 shrink-0 text-ink-soft" />
                <span className="flex-1 truncate font-mono text-[13px]">{link}</span>
                <Button size="sm" variant="secondary" onClick={() => copy(link, 'Link')}>Copy</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-medium text-white hover:brightness-95">
                  <MessageCircle className="size-4" /> Share on WhatsApp
                </a>
                <a href={`mailto:?subject=${encodeURIComponent(`Join ${ws.name} on EduFlow`)}&body=${encodeURIComponent(shareText)}`} className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-medium hover:bg-paper-deep/60">
                  <Mail className="size-4" /> Email
                </a>
                {ws.canManage && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-9"
                    onClick={async () => {
                      if (!confirm('Create a new code? The old code and link will stop working.')) return;
                      await api.post(`/workspaces/${ws.id}/regenerate-code`);
                      reload();
                      toast('New invite code created');
                    }}
                  >
                    <RefreshCw className="size-3.5" /> New code
                  </Button>
                )}
              </div>
              <form
                className="space-y-2 border-t border-line pt-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  setError('');
                  try {
                    const r = await api.post<{ invited: string[]; skipped: { email: string; reason: string }[] }>(`/workspaces/${ws.id}/invitations`, { emails });
                    setEmails('');
                    reload();
                    const skipped = r.skipped.length ? ` ${r.skipped.length} skipped (${r.skipped.map((s) => s.reason).join(', ')}).` : '';
                    toast(`${r.invited.length} invitation${r.invited.length === 1 ? '' : 's'} sent.${skipped}`);
                  } catch (err) {
                    setError(errorMessage(err));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label className="label" htmlFor="inv-emails">Or invite by email</label>
                <textarea id="inv-emails" className="field min-h-[72px]" placeholder={ws.kind === 'class' ? 'Paste one or many emails' : 'Your lecturer’s email address'} value={emails} onChange={(e) => setEmails(e.target.value)} />
                <p className="text-[12.5px] text-ink-soft">They'll see the invitation in EduFlow as soon as they sign in with that email.</p>
                <ErrorNote>{error}</ErrorNote>
                <Button type="submit" loading={busy} disabled={!emails.trim()}>Send invitations</Button>
              </form>
            </div>
          </section>
        )}
        {canInvite && ws.invitations.length > 0 && (
          <section className="card overflow-hidden">
            <h3 className="border-b border-line px-5 py-3.5 font-medium">Pending invitations ({ws.invitations.length})</h3>
            <ul className="divide-y divide-line">
              {ws.invitations.map((inv) => (
                <li key={inv.id} className="flex items-center gap-3 px-5 py-3">
                  <Mail className="size-4 text-ink-soft" />
                  <span className="flex-1 truncate text-sm">{inv.email}</span>
                  <span className="text-[12.5px] text-ink-soft">{ago(inv.createdAt)}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await api.del(`/invitations/${inv.id}`);
                      reload();
                    }}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="space-y-6">
        {[
          { title: ws.kind === 'class' ? 'Lecturers' : 'Assessors', list: reviewers },
          { title: 'Students', list: students },
        ].map((group) => (
          <section key={group.title} className="card overflow-hidden">
            <h3 className="border-b border-line px-5 py-3.5 font-medium">
              {group.title} <span className="text-ink-soft">({group.list.length})</span>
            </h3>
            {group.list.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-soft">Nobody yet. Share the link or code to invite people.</p>
            ) : (
              <ul className="divide-y divide-line">
                {group.list.map((m) => {
                  const canRemove = m.userId !== me.id && !m.isOwner && ws.canManage && (m.role === 'student' || ws.isOwner);
                  return (
                    <li key={m.userId} className="flex items-center gap-3 px-5 py-3">
                      <Avatar name={m.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {m.name} {m.userId === me.id && <span className="font-normal text-ink-soft">(you)</span>}
                          {m.isOwner && <span className="ml-1.5 rounded bg-paper-deep px-1.5 py-px text-[11px] font-medium text-ink-soft">Owner</span>}
                        </p>
                        <p className="truncate text-[12.5px] text-ink-soft">{m.matricNo ? `${m.matricNo} · ` : ''}{m.email}</p>
                      </div>
                      {canRemove && (
                        <button
                          className="rounded-lg p-2 text-ink-soft hover:bg-red-50 hover:text-red-700"
                          aria-label={`Remove ${m.name}`}
                          onClick={async () => {
                            if (!confirm(`Remove ${m.name} from ${ws.name}? Their past submissions are kept.`)) return;
                            try {
                              await api.del(`/workspaces/${ws.id}/members/${m.userId}`);
                              reload();
                            } catch (e) {
                              toast(errorMessage(e), 'error');
                            }
                          }}
                        >
                          <UserMinus className="size-4" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Settings

function SettingsTab({ ws, reload }: { ws: WorkspaceDetail; reload: () => void }) {
  const me = useSession((s) => s.user)!;
  const reloadList = useWorkspaces((s) => s.load);
  const nav = useNavigate();
  const [f, setF] = useState({ name: ws.name, description: ws.description });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmName, setConfirmName] = useState('');
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="max-w-2xl space-y-6">
      {ws.canManage && (
        <form
          className="card space-y-4 p-6"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              await api.patch(`/workspaces/${ws.id}`, f);
              reload();
              reloadList();
              toast('Workspace updated');
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2 className="font-display text-lg font-semibold">Details</h2>
          <div>
            <label className="label" htmlFor="w-name">Name</label>
            <input id="w-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="w-desc">Description</label>
            <textarea id="w-desc" className="field min-h-[80px]" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </div>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" loading={busy}>Save</Button>
        </form>
      )}

      {!ws.isOwner && (
        <div className="card flex items-center justify-between gap-4 p-6">
          <div>
            <h2 className="font-medium">Leave workspace</h2>
            <p className="text-sm text-ink-soft">You can rejoin later with the invite code.</p>
          </div>
          <Button
            variant="danger"
            onClick={async () => {
              if (!confirm(`Leave ${ws.name}?`)) return;
              await api.del(`/workspaces/${ws.id}/members/${me.id}`);
              await reloadList();
              nav('/app');
            }}
          >
            Leave
          </Button>
        </div>
      )}

      {ws.isOwner && (
        <div className="card space-y-3 border-red-200 p-6">
          <h2 className="font-medium text-red-800">Delete workspace</h2>
          <p className="text-sm text-ink-soft">This permanently deletes every submission, mark, comment and voice note in this workspace. Type the workspace name to confirm.</p>
          <input className="field" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} placeholder={ws.name} />
          <Button
            variant="danger"
            disabled={confirmName !== ws.name}
            loading={deleting}
            onClick={async () => {
              setDeleting(true);
              try {
                await api.del(`/workspaces/${ws.id}`);
                await reloadList();
                toast('Workspace deleted');
                nav('/app');
              } catch (e) {
                toast(errorMessage(e), 'error');
                setDeleting(false);
              }
            }}
          >
            <Trash2 className="size-4" /> Delete permanently
          </Button>
        </div>
      )}
    </div>
  );
}

