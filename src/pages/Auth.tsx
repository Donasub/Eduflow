import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { GraduationCap, Presentation, Trees } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useSession } from '../lib/session';
import { Button, ErrorNote, Logo } from '../components/ui';
import { cn } from '../lib/utils';
import type { AccountRole, User } from '../../shared/types';

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

function AuthLayout({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link to="/"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-ink-soft">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-brand-900 lg:block">
        <div className="absolute -top-32 -right-32 size-[30rem] rounded-full bg-brand-700/50 blur-3xl" />
        <div className="relative flex h-full flex-col justify-end p-14 text-white">
          <Trees className="size-8 text-brand-300" />
          <p className="mt-6 max-w-md font-display text-[34px] leading-tight font-semibold">“Every chapter marked on screen is a chapter nobody prints twice.”</p>
          <p className="mt-6 max-w-md text-white/65">EduFlow replaces the print, correct and reprint loop with on-screen marking, voice notes and a revision checklist that works on any phone.</p>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { user, setUser } = useSession();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to={next ?? '/app'} replace />;

  return (
    <AuthLayout title="Welcome back" subtitle={<>New to EduFlow? <Link className="font-medium text-brand-700 hover:underline" to={`/signup${params.toString() ? `?${params}` : ''}`}>Create a free account</Link></>}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            const r = await api.post<{ user: User }>('/auth/login', { email, password });
            setUser(r.user);
            nav(next ?? '/app', { replace: true });
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Sign in</Button>
      </form>
    </AuthLayout>
  );
}

export function Signup() {
  const { user, setUser } = useSession();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const next = safeNext(params.get('next'));
  const [role, setRole] = useState<AccountRole>(params.get('role') === 'lecturer' ? 'lecturer' : 'student');
  const [form, setForm] = useState({ name: '', email: params.get('email') ?? '', password: '', institution: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  if (user) return <Navigate to={next ?? '/app'} replace />;

  return (
    <AuthLayout
      title="Create your free account"
      subtitle={<>Already have one? <Link className="font-medium text-brand-700 hover:underline" to={`/login${params.toString() ? `?${params}` : ''}`}>Sign in</Link></>}
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            const r = await api.post<{ user: User; pendingInvitations: number }>('/auth/register', { ...form, role });
            setUser(r.user);
            nav(next ?? (r.pendingInvitations > 0 ? '/inbox' : '/app?welcome=1'), { replace: true });
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <div>
          <span className="label">I am a…</span>
          <div className="grid grid-cols-2 gap-2">
            {([
              ['student', 'Student', 'I submit work', GraduationCap],
              ['lecturer', 'Lecturer', 'I review work', Presentation],
            ] as const).map(([value, label, hint, Icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => setRole(value)}
                aria-pressed={role === value}
                className={cn('flex items-center gap-3 rounded-xl border p-3 text-left transition', role === value ? 'border-brand-600 bg-brand-50 ring-4 ring-brand-500/10' : 'border-line bg-white hover:bg-paper')}
              >
                <Icon className={cn('size-5', role === value ? 'text-brand-700' : 'text-ink-soft')} />
                <span>
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-[12px] text-ink-soft">{hint}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" autoComplete="name" required minLength={2} className="field" placeholder={role === 'lecturer' ? 'e.g. Dr. Amina Okon' : 'e.g. Chinedu Eze'} value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required className="field" value={form.email} onChange={set('email')} />
          <p className="mt-1 text-[12.5px] text-ink-soft">Use the address your {role === 'lecturer' ? 'students' : 'lecturer'} will invite, so invitations find you.</p>
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="new-password" required minLength={8} className="field" placeholder="At least 8 characters" value={form.password} onChange={set('password')} />
        </div>
        <div>
          <label className="label" htmlFor="institution">Institution <span className="font-normal text-ink-soft/70">(optional)</span></label>
          <input id="institution" className="field" placeholder="e.g. University of Ibadan" value={form.institution} onChange={set('institution')} />
        </div>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Create account</Button>
      </form>
    </AuthLayout>
  );
}
