import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Camera, CheckCircle2, FileText, ListChecks, UploadCloud, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { fileSize } from '../lib/format';
import { useOnline } from '../lib/data';
import { cn } from '../lib/utils';
import { Button, ErrorNote, Modal, toast } from './ui';
import type { Comment, Milestone, Submission, SubmissionDetail } from '../../shared/types';

const MAX_MB = 50;

export function SubmitWorkModal({
  open,
  onClose,
  workspaceId,
  milestone,
  previous,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  milestone: Milestone | null;
  previous: Submission | null;
  onDone?: (s: Submission) => void;
}) {
  const nav = useNavigate();
  const online = useOnline();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<number | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [note, setNote] = useState('');
  const [checklist, setChecklist] = useState<Comment[]>([]);
  const [addressed, setAddressed] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setPages(null);
    setNote('');
    setError('');
    setProgress(null);
    setAddressed(new Set());
    setChecklist([]);
    if (previous) {
      api
        .get<SubmissionDetail>(`/submissions/${previous.id}`)
        .then((d) => {
          const roots = d.comments.filter((c) => !c.parentId && c.authorRole === 'reviewer');
          setChecklist(roots);
          setAddressed(new Set(roots.filter((c) => c.resolved).map((c) => c.id)));
        })
        .catch(() => {});
    }
  }, [open, previous]);

  const accept = async (list: FileList | File[] | null) => {
    if (!list || list.length === 0) return;
    const files = [...list];
    setError('');
    setPreparing(true);
    try {
      let pdf: File;
      if (files.every((f) => f.type.startsWith('image/'))) {
        const { imagesToPdf } = await import('../lib/images2pdf');
        pdf = await imagesToPdf(files, `${milestone?.title ?? 'submission'}.pdf`);
      } else if (files.length === 1 && (files[0].type === 'application/pdf' || files[0].name.toLowerCase().endsWith('.pdf'))) {
        pdf = files[0];
      } else {
        throw new Error('Upload one PDF, or one or more photos (JPG or PNG). From Word, use File → Save As → PDF.');
      }
      if (pdf.size > MAX_MB * 1024 * 1024) throw new Error(`That file is ${fileSize(pdf.size)}. The limit is ${MAX_MB} MB.`);
      const { countPages } = await import('../lib/pdf');
      setPages(await countPages(pdf));
      setFile(pdf);
    } catch (e) {
      setFile(null);
      setPages(null);
      setError(e instanceof Error && e.message.includes('Invalid PDF') ? 'That PDF could not be opened. It may be damaged.' : errorMessage(e));
    } finally {
      setPreparing(false);
    }
  };

  const submit = async () => {
    if (!file || !milestone) return;
    setError('');
    setProgress(0);
    const form = new FormData();
    form.append('milestoneId', milestone.id);
    form.append('note', note);
    form.append('addressedCommentIds', JSON.stringify([...addressed]));
    form.append('file', file, file.name);
    try {
      const r = await api.upload<{ submission: Submission }>(`/workspaces/${workspaceId}/submissions`, form, setProgress);
      toast(`${milestone.title} submitted. Your lecturer has been notified.`);
      onDone?.(r.submission);
      onClose();
      nav(`/s/${r.submission.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setProgress(null);
    }
  };

  const uploading = progress !== null;

  return (
    <Modal open={open} onClose={uploading ? () => {} : onClose} title={previous ? `Resubmit ${milestone?.title ?? ''}` : `Submit ${milestone?.title ?? ''}`} wide>
      <div className="space-y-5">
        {!file ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              accept(e.dataTransfer.files);
            }}
            className={cn('rounded-2xl border-2 border-dashed p-8 text-center transition', drag ? 'border-brand-500 bg-brand-50' : 'border-line bg-paper')}
          >
            <UploadCloud className="mx-auto size-9 text-brand-600" />
            <p className="mt-3 font-medium">{preparing ? 'Preparing your file…' : 'Drop your PDF here'}</p>
            <p className="mt-1 text-sm text-ink-soft">PDF up to {MAX_MB} MB, or photos of your pages</p>
            <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => inputRef.current?.click()} loading={preparing}>
                <FileText className="size-4" /> Choose file
              </Button>
              <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-medium hover:bg-paper-deep/60">
                <Camera className="size-4" /> Photograph pages
                <input type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={(e) => accept(e.target.files)} />
              </label>
            </div>
            <input ref={inputRef} type="file" accept="application/pdf,.pdf,image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => accept(e.target.files)} />
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-4">
            <span className="flex size-11 items-center justify-center rounded-xl bg-red-50 text-[11px] font-bold text-red-700">PDF</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{file.name}</p>
              <p className="text-[13px] text-ink-soft">
                {pages} page{pages === 1 ? '' : 's'} · {fileSize(file.size)} · <span className="text-brand-700">{pages} sheet{pages === 1 ? '' : 's'} of paper saved</span>
              </p>
            </div>
            {!uploading && (
              <button onClick={() => setFile(null)} className="rounded-lg p-2 text-ink-soft hover:bg-paper-deep" aria-label="Remove file">
                <X className="size-4" />
              </button>
            )}
          </div>
        )}

        {checklist.length > 0 && (
          <div className="rounded-2xl border border-line">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <ListChecks className="size-4 text-brand-700" />
              <p className="text-sm font-medium">Revision checklist: tick what you fixed in this version</p>
            </div>
            <ul className="max-h-56 divide-y divide-line overflow-y-auto">
              {checklist.map((c) => (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-paper">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 accent-brand-700"
                      checked={addressed.has(c.id)}
                      onChange={(e) => {
                        const next = new Set(addressed);
                        if (e.target.checked) next.add(c.id);
                        else next.delete(c.id);
                        setAddressed(next);
                      }}
                    />
                    <span className="text-[14px]">
                      <span className="mr-1.5 text-[12px] font-semibold text-pen">{c.page ? `#${checklist.filter((x) => x.page).indexOf(c) + 1} · p.${c.page}` : 'General'}</span>
                      {c.body}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <label className="label" htmlFor="sub-note">Note to your lecturer <span className="font-normal text-ink-soft/70">(optional)</span></label>
          <textarea id="sub-note" className="field min-h-[72px]" maxLength={2000} placeholder={previous ? 'What changed in this version?' : 'Anything they should know before reading?'} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        {uploading && (
          <div>
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span className="font-medium">{progress! < 1 ? 'Uploading…' : 'Saving…'}</span>
              <span className="tabular-nums text-ink-soft">{Math.round(progress! * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-paper-deep">
              <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${Math.max(3, progress! * 100)}%` }} />
            </div>
          </div>
        )}

        {!online && <ErrorNote>You're offline. Uploading will be possible as soon as you reconnect.</ErrorNote>}
        <ErrorNote>{error}</ErrorNote>

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="hidden text-[12.5px] text-ink-soft sm:block">You can withdraw it until your lecturer starts reviewing.</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose} disabled={uploading}>Cancel</Button>
            <Button onClick={submit} disabled={!file || !online} loading={uploading}>
              <CheckCircle2 className="size-4" /> Submit {previous ? `version ${previous.version + 1}` : ''}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
