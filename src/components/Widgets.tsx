import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Check, Clock, FileText, KeyRound, Leaf, Mail, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useFetch, useWorkspaces } from '../lib/data';
import { useSession } from '../lib/session';
import { ago, compact, dueLabel, money, turnaround } from '../lib/format';
import { cn } from '../lib/utils';
import { Button, ErrorNote, Modal, Pill, toast } from './ui';
import type { ImpactStats, Invitation, WorkspaceSummary } from '../../shared/types';

// ---------------------------------------------------------------- Impact meter

export function ImpactCard({ compactLayout }: { compactLayout?: boolean }) {
  const user = useSession((s) => s.user)!;
  const { data } = useFetch<ImpactStats>('/stats/impact');
  const isLecturer = user.role === 'lecturer';
  const s = data;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-brand-900 p-6 text-white">
      <Leaf className="pointer-events-none absolute -right-6 -bottom-6 size-36 text-white/5" />
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.14em] text-brand-300 uppercase">{isLecturer ? 'Saved for your students' : 'You have saved'}</p>
          <p className="mt-2 font-display text-[40px] leading-none font-semibold tracking-tight tabular-nums">{s ? money(s.moneySaved, s.currency) : '…'}</p>
          <p className="mt-2 text-[13.5px] text-white/65">in printing and binding, worked out from real page counts</p>
        </div>
      </div>
      <div className={cn('mt-6 grid gap-px overflow-hidden rounded-xl bg-white/10', compactLayout ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4')}>
        {[
          [s ? compact(s.sheetsSaved) : '…', 'sheets not printed'],
          [s ? String(s.printShopTripsAvoided) : '…', 'print-shop trips avoided'],
          [s ? (s.treesSaved < 0.1 ? `${(s.treesSaved * 100).toFixed(1)}%` : s.treesSaved.toFixed(2)) : '…', s && s.treesSaved < 0.1 ? 'of a tree saved' : 'trees saved'],
          [s ? turnaround(s.avgTurnaroundHours) : '…', isLecturer ? 'your avg. turnaround' : 'avg. feedback time'],
        ].map(([v, l]) => (
          <div key={l} className="bg-brand-900 px-4 py-3">
            <p className="text-lg font-semibold tabular-nums">{v}</p>
            <p className="text-[12px] text-white/55">{l}</p>
          </div>
        ))}
      </div>
      <Link to="/settings#printing" className="mt-4 inline-block text-[12.5px] text-brand-300 hover:text-white">
        Based on {s?.currency ?? ''}
        {user.costPerPage}/page and {s?.currency ?? ''}
        {user.bindingCost} binding. Adjust →
      </Link>
    </div>
  );
}

// ---------------------------------------------------------------- Invitations

export function InvitationList({ onChange }: { onChange?: () => void }) {
  const { data, reload } = useFetch<{ invitations: Invitation[] }>('/invitations');
  const reloadList = useWorkspaces((s) => s.load);
  const refreshCounts = useSession((s) => s.refreshCounts);
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  if (!data || data.invitations.length === 0) return null;

  const respond = async (inv: Invitation, action: 'accept' | 'decline') => {
    setBusy(inv.id + action);
    try {
      await api.post(`/invitations/${inv.id}/${action}`);
      await Promise.all([reload(), reloadList(), refreshCounts()]);
      onChange?.();
      if (action === 'accept') {
        toast(`You joined ${inv.workspaceName}.`);
        nav(`/w/${inv.workspaceId}`);
      }
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      {data.invitations.map((inv) => (
        <div key={inv.id} className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-700 ring-1 ring-amber-200"><Mail className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {inv.invitedByName} invited you to <span className="font-semibold">{inv.workspaceName}</span>
            </p>
            <p className="text-[13.5px] text-ink-soft">
              {inv.workspaceKind === 'project' ? 'They would like you to assess their work.' : 'Join to submit your work digitally.'} · {ago(inv.createdAt)}
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" loading={busy === inv.id + 'decline'} onClick={() => respond(inv, 'decline')}>
              <X className="size-3.5" /> Decline
            </Button>
            <Button size="sm" loading={busy === inv.id + 'accept'} onClick={() => respond(inv, 'accept')}>
              <Check className="size-3.5" /> Accept
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Join with code

export function JoinCodeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const nav = useNavigate();
  return (
    <Modal open={open} onClose={onClose} title="Join with a code">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const c = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (c.length < 4) return setError('Enter the code you were given.');
          onClose();
          nav(`/join/${c}`);
        }}
        className="space-y-4"
      >
        <p className="text-sm text-ink-soft">Your lecturer, or a student who wants you to assess their work, can share a 6-character code.</p>
        <div className="relative">
          <KeyRound className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <input
            autoFocus
            className="field pl-10 font-mono text-lg tracking-[0.3em] uppercase"
            placeholder="ABC123"
            maxLength={12}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError('');
            }}
          />
        </div>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit">Continue</Button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------- Workspace card

export function WorkspaceCard({ ws }: { ws: WorkspaceSummary }) {
  const due = ws.nextMilestone ? dueLabel(ws.nextMilestone.dueDate) : null;
  return (
    <Link to={`/w/${ws.id}`} className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <Pill tone={ws.kind === 'class' ? 'brand' : 'soon'}>{ws.kind === 'class' ? 'Class' : 'Project'}</Pill>
        {ws.awaitingReview > 0 && (
          <span className="flex items-center gap-1 text-[12.5px] font-medium text-pen">
            <Clock className="size-3.5" /> {ws.awaitingReview} {ws.myRole === 'reviewer' ? 'to review' : 'awaiting review'}
          </span>
        )}
      </div>
      <h3 className="mt-3 line-clamp-2 font-display text-lg leading-snug font-semibold group-hover:text-brand-800">{ws.name}</h3>
      <p className="mt-1 text-[13.5px] text-ink-soft">
        {ws.isOwner ? 'You own this' : `By ${ws.ownerName}`} · {ws.studentCount} student{ws.studentCount === 1 ? '' : 's'}
        {ws.reviewerCount > 0 && ` · ${ws.reviewerCount} lecturer${ws.reviewerCount === 1 ? '' : 's'}`}
      </p>
      <div className="mt-auto flex items-center justify-between pt-5 text-[13px]">
        {ws.nextMilestone ? (
          <span className="flex min-w-0 items-center gap-1.5 text-ink-soft">
            <FileText className="size-3.5 shrink-0" />
            <span className="truncate">{ws.nextMilestone.title}</span>
            {due && <Pill tone={due.tone}>{due.text}</Pill>}
          </span>
        ) : (
          <span className="text-ink-soft">No upcoming deadlines</span>
        )}
        <ArrowRight className="size-4 shrink-0 text-ink-soft transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
      </div>
    </Link>
  );
}
