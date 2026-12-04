import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle, CornerDownRight, ListChecks, Mic, MessageSquarePlus, Pause, Play, Square, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { ago } from '../../lib/format';
import { cn } from '../../lib/utils';
import { useOnline } from '../../lib/data';
import { Button, ErrorNote, toast } from '../ui';
import type { Comment, SubmissionDetail, VoiceNote } from '../../../shared/types';

// ---------------------------------------------------------------- Comment threads

export function CommentThreads({
  comments,
  pinNumbers,
  selected,
  onSelect,
  canReply,
  canAddGeneral,
  meId,
  isAuthorStudent,
  isReviewer,
  onReply,
  onAddGeneral,
  onToggleResolved,
  onDelete,
}: {
  comments: Comment[];
  pinNumbers: Map<string, number>;
  selected: string | null;
  onSelect: (id: string) => void;
  canReply: boolean;
  canAddGeneral: boolean;
  meId: string;
  isAuthorStudent: boolean;
  isReviewer: boolean;
  onReply: (parent: Comment, body: string) => void;
  onAddGeneral: (body: string) => void;
  onToggleResolved: (c: Comment) => void;
  onDelete: (c: Comment) => void;
}) {
  const roots = comments
    .filter((c) => !c.parentId)
    .sort((a, b) => (pinNumbers.get(a.id) ?? 1e9) - (pinNumbers.get(b.id) ?? 1e9) || a.createdAt.localeCompare(b.createdAt));
  const refs = useRef(new Map<string, HTMLDivElement>());
  const [general, setGeneral] = useState('');

  useEffect(() => {
    if (selected) refs.current.get(selected)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selected]);

  const fixed = roots.filter((c) => c.resolved).length;

  return (
    <div className="space-y-3">
      {roots.length > 0 && (
        <div className="flex items-center justify-between px-1 text-[12.5px] text-ink-soft">
          <span>{roots.length} comment{roots.length === 1 ? '' : 's'}</span>
          <span className="text-brand-700">{fixed} marked as fixed</span>
        </div>
      )}
      {roots.length === 0 && (
        <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-ink-soft">
          {isReviewer ? 'Choose the comment tool, then tap anywhere on a page to pin a comment there.' : 'No comments on this version.'}
        </p>
      )}
      {roots.map((c) => {
        const replies = comments.filter((r) => r.parentId === c.id);
        const n = pinNumbers.get(c.id);
        return (
          <div
            key={c.id}
            ref={(el) => {
              if (el) refs.current.set(c.id, el);
            }}
            onClick={() => onSelect(c.id)}
            className={cn('rounded-2xl border bg-white p-4 transition', selected === c.id ? 'border-pen/50 ring-4 ring-pen/10' : 'border-line hover:border-stone-300')}
          >
            <div className="flex items-start gap-3">
              <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white', n ? (c.resolved ? 'bg-brand-600' : 'bg-pen') : 'bg-ink')}>{n ?? 'G'}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] text-ink-soft">
                  <span className="font-medium text-ink">{c.authorName}</span> · {c.page ? `page ${c.page}` : 'general'} · {ago(c.createdAt)}
                </p>
                <p className="mt-1 text-[14.5px] leading-snug whitespace-pre-wrap">{c.body}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {(isAuthorStudent || isReviewer) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleResolved(c);
                      }}
                      className={cn('inline-flex items-center gap-1 text-[12.5px] font-medium', c.resolved ? 'text-brand-700' : 'text-ink-soft hover:text-ink')}
                    >
                      {c.resolved ? <CheckCircle2 className="size-3.5" /> : <Circle className="size-3.5" />}
                      {c.resolved ? 'Fixed' : 'Mark as fixed'}
                    </button>
                  )}
                  {c.authorId === meId && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm('Delete this comment?')) onDelete(c);
                      }}
                      className="inline-flex items-center gap-1 text-[12.5px] text-ink-soft hover:text-red-700"
                    >
                      <Trash2 className="size-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
            {replies.length > 0 && (
              <div className="mt-3 space-y-2.5 border-t border-line pt-3 pl-9">
                {replies.map((r) => (
                  <div key={r.id} className="flex gap-2">
                    <CornerDownRight className="mt-0.5 size-3.5 shrink-0 text-ink-soft/60" />
                    <div>
                      <p className="text-[12.5px] text-ink-soft"><span className="font-medium text-ink">{r.authorName}</span> · {ago(r.createdAt)}</p>
                      <p className="text-[14px] leading-snug whitespace-pre-wrap">{r.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {canReply && selected === c.id && <ReplyBox onSubmit={(body) => onReply(c, body)} />}
          </div>
        );
      })}
      {canAddGeneral && (
        <form
          className="rounded-2xl border border-dashed border-line p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!general.trim()) return;
            onAddGeneral(general.trim());
            setGeneral('');
          }}
        >
          <textarea className="field min-h-[60px] text-sm" placeholder="Add a general comment (not tied to a spot)…" value={general} onChange={(e) => setGeneral(e.target.value)} />
          <Button type="submit" size="sm" variant="secondary" className="mt-2" disabled={!general.trim()}>
            <MessageSquarePlus className="size-3.5" /> Add comment
          </Button>
        </form>
      )}
    </div>
  );
}

