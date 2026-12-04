import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { useSession } from './lib/session';
import { PageLoader, Toaster } from './components/ui';
import { AppShell } from './components/AppShell';
import Landing from './pages/Landing';
import NotFound from './pages/NotFound';

// The landing page stays light; the app (and the PDF engine) load only when needed.
const Login = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Login })));
const Signup = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Signup })));
const Join = lazy(() => import('./pages/Join'));
const Home = lazy(() => import('./pages/Home'));
const ReviewQueue = lazy(() => import('./pages/ReviewQueue'));
const WorkspacePage = lazy(() => import('./pages/Workspace'));
const SubmissionPage = lazy(() => import('./pages/Submission'));
const Inbox = lazy(() => import('./pages/Inbox'));
const Settings = lazy(() => import('./pages/Settings'));

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loaded } = useSession();
  const loc = useLocation();
  if (!loaded) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return (
    <AppShell>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </AppShell>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const load = useSession((s) => s.load);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/join/:code" element={<Join />} />
        <Route path="/app" element={<RequireAuth><Home /></RequireAuth>} />
        <Route path="/review" element={<RequireAuth><ReviewQueue /></RequireAuth>} />
        <Route path="/w/:id/:tab?" element={<RequireAuth><WorkspacePage /></RequireAuth>} />
        <Route path="/s/:id" element={<RequireAuth><SubmissionPage /></RequireAuth>} />
        <Route path="/inbox" element={<RequireAuth><Inbox /></RequireAuth>} />
        <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      <Toaster />
    </BrowserRouter>
  );
}
