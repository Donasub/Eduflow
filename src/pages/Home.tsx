import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { ArrowRight, ClipboardCheck, FolderPlus, KeyRound, Plus, Sparkles, UserPlus } from 'lucide-react';
import { useSession } from '../lib/session';
import { useFetch, useWorkspaces } from '../lib/data';
import { Button, ButtonLink, EmptyState, PageHeader } from '../components/ui';
import { ImpactCard, InvitationList, JoinCodeModal, WorkspaceCard } from '../components/Widgets';
import { SubmissionRow } from '../components/SubmissionRow';
import { CreateWorkspaceModal } from '../components/CreateWorkspaceModal';
import { CitationTool } from '../components/CitationTool';
import type { Submission } from '../../shared/types';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Home() {
  const user = useSession((s) => s.user)!;
  const { list, loaded } = useWorkspaces();
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [params] = useSearchParams();
  const loc = useLocation();
  const isLecturer = user.role === 'lecturer';
  const firstName = user.name.replace(/^(Dr|Prof|Mr|Mrs|Ms|Engr)\.?\s+/i, '').split(' ')[0];

  useEffect(() => {
    if (loc.hash === '#workspaces') document.getElementById('workspaces')?.scrollIntoView({ behavior: 'smooth' });
  }, [loc.hash]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={user.institution || (isLecturer ? 'Lecturer' : 'Student')}
        title={`${greeting()}, ${firstName}`}
        subtitle={isLecturer ? 'Your review queue and classes in one place.' : 'Your projects, deadlines and feedback in one place.'}
        actions={
          <>
            <Button variant="secondary" onClick={() => setJoining(true)}><KeyRound className="size-4" /> Join with code</Button>
            <Button onClick={() => setCreating(true)}><Plus className="size-4" /> {isLecturer ? 'New class' : 'New project'}</Button>
          </>
        }
      />

      <InvitationList />

      {loaded && list.length === 0 ? (
        <Onboarding isLecturer={isLecturer} welcome={params.has('welcome')} onCreate={() => setCreating(true)} onJoin={() => setJoining(true)} />
      ) : isLecturer ? (
        <LecturerHome />
      ) : (
        <StudentHome />
      )}

      {list.length > 0 && (
        <section id="workspaces" className="scroll-mt-20">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">Workspaces</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((w) => (
              <WorkspaceCard key={w.id} ws={w} />
            ))}
            <button onClick={() => setCreating(true)} className="flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-ink-soft transition hover:border-brand-400 hover:text-brand-700">
              <FolderPlus className="size-6" />
              <span className="text-sm font-medium">{isLecturer ? 'New class or group' : 'New project workspace'}</span>
            </button>
          </div>
        </section>
      )}

      <CreateWorkspaceModal open={creating} onClose={() => setCreating(false)} />
      <JoinCodeModal open={joining} onClose={() => setJoining(false)} />
    </div>
  );
}

function LecturerHome() {
  const { data } = useFetch<{ submissions: Submission[] }>('/review-queue');
  const queue = data?.submissions ?? [];
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Waiting for your review</h2>
            <p className="text-[13px] text-ink-soft">Oldest first, so nobody waits too long.</p>
          </div>
          {queue.length > 0 && <ButtonLink to="/review" variant="ghost" size="sm">All {queue.length} <ArrowRight className="size-3.5" /></ButtonLink>}
        </div>
        {data && queue.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title="You're all caught up">New submissions will appear here the moment students upload them.</EmptyState>
        ) : (
          <div className="divide-y divide-line">
            {queue.slice(0, 6).map((s) => (
              <SubmissionRow key={s.id} s={s} perspective="reviewer" showWorkspace />
            ))}
          </div>
        )}
      </section>
      <ImpactCard compactLayout />
    </div>
  );
}

function StudentHome() {
  const { data } = useFetch<{ submissions: Submission[] }>('/my-submissions');
  const subs = data?.submissions ?? [];
  // Only the latest version of each milestone matters for "what to do next".
  const latest = new Map<string, Submission>();
  for (const s of subs) if (!latest.has(s.milestoneId) || latest.get(s.milestoneId)!.version < s.version) latest.set(s.milestoneId, s);
  const toFix = [...latest.values()].filter((s) => s.status === 'changes_requested');
  const recent = [...latest.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-6">
        {toFix.length > 0 && (
          <section className="card overflow-hidden border-orange-200">
            <div className="border-b border-orange-100 bg-orange-50/60 px-5 py-4">
              <h2 className="font-display text-lg font-semibold">Feedback to act on</h2>
              <p className="text-[13px] text-ink-soft">Read the comments, fix your document, then resubmit only this milestone.</p>
            </div>
            <div className="divide-y divide-line">
              {toFix.map((s) => (
                <SubmissionRow key={s.id} s={s} perspective="student" showWorkspace />
              ))}
            </div>
          </section>
        )}
        <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="font-display text-lg font-semibold">Your latest submissions</h2>
          </div>
          {data && recent.length === 0 ? (
            <EmptyState icon={Sparkles} title="Nothing submitted yet">Open a workspace and upload your first milestone. Feedback will show up here.</EmptyState>
          ) : (
            <div className="divide-y divide-line">
              {recent.map((s) => (
                <SubmissionRow key={s.id} s={s} perspective="student" showWorkspace />
              ))}
            </div>
          )}
        </section>
      </div>
      <div className="space-y-6">
        <ImpactCard compactLayout />
        <CitationTool />
      </div>
    </div>
  );
}

function Onboarding({ isLecturer, welcome, onCreate, onJoin }: { isLecturer: boolean; welcome: boolean; onCreate: () => void; onJoin: () => void }) {
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-line bg-brand-50/50 px-6 py-6 sm:px-8">
        <h2 className="font-display text-2xl font-semibold">{welcome ? 'Welcome to EduFlow 👋' : 'Get started'}</h2>
        <p className="mt-1 text-ink-soft">
          {isLecturer
            ? 'Open a class for your students, or join a project a student has invited you to assess.'
            : 'Join your lecturer’s class with a code, or start your own project and invite your supervisor.'}
        </p>
      </div>
      <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <button onClick={onCreate} className="group p-6 text-left transition hover:bg-paper sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-xl bg-brand-700 text-white"><FolderPlus className="size-5" /></span>
          <p className="mt-4 text-lg font-semibold">{isLecturer ? 'Create a class' : 'Start a project'}</p>
          <p className="mt-1 text-[15px] text-ink-soft">
            {isLecturer ? 'Chapter milestones are ready to go. Invite students by email or WhatsApp link.' : 'Set up your milestones, then invite your lecturer to assess your work.'}
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700">Create <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></span>
        </button>
        <button onClick={onJoin} className="group p-6 text-left transition hover:bg-paper sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-xl bg-ink text-white"><UserPlus className="size-5" /></span>
          <p className="mt-4 text-lg font-semibold">Join with a code</p>
          <p className="mt-1 text-[15px] text-ink-soft">
            {isLecturer ? 'A student shared a project code with you? Enter it to start assessing.' : 'Your lecturer shared a 6-character code or link? Enter it here.'}
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700">Enter code <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></span>
        </button>
      </div>
    </div>
  );
}
