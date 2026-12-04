import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowRight, Users } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useFetch, useWorkspaces } from '../lib/data';
import { useSession } from '../lib/session';
import { Button, ButtonLink, ErrorNote, Logo, PageLoader } from '../components/ui';
import type { WorkspaceKind } from '../../shared/types';

interface Preview {
  workspace: { id: string; name: string; description: string; kind: WorkspaceKind; ownerName: string; ownerInstitution: string };
  isMember: boolean;
}

export default function Join() {
  const { code = '' } = useParams();
  const { user, loaded } = useSession();
  const reloadList = useWorkspaces((s) => s.load);
  const nav = useNavigate();
  const { data, error, loading } = useFetch<Preview>(loaded ? `/join/${encodeURIComponent(code)}` : null);
  const [busy, setBusy] = useState(false);
  const [joinError, setJoinError] = useState('');

  const ws = data?.workspace;
  const next = encodeURIComponent(`/join/${code}`);
  // A class invites students; a student project invites lecturers.
  const expectedRole = ws?.kind === 'project' ? 'lecturer' : 'student';

  return (
    <div className="flex min-h-screen flex-col items-center bg-paper px-5 py-10">
      <Link to="/"><Logo /></Link>
      <div className="mt-12 w-full max-w-md">
        {!loaded || loading ? (
          <PageLoader />
        ) : error || !ws ? (
          <div className="card p-8 text-center">
            <h1 className="font-display text-2xl font-semibold">Invite code not found</h1>
            <p className="mt-2 text-ink-soft">{error ?? 'Check the code with whoever shared it.'}</p>
            <ButtonLink to={user ? '/app' : '/'} variant="secondary" className="mt-6">Go back</ButtonLink>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="bg-brand-800 px-8 py-7 text-white">
              <span className="text-[12px] font-semibold tracking-[0.14em] text-brand-200 uppercase">
                {ws.kind === 'class' ? 'You are invited to join a class' : 'You are invited to assess a project'}
              </span>
              <h1 className="mt-2 font-display text-[26px] leading-tight font-semibold">{ws.name}</h1>
              <p className="mt-2 flex items-center gap-2 text-sm text-white/75">
                <Users className="size-4" /> {ws.kind === 'class' ? 'Run by' : 'Created by'} {ws.ownerName}
                {ws.ownerInstitution && ` · ${ws.ownerInstitution}`}
              </p>
            </div>
            <div className="space-y-5 p-8">
              {ws.description && <p className="text-ink-soft">{ws.description}</p>}
              <ul className="space-y-2 text-[15px]">
                {(ws.kind === 'class'
                  ? ['Submit each milestone as a PDF or phone photos', 'Get marked pages, comments and voice notes back', 'No printing or binding, ever']
                  : ['Review the student’s work on screen', 'Mark with pen, comments and voice notes', 'Approve or request changes in one click']
                ).map((t) => (
                  <li key={t} className="flex gap-2.5"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-600" />{t}</li>
                ))}
              </ul>
              {data!.isMember ? (
                <ButtonLink to={`/w/${ws.id}`} size="lg" className="w-full">Open workspace <ArrowRight className="size-4" /></ButtonLink>
              ) : user ? (
                <>
                  <ErrorNote>{joinError}</ErrorNote>
                  <Button
                    size="lg"
                    className="w-full"
                    loading={busy}
                    onClick={async () => {
                      setBusy(true);
                      setJoinError('');
                      try {
                        const r = await api.post<{ workspaceId: string }>(`/join/${encodeURIComponent(code)}`);
                        await reloadList();
                        nav(`/w/${r.workspaceId}`, { replace: true });
                      } catch (e) {
                        setJoinError(errorMessage(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Join as {user.role === 'lecturer' ? 'a lecturer (reviewer)' : 'a student'}
                  </Button>
                  <p className="text-center text-[13px] text-ink-soft">Signed in as {user.email}</p>
                </>
              ) : (
                <div className="space-y-2">
                  <ButtonLink to={`/signup?role=${expectedRole}&next=${next}`} size="lg" className="w-full">Create a free account to join</ButtonLink>
                  <ButtonLink to={`/login?next=${next}`} variant="ghost" className="w-full">I already have an account</ButtonLink>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
