import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  Download,
  Eraser,
  FileDown,
  Hand,
  Highlighter,
  Lock,
  MessageSquarePlus,
  Minus,
  PanelRightClose,
  PanelRightOpen,
  PenLine,
  Plus,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { loadPdf, type PDFDocumentProxy } from '../lib/pdf';
import { enqueue, useOutbox } from '../lib/outbox';
import { useSession } from '../lib/session';
import { ago, newId, shortDate } from '../lib/format';
import { cn } from '../lib/utils';
import { Button, EmptyState, PageLoader, Spinner, StatusBadge, toast } from '../components/ui';
import { PdfViewer, readPageSizes, type PageSize } from '../components/review/PdfViewer';
import { AnnotationLayer, PEN_COLORS, type Tool } from '../components/review/AnnotationLayer';
import { CommentThreads, DecisionForm, RevisionChecklist, VoiceNotes } from '../components/review/Panels';
import { SubmitWorkModal } from '../components/SubmitWorkModal';
import type { Annotation, Comment, Milestone, SubmissionDetail } from '../../shared/types';

type PanelTab = 'feedback' | 'comments' | 'revision';
type UndoAction = { type: 'add'; a: Annotation } | { type: 'erase'; a: Annotation };

export default function SubmissionPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const me = useSession((s) => s.user)!;
  const pendingSync = useOutbox((s) => s.pending);

  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [error, setError] = useState('');
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [sizes, setSizes] = useState<PageSize[]>([]);
  const pdfBytes = useRef<ArrayBuffer | null>(null);

  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [tool, setTool] = useState<Tool>(() => (window.matchMedia('(pointer: coarse)').matches ? 'hand' : 'pen'));
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const [zoom, setZoom] = useState(1);
  const [selectedPin, setSelectedPin] = useState<string | null>(params.get('c'));
  const [draft, setDraft] = useState<{ page: number; x: number; y: number } | null>(null);
  const [draftText, setDraftText] = useState('');
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 1024);
  const [panelTab, setPanelTab] = useState<PanelTab>('feedback');
  const [undo, setUndo] = useState<UndoAction[]>([]);
  const [exporting, setExporting] = useState(false);
  const [resubmit, setResubmit] = useState(false);

  // ---- Load submission + PDF
  useEffect(() => {
    let alive = true;
    setDetail(null);
    setDoc(null);
    setError('');
    (async () => {
      try {
        const d = await api.get<SubmissionDetail>(`/submissions/${id}`);
        if (!alive) return;
        setDetail(d);
        setAnnotations(d.annotations);
        setComments(d.comments);
        setUndo([]);
        setPanelTab(d.canReview && d.previousFeedback ? 'revision' : d.feedbackVisible && d.comments.length ? 'comments' : 'feedback');
        if (d.canReview && d.submission.status === 'submitted') {
          api.post(`/submissions/${id}/start-review`).then((r: any) => alive && setDetail((x) => (x ? { ...x, submission: r.submission } : x))).catch(() => {});
        }
        const res = await fetch(`/api/submissions/${id}/file`, { credentials: 'same-origin' });
        if (!res.ok) throw new Error('The document could not be downloaded.');
        const bytes = await res.arrayBuffer();
        pdfBytes.current = bytes.slice(0);
        const pdf = await loadPdf(bytes);
        const s = await readPageSizes(pdf);
        if (!alive) return;
        setSizes(s);
        setDoc(pdf);
      } catch (e) {
        if (alive) setError(errorMessage(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => () => void doc?.destroy(), [doc]);

  const canReview = !!detail?.canReview;
  const sub = detail?.submission;

  // Pins are numbered by reading order: page, then top to bottom.
  const pinned = useMemo(
    () => comments.filter((c) => !c.parentId && c.page).sort((a, b) => a.page! - b.page! || a.y! - b.y!),
    [comments],
  );
  const pinNumbers = useMemo(() => new Map(pinned.map((c, i) => [c.id, i + 1])), [pinned]);
  const byPage = useMemo(() => {
    const m = new Map<number, Annotation[]>();
    for (const a of annotations) m.set(a.page, [...(m.get(a.page) ?? []), a]);
    return m;
  }, [annotations]);
  const pinsByPage = useMemo(() => {
    const m = new Map<number, { comment: Comment; number: number }[]>();
    for (const c of pinned) m.set(c.page!, [...(m.get(c.page!) ?? []), { comment: c, number: pinNumbers.get(c.id)! }]);
    return m;
  }, [pinned, pinNumbers]);

  // ---- Mutations (queued through the offline outbox)
  const addStroke = useCallback(
    (page: number, kind: 'ink' | 'highlight', points: [number, number][], color: string, width: number) => {
      const a: Annotation = { id: newId(), submissionId: id, authorId: me.id, page, kind, data: { points, color, width }, createdAt: new Date().toISOString() };
      setAnnotations((list) => [...list, a]);
      setUndo((u) => [...u.slice(-50), { type: 'add', a }]);
      enqueue({ key: `put:ann:${a.id}`, method: 'PUT', url: `/submissions/${id}/annotations/${a.id}`, body: { page, kind, data: a.data } });
    },
    [id, me.id],
  );

  const erase = useCallback(
    (annId: string) => {
      setAnnotations((list) => {
        const a = list.find((x) => x.id === annId);
        if (a) setUndo((u) => [...u.slice(-50), { type: 'erase', a }]);
        return list.filter((x) => x.id !== annId);
      });
      enqueue({ key: `del:ann:${annId}`, method: 'DELETE', url: `/annotations/${annId}` });
    },
    [],
  );

  const doUndo = () => {
    const last = undo[undo.length - 1];
    if (!last) return;
    setUndo(undo.slice(0, -1));
    if (last.type === 'add') {
      setAnnotations((list) => list.filter((x) => x.id !== last.a.id));
      enqueue({ key: `del:ann:${last.a.id}`, method: 'DELETE', url: `/annotations/${last.a.id}` });
    } else {
      setAnnotations((list) => [...list, last.a]);
      enqueue({ key: `put:ann:${last.a.id}`, method: 'PUT', url: `/submissions/${id}/annotations/${last.a.id}`, body: { page: last.a.page, kind: last.a.kind, data: last.a.data } });
    }
  };

  useEffect(() => {
    if (!canReview) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        doUndo();
      } else if (!e.ctrlKey && !e.metaKey) {
        const map: Record<string, Tool> = { h: 'hand', p: 'pen', y: 'highlight', c: 'comment', e: 'eraser' };
        if (map[e.key]) setTool(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const addComment = (body: string, pin: { page: number; x: number; y: number } | null, parentId: string | null = null) => {
    const c: Comment = {
      id: newId(),
      submissionId: id,
      authorId: me.id,
      authorName: me.name,
      authorRole: detail!.myRole,
      parentId,
      page: pin?.page ?? null,
      x: pin?.x ?? null,
      y: pin?.y ?? null,
      body,
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    setComments((list) => [...list, c]);
    enqueue({ key: `put:com:${c.id}`, method: 'PUT', url: `/submissions/${id}/comments/${c.id}`, body: { body, parentId, page: c.page, x: c.x, y: c.y } });
    return c;
  };

  const toggleResolved = (c: Comment) => {
    setComments((list) => list.map((x) => (x.id === c.id ? { ...x, resolved: !x.resolved } : x)));
    enqueue({ key: `patch:com:${c.id}`, method: 'PATCH', url: `/comments/${c.id}`, body: { resolved: !c.resolved } });
  };

  const deleteComment = (c: Comment) => {
    setComments((list) => list.filter((x) => x.id !== c.id && x.parentId !== c.id));
    enqueue({ key: `del:com:${c.id}`, method: 'DELETE', url: `/comments/${c.id}` });
  };

  const exportAnnotated = async () => {
    if (!detail || !pdfBytes.current) return;
    setExporting(true);
    try {
      const { buildAnnotatedPdf } = await import('../lib/annotatedPdf');
      const blob = await buildAnnotatedPdf({ ...detail, annotations, comments }, pdfBytes.current.slice(0));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sub!.fileName.replace(/\.pdf$/i, '')}_marked.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setExporting(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20">
        <EmptyState icon={Lock} title="Can't open this submission" action={<Button variant="secondary" onClick={() => nav(-1)}>Go back</Button>}>{error}</EmptyState>
      </div>
    );
  }
  if (!detail || !sub) return <PageLoader />;

  const isAuthor = sub.studentId === me.id;
  const visible = detail.feedbackVisible;
  const roots = comments.filter((c) => !c.parentId);
  const latest = detail.versions[detail.versions.length - 1];
  const isLatest = latest?.id === sub.id;
  const canResubmit = isAuthor && isLatest && sub.status === 'changes_requested';

  const panelTabs: { value: PanelTab; label: string }[] = [
    { value: 'feedback', label: canReview ? 'Decision' : 'Feedback' },
    { value: 'comments', label: `Comments${visible ? ` (${roots.length})` : ''}` },
    ...(detail.previousFeedback ? [{ value: 'revision' as PanelTab, label: `Changes since v${detail.previousFeedback.version}` }] : []),
  ];

  return (
    <div className="flex h-[100dvh] flex-col bg-stone-200/70">
      {/* ---- Top bar */}
      <header className="z-20 flex shrink-0 items-center gap-3 border-b border-line bg-white px-3 py-2.5 sm:px-4">
        <Link to={`/w/${sub.workspaceId}`} className="rounded-lg p-2 text-ink-soft hover:bg-paper-deep hover:text-ink" aria-label="Back to workspace">
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-[15px] font-semibold">
              {canReview || !isAuthor ? `${sub.studentName} · ` : ''}
              {sub.milestoneTitle}
            </h1>
            <StatusBadge status={sub.status} className="hidden sm:inline-flex" />
          </div>
          <div className="flex items-center gap-2 text-[12.5px] text-ink-soft">
            {detail.versions.length > 1 ? (
              <select
                value={sub.id}
                onChange={(e) => nav(`/s/${e.target.value}`)}
                className="-ml-1 rounded-md bg-transparent px-1 py-0.5 font-medium text-ink hover:bg-paper-deep"
                aria-label="Version"
              >
                {detail.versions.map((v) => (
                  <option key={v.id} value={v.id}>Version {v.version}{v.id === latest.id ? ' (latest)' : ''}</option>
                ))}
              </select>
            ) : (
              <span>Version {sub.version}</span>
            )}
            <span className="hidden sm:inline">· {sub.pageCount} pages · submitted {ago(sub.createdAt)}{sub.isLate && ' · late'}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <a href={`/api/submissions/${sub.id}/file?download=1`} className="hidden h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-ink-soft hover:bg-paper-deep hover:text-ink md:inline-flex" title="Download original PDF">
            <Download className="size-4" /> Original
          </a>
          {(visible || canReview) && (
            <Button size="sm" variant="secondary" onClick={exportAnnotated} loading={exporting} disabled={!doc} title="Download the PDF with all marks and a feedback summary">
              <FileDown className="size-4" /> <span className="hidden sm:inline">Marked PDF</span>
            </Button>
          )}
          {canResubmit && (
            <Button size="sm" onClick={() => setResubmit(true)}>
              <Upload className="size-4" /> <span className="hidden sm:inline">Resubmit</span>
            </Button>
          )}
          <button onClick={() => setPanelOpen(!panelOpen)} className="relative rounded-lg p-2 text-ink-soft hover:bg-paper-deep hover:text-ink" aria-label={panelOpen ? 'Hide panel' : 'Show panel'}>
            {panelOpen ? <PanelRightClose className="size-5" /> : <PanelRightOpen className="size-5" />}
            {!panelOpen && roots.length > 0 && <span className="absolute top-1 right-1 size-2 rounded-full bg-pen" />}
          </button>
        </div>
      </header>

      {!visible && (
        <div className="z-10 flex shrink-0 items-center justify-center gap-2 bg-amber-50 px-4 py-2 text-center text-[13.5px] text-amber-900">
          <Lock className="size-4 shrink-0" />
          {sub.status === 'in_review' ? 'Your lecturer is reviewing this now. You will be notified when feedback is ready.' : 'Submitted. Waiting for your lecturer to start reviewing.'}
          {isAuthor && sub.status === 'submitted' && (
            <button
              className="ml-2 font-medium underline underline-offset-2"
              onClick={async () => {
                if (!confirm('Withdraw this version? You can upload a corrected file afterwards.')) return;
                try {
                  await api.del(`/submissions/${sub.id}`);
                  toast('Submission withdrawn');
                  nav(`/w/${sub.workspaceId}`);
                } catch (e) {
                  toast(errorMessage(e), 'error');
                }
              }}
            >
              Withdraw
            </button>
          )}
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        {/* ---- Document */}
        <div className={cn('relative min-w-0 flex-1 overflow-auto', canReview && 'pb-24')}>
          {!doc ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-ink-soft">
              <Spinner className="size-6" />
              Opening document…
            </div>
          ) : (
            <PdfViewer
              doc={doc}
              sizes={sizes}
              zoom={zoom}
              renderOverlay={(page, unitsHeight) => (
                <AnnotationLayer
                  page={page}
                  unitsHeight={unitsHeight}
                  annotations={byPage.get(page) ?? []}
                  pins={pinsByPage.get(page) ?? []}
                  tool={tool}
                  penColor={penColor}
                  interactive={canReview}
                  selectedPin={selectedPin}
                  draftPin={draft?.page === page ? draft : null}
                  onStroke={(kind, pts, color, width) => addStroke(page, kind, pts, color, width)}
                  onErase={erase}
                  onPlaceComment={(x, y) => {
                    setDraft({ page, x, y });
                    setDraftText('');
                    setPanelOpen(true);
                    setPanelTab('comments');
                  }}
                  onSelectPin={(cid) => {
                    setSelectedPin(cid);
                    setPanelOpen(true);
                    setPanelTab('comments');
                  }}
                />
              )}
            />
          )}

          {/* zoom */}
          <div className="fixed bottom-4 left-4 z-10 hidden items-center gap-1 rounded-xl border border-line bg-white p-1 shadow-sm sm:flex">
            <button className="rounded-lg p-1.5 hover:bg-paper-deep" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))} aria-label="Zoom out"><Minus className="size-4" /></button>
            <button className="w-12 text-center text-[12.5px] tabular-nums" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
            <button className="rounded-lg p-1.5 hover:bg-paper-deep" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))} aria-label="Zoom in"><Plus className="size-4" /></button>
          </div>
        </div>

        {/* ---- Marking toolbar */}
        {canReview && (
          <div className={cn('pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-3', panelOpen && 'lg:right-[380px]')}>
            <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-line bg-white p-1.5 shadow-xl">
              {([
                ['hand', Hand, 'Scroll (H)'],
                ['pen', PenLine, 'Pen (P)'],
                ['highlight', Highlighter, 'Highlighter (Y)'],
                ['comment', MessageSquarePlus, 'Pin a comment (C)'],
                ['eraser', Eraser, 'Eraser (E)'],
              ] as const).map(([t, Icon, label]) => (
                <button
                  key={t}
                  onClick={() => setTool(t)}
                  title={label}
                  aria-label={label}
                  aria-pressed={tool === t}
                  className={cn('flex size-10 items-center justify-center rounded-xl transition', tool === t ? (t === 'pen' || t === 'comment' ? 'bg-pen text-white' : t === 'highlight' ? 'bg-amber-300 text-ink' : 'bg-ink text-white') : 'text-ink-soft hover:bg-paper-deep')}
                >
                  <Icon className="size-[18px]" />
                </button>
              ))}
              {tool === 'pen' && (
                <div className="flex items-center gap-1 border-l border-line pl-1.5">
                  {PEN_COLORS.map((c) => (
                    <button key={c} onClick={() => setPenColor(c)} className={cn('size-6 rounded-full ring-offset-2 transition', penColor === c && 'ring-2 ring-ink/40')} style={{ background: c }} aria-label={`Pen colour ${c}`} />
                  ))}
                </div>
              )}
              <div className="ml-0.5 border-l border-line pl-1">
                <button onClick={doUndo} disabled={!undo.length} className="flex size-10 items-center justify-center rounded-xl text-ink-soft hover:bg-paper-deep disabled:opacity-30" title="Undo (Ctrl+Z)" aria-label="Undo">
                  <Undo2 className="size-[18px]" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ---- Side panel */}
        {panelOpen && (
          <aside className="absolute inset-0 z-30 flex flex-col bg-paper lg:static lg:z-auto lg:w-[380px] lg:shrink-0 lg:border-l lg:border-line">
            <div className="flex items-center gap-1 border-b border-line bg-white px-2 py-2">
              <div className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
                {panelTabs.map((t) => (
                  <button key={t.value} onClick={() => setPanelTab(t.value)} className={cn('rounded-lg px-3 py-1.5 text-[13.5px] font-medium whitespace-nowrap', panelTab === t.value ? 'bg-ink text-white' : 'text-ink-soft hover:bg-paper-deep')}>
                    {t.label}
                  </button>
                ))}
              </div>
              <button onClick={() => setPanelOpen(false)} className="rounded-lg p-2 text-ink-soft hover:bg-paper-deep lg:hidden" aria-label="Close panel">
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              {panelTab === 'feedback' && (
                <>
                  {sub.note && panelTab === 'feedback' && !detail.previousFeedback && (
                    <div className="rounded-xl bg-amber-50 p-3 text-[14px]">
                      <p className="mb-1 text-[12px] font-semibold tracking-wide text-amber-800 uppercase">{isAuthor ? 'Your note' : "Student's note"}</p>
                      {sub.note}
                    </div>
                  )}
                  {visible && (sub.status === 'approved' || sub.status === 'changes_requested') && (
                    <section className={cn('rounded-2xl p-4', sub.status === 'approved' ? 'bg-brand-50' : 'bg-orange-50')}>
                      <div className="flex items-center justify-between">
                        <StatusBadge status={sub.status} />
                        {sub.score !== null && <span className="font-display text-2xl font-semibold">{sub.score}<span className="text-sm text-ink-soft">/100</span></span>}
                      </div>
                      {sub.feedback && <p className="mt-3 text-[14.5px] leading-relaxed whitespace-pre-wrap">{sub.feedback}</p>}
                      <p className="mt-3 text-[12.5px] text-ink-soft">{sub.reviewedByName} · {sub.reviewedAt && shortDate(sub.reviewedAt)}</p>
                      {canResubmit && (
                        <Button className="mt-4 w-full" onClick={() => setResubmit(true)}>
                          <Upload className="size-4" /> Fix and resubmit
                        </Button>
                      )}
                    </section>
                  )}
                  {visible && (
                    <section>
                      <h3 className="mb-2 text-[13px] font-semibold text-ink-soft">Voice notes</h3>
                      <VoiceNotes submissionId={sub.id} notes={detail.voiceNotes} canRecord={canReview} meName={me.name} onChange={(n) => setDetail({ ...detail, voiceNotes: n })} />
                    </section>
                  )}
                  {canReview && (
                    <section>
                      <h3 className="mb-2 text-[13px] font-semibold text-ink-soft">{sub.status === 'approved' || sub.status === 'changes_requested' ? 'Update decision' : 'Return to student'}</h3>
                      <DecisionForm detail={{ ...detail, comments }} pendingSync={pendingSync} onDecided={(s) => setDetail({ ...detail, submission: s })} />
                    </section>
                  )}
                  {!visible && <p className="rounded-xl bg-white p-4 text-sm text-ink-soft">Feedback appears here once your lecturer returns it: marks on the pages, comments, voice notes and an overall summary.</p>}
                </>
              )}

              {panelTab === 'comments' && (
                <>
                  {draft && (
                    <form
                      className="rounded-2xl border border-pen/40 bg-white p-3 ring-4 ring-pen/10"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!draftText.trim()) return;
                        const c = addComment(draftText.trim(), draft);
                        setDraft(null);
                        setSelectedPin(c.id);
                      }}
                    >
                      <p className="mb-2 text-[12.5px] font-medium text-pen">New comment on page {draft.page}</p>
                      <textarea autoFocus className="field min-h-[80px] text-sm" placeholder="What should the student change here?" value={draftText} onChange={(e) => setDraftText(e.target.value)} onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (e.currentTarget.form as HTMLFormElement).requestSubmit();
                      }} />
                      <div className="mt-2 flex justify-end gap-2">
                        <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
                        <Button type="submit" size="sm" disabled={!draftText.trim()}>Pin comment</Button>
                      </div>
                    </form>
                  )}
                  {visible ? (
                    <CommentThreads
                      comments={comments}
                      pinNumbers={pinNumbers}
                      selected={selectedPin}
                      onSelect={(cid) => {
                        setSelectedPin(cid);
                        const c = comments.find((x) => x.id === cid);
                        if (c?.page) document.querySelector(`[data-page="${c.page}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      canReply={canReview || isAuthor}
                      canAddGeneral={canReview}
                      meId={me.id}
                      isAuthorStudent={isAuthor}
                      isReviewer={canReview}
                      onReply={(parent, body) => addComment(body, null, parent.id)}
                      onAddGeneral={(body) => addComment(body, null)}
                      onToggleResolved={toggleResolved}
                      onDelete={deleteComment}
                    />
                  ) : (
                    <p className="rounded-xl bg-white p-4 text-sm text-ink-soft">Comments will appear here once your lecturer returns the work.</p>
                  )}
                </>
              )}

              {panelTab === 'revision' && detail.previousFeedback && <RevisionChecklist prev={detail.previousFeedback} note={sub.note} />}
            </div>
          </aside>
        )}
      </div>

      {canResubmit && (
        <SubmitWorkModal
          open={resubmit}
          onClose={() => setResubmit(false)}
          workspaceId={sub.workspaceId}
          milestone={{ id: sub.milestoneId, title: sub.milestoneTitle, workspaceId: sub.workspaceId, description: '', dueDate: sub.milestoneDueDate, position: 0 } as Milestone}
          previous={sub}
        />
      )}
    </div>
  );
}