function ReplyBox({ onSubmit }: { onSubmit: (body: string) => void }) {
  const [body, setBody] = useState('');
  return (
    <form
      className="mt-3 flex gap-2 pl-9"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault();
        if (!body.trim()) return;
        onSubmit(body.trim());
        setBody('');
      }}
    >
      <input className="field h-9 py-1.5 text-sm" placeholder="Reply…" value={body} onChange={(e) => setBody(e.target.value)} autoFocus />
      <Button type="submit" size="sm" className="h-9" disabled={!body.trim()}>Send</Button>
    </form>
  );
}

// ---------------------------------------------------------------- Voice notes

function pickMime() {
  const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'];
  return options.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? '';
}

function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

export function VoiceNotes({ submissionId, notes, canRecord, onChange, meName }: { submissionId: string; notes: VoiceNote[]; canRecord: boolean; onChange: (n: VoiceNote[]) => void; meName: string }) {
  const online = useOnline();
  const [state, setState] = useState<'idle' | 'recording' | 'uploading'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);
  const timer = useRef<number>(0);

  useEffect(() => () => {
    clearInterval(timer.current);
    rec.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser cannot record audio. Try Chrome or the latest Safari.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mime = pickMime();
      const r = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(timer.current);
        const duration = (Date.now() - started.current) / 1000;
        const type = (r.mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(chunks.current, { type });
        if (duration < 1) {
          setState('idle');
          return;
        }
        setState('uploading');
        const form = new FormData();
        form.append('durationSec', String(Math.round(duration)));
        form.append('audio', blob, `voice.${type.includes('mp4') ? 'm4a' : type.split('/')[1]}`);
        try {
          const res = await api.upload<{ voiceNote: VoiceNote }>(`/submissions/${submissionId}/voice`, form);
          onChange([...notes, { ...res.voiceNote, authorName: meName }]);
          toast('Voice note saved');
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setState('idle');
        }
      };
      rec.current = r;
      r.start(1000);
      started.current = Date.now();
      setSeconds(0);
      timer.current = window.setInterval(() => {
        const s = (Date.now() - started.current) / 1000;
        setSeconds(s);
        if (s >= 300) r.stop(); // 5 minute cap keeps files small on mobile data
      }, 250);
      setState('recording');
    } catch {
      setError('Microphone access was blocked. Allow it in your browser settings to record.');
    }
  };

  return (
    <div className="space-y-3">
      {notes.map((n) => (
        <VoicePlayer key={n.id} note={n} canDelete={canRecord && n.authorName === meName} onDelete={async () => {
          if (!confirm('Delete this voice note?')) return;
          await api.del(`/voice/${n.id}`);
          onChange(notes.filter((x) => x.id !== n.id));
        }} />
      ))}
      {notes.length === 0 && !canRecord && <p className="text-sm text-ink-soft">No voice notes.</p>}
      {canRecord &&
        (state === 'recording' ? (
          <button onClick={() => rec.current?.stop()} className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-pen py-3 text-sm font-medium text-white shadow-lg shadow-red-600/20">
            <span className="size-2.5 animate-pulse rounded-full bg-white" /> Recording {fmtTime(seconds)}. Tap to stop and save.
            <Square className="size-3.5 fill-white" />
          </button>
        ) : (
          <Button variant="secondary" className="w-full" onClick={start} loading={state === 'uploading'} disabled={!online}>
            <Mic className="size-4" /> {state === 'uploading' ? 'Saving…' : online ? 'Record a voice note' : 'Connect to record'}
          </Button>
        ))}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

function VoicePlayer({ note, canDelete, onDelete }: { note: VoiceNote; canDelete: boolean; onDelete: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const total = note.durationSec || 1;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-2.5 pr-3">
      <button
        onClick={() => (playing ? audio.current?.pause() : audio.current?.play())}
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white"
        aria-label={playing ? 'Pause' : 'Play'}
      >
        {playing ? <Pause className="size-4 fill-white" /> : <Play className="ml-0.5 size-4 fill-white" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="h-1.5 overflow-hidden rounded-full bg-paper-deep">
          <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${Math.min(100, (t / total) * 100)}%` }} />
        </div>
        <p className="mt-1 text-[12px] text-ink-soft">
          {note.authorName} · {fmtTime(playing || t ? t : total)} · {ago(note.createdAt)}
        </p>
      </div>
      {canDelete && (
        <button onClick={onDelete} className="rounded-lg p-1.5 text-ink-soft hover:bg-red-50 hover:text-red-700" aria-label="Delete voice note">
          <Trash2 className="size-3.5" />
        </button>
      )}
      <audio
        ref={audio}
        src={`/api/voice/${note.id}`}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setT(0);
        }}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
      />
    </div>
  );
}

// ---------------------------------------------------------------- Decision

export function DecisionForm({ detail, pendingSync, onDecided }: { detail: SubmissionDetail; pendingSync: number; onDecided: (d: SubmissionDetail['submission']) => void }) {
  const s = detail.submission;
  const decided = s.status === 'approved' || s.status === 'changes_requested';
  const [feedback, setFeedback] = useState(s.feedback);
  const [score, setScore] = useState(s.score === null ? '' : String(s.score));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const online = useOnline();
  const pinned = detail.comments.filter((c) => !c.parentId).length;

  const send = async (decision: 'approved' | 'changes_requested') => {
    setBusy(decision);
    setError('');
    try {
      const r = await api.post<{ submission: SubmissionDetail['submission'] }>(`/submissions/${s.id}/decision`, {
        decision,
        feedback,
        score: score === '' ? null : Number(score),
      });
      onDecided(r.submission);
      toast(decision === 'approved' ? `Approved. ${s.studentName} has been notified.` : `Returned to ${s.studentName} with your feedback.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="fb">Overall feedback</label>
        <textarea id="fb" className="field min-h-[110px] text-sm" placeholder="Summarise what is good and what must change before approval." value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      </div>
      <div className="flex items-center gap-3">
        <label className="label mb-0 shrink-0" htmlFor="score">Score <span className="font-normal text-ink-soft/70">(optional)</span></label>
        <input id="score" type="number" min={0} max={100} className="field h-9 w-24 py-1" value={score} onChange={(e) => setScore(e.target.value)} />
        <span className="text-sm text-ink-soft">/ 100</span>
      </div>
      <p className="text-[12.5px] text-ink-soft">
        The student will get your {pinned} comment{pinned === 1 ? '' : 's'}, all page marks{detail.voiceNotes.length ? `, ${detail.voiceNotes.length} voice note${detail.voiceNotes.length === 1 ? '' : 's'}` : ''} and this summary.
      </p>
      {pendingSync > 0 && <ErrorNote>{pendingSync} mark{pendingSync === 1 ? ' is' : 's are'} still syncing. Wait for them before you return the work.</ErrorNote>}
      <ErrorNote>{error}</ErrorNote>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="danger" onClick={() => send('changes_requested')} loading={busy === 'changes_requested'} disabled={!!busy || pendingSync > 0 || !online}>
          Request changes
        </Button>
        <Button onClick={() => send('approved')} loading={busy === 'approved'} disabled={!!busy || pendingSync > 0 || !online}>
          Approve
        </Button>
      </div>
      {decided && <p className="text-center text-[12.5px] text-ink-soft">Already returned. Sending again updates the decision and notifies the student.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- Revision checklist (previous version)

export function RevisionChecklist({ prev, note }: { prev: NonNullable<SubmissionDetail['previousFeedback']>; note: string }) {
  const items = prev.comments;
  const done = items.filter((c) => c.resolved).length;
  return (
    <div className="space-y-3">
      {note && (
        <div className="rounded-xl bg-amber-50 p-3 text-[14px]">
          <p className="mb-1 text-[12px] font-semibold tracking-wide text-amber-800 uppercase">Student's note</p>
          {note}
        </div>
      )}
      <div className="flex items-center gap-2">
        <ListChecks className="size-4 text-brand-700" />
        <p className="text-sm font-medium">
          {done} of {items.length} comments from version {prev.version} marked as fixed
        </p>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-paper-deep">
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
      </div>
      <ul className="space-y-2">
        {items.map((c) => (
          <li key={c.id} className="flex gap-2.5 rounded-xl border border-line bg-white p-3 text-[14px]">
            {c.resolved ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-600" /> : <Circle className="mt-0.5 size-4 shrink-0 text-ink-soft/50" />}
            <span>
              <span className="text-[12px] text-ink-soft">{c.page ? `Page ${c.page}` : 'General'} · </span>
              {c.body}
            </span>
          </li>
        ))}
      </ul>
      <a href={`/s/${prev.submissionId}`} target="_blank" rel="noreferrer" className="inline-block text-sm font-medium text-brand-700 hover:underline">
        Open version {prev.version} in a new tab →
      </a>
    </div>
  );
}

