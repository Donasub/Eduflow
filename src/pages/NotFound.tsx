import { Link } from 'react-router';
import { ButtonLink, Logo } from '../components/ui';
import { useSession } from '../lib/session';

export default function NotFound() {
  const user = useSession((s) => s.user);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <Link to="/"><Logo /></Link>
      <h1 className="font-display text-4xl font-semibold">This page has gone missing.</h1>
      <p className="max-w-md text-ink-soft">Unlike paper, though, your work on EduFlow doesn't get lost. Let's get you back.</p>
      <ButtonLink to={user ? '/app' : '/'}>Go {user ? 'to your dashboard' : 'home'}</ButtonLink>
    </div>
  );
}
