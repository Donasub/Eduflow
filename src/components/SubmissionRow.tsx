import { Link } from 'react-router';
import { AlertTriangle, ChevronRight, MessageSquare, Mic } from 'lucide-react';
import { ago, waitingLabel } from '../lib/format';
import { cn } from '../lib/utils';
import { Avatar, StatusBadge } from './ui';
import type { Submission } from '../../shared/types';

export function SubmissionRow({ s, perspective, showWorkspace }: { s: Submission; perspective: 'reviewer' | 'student'; showWorkspace?: boolean }) {
  const waiting = s.status === 'submitted' || s.status === 'in_review';
  const longWait = waiting && Date.now() - Date.parse(s.createdAt) > 3 * 86400_000;
  const meta = (
    <>
      {perspective === 'reviewer' && waiting && (
        <span className={cn('flex items-center gap-1 text-[12px] whitespace-nowrap', longWait ? 'font-medium text-red-700' : 'text-ink-soft')}>
          {longWait && <AlertTriangle className="size-3" />}
          {waitingLabel(s.createdAt)}
        </span>
      )}
      {s.score !== null && !waiting && <span className="text-[12px] whitespace-nowrap text-ink-soft">Score {s.score}</span>}
    </>
  );
  return (
    <Link to={`/s/${s.id}`} className="group flex items-start gap-3.5 px-4 py-4 transition hover:bg-paper sm:items-center sm:gap-4 sm:px-5">
      {perspective === 'reviewer' ? (
        <Avatar name={s.studentName} />
      ) : (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-paper-deep font-display text-[13px] font-semibold text-ink-soft">v{s.version}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <p className="truncate font-medium">{perspective === 'reviewer' ? s.studentName : s.milestoneTitle}</p>
          {s.isLate && <span className="rounded bg-red-50 px-1.5 text-[11px] font-semibold text-red-700">LATE</span>}
        </div>
        {perspective === 'reviewer' && (
          <p className="truncate text-[13.5px] text-ink">
            {s.milestoneTitle}
            {s.version > 1 && <span className="text-ink-soft"> · version {s.version}</span>}
          </p>
        )}
        <p className="mt-0.5 truncate text-[13px] text-ink-soft">
          {showWorkspace && `${s.workspaceName} · `}
          {s.pageCount} page{s.pageCount === 1 ? '' : 's'} · {ago(s.createdAt)}
          {s.commentCount > 0 && (
            <span className="ml-2 inline-flex items-center gap-0.5"><MessageSquare className="size-3" /> {s.commentCount}</span>
          )}
          {s.voiceNoteCount > 0 && (
            <span className="ml-2 inline-flex items-center gap-0.5"><Mic className="size-3" /> {s.voiceNoteCount}</span>
          )}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 sm:hidden">
          <StatusBadge status={s.status} />
          {meta}
        </div>
      </div>
      <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
        <StatusBadge status={s.status} />
        {meta}
      </div>
      <ChevronRight className="hidden size-4 shrink-0 text-ink-soft/50 transition group-hover:text-ink-soft sm:block" />
    </Link>
  );
}
