import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Bell, CloudOff, FolderOpen, Home, Inbox as InboxIcon, LogOut, Plus, RefreshCw, Settings as SettingsIcon, ClipboardCheck } from 'lucide-react';
import { useSession } from '../lib/session';
import { useWorkspaces, useOnline } from '../lib/data';
import { useOutbox } from '../lib/outbox';
import { cn } from '../lib/utils';
import { Avatar, Logo } from './ui';
import { CreateWorkspaceModal } from './CreateWorkspaceModal';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, unread, pendingInvites, refreshCounts, logout } = useSession();
  const { list, load } = useWorkspaces();
  const online = useOnline();
  const outbox = useOutbox();
  const loc = useLocation();
  const nav = useNavigate();
  const [creating, setCreating] = useState(false);
  const isLecturer = user?.role === 'lecturer';
  const inboxCount = unread + pendingInvites;
  const reviewCount = list.filter((w) => w.myRole === 'reviewer').reduce((n, w) => n + w.awaitingReview, 0);
  const fullBleed = loc.pathname.startsWith('/s/');

  useEffect(() => {
    load();
    refreshCounts();
  }, [loc.pathname, load, refreshCounts]);

  useEffect(() => {
    const t = setInterval(() => refreshCounts(), 20000);
    const onFocus = () => refreshCounts();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshCounts]);

  if (!user) return null;

  const mainNav = [
    { to: '/app', label: 'Home', icon: Home, end: true },
    ...(isLecturer ? [{ to: '/review', label: 'To review', icon: ClipboardCheck, count: reviewCount }] : []),
    { to: '/inbox', label: 'Inbox', icon: InboxIcon, count: inboxCount },
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
  ];

  const statusBar =
    !online || outbox.pending > 0 ? (
      <div className={cn('flex items-center justify-center gap-2 px-4 py-1.5 text-[13px] font-medium', online ? 'bg-sky-50 text-sky-900' : 'bg-amber-50 text-amber-900')}>
        {online ? <RefreshCw className="size-3.5 animate-spin" /> : <CloudOff className="size-3.5" />}
        {online
          ? `Syncing ${outbox.pending} change${outbox.pending === 1 ? '' : 's'}…`
          : `You're offline. ${outbox.pending ? `${outbox.pending} change${outbox.pending === 1 ? '' : 's'} saved on this device and will sync automatically.` : 'Your marking is saved on this device and syncs when you reconnect.'}`}
      </div>
    ) : null;

  return (
    <div className={cn('min-h-screen', !fullBleed && 'lg:pl-64')}>
      {/* Desktop sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-paper', !fullBleed && 'lg:flex')}>
        <div className="px-5 pt-5 pb-4">
          <Link to="/app">
            <Logo />
          </Link>
        </div>
        <nav className="space-y-0.5 px-3">
          {mainNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn('flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition', isActive ? 'bg-white text-ink shadow-sm ring-1 ring-line' : 'text-ink-soft hover:bg-paper-deep hover:text-ink')
              }
            >
              <item.icon className="size-[18px]" />
              <span className="flex-1">{item.label}</span>
              {!!item.count && <span className="rounded-full bg-pen px-1.5 py-px text-[11px] font-semibold text-white">{item.count}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-6 flex items-center justify-between px-6">
          <span className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft/70 uppercase">Workspaces</span>
          <button onClick={() => setCreating(true)} className="rounded-md p-1 text-ink-soft hover:bg-paper-deep hover:text-ink" aria-label="New workspace">
            <Plus className="size-4" />
          </button>
        </div>
        <div className="mt-1 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {list.map((w) => (
            <NavLink
              key={w.id}
              to={`/w/${w.id}`}
              className={({ isActive }) =>
                cn('flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13.5px] transition', isActive || loc.pathname.startsWith(`/w/${w.id}`) ? 'bg-paper-deep font-medium text-ink' : 'text-ink-soft hover:bg-paper-deep/70 hover:text-ink')
              }
            >
              <span className={cn('size-2 shrink-0 rounded-full', w.kind === 'class' ? 'bg-brand-500' : 'bg-amber-500')} />
              <span className="flex-1 truncate">{w.name}</span>
              {w.myRole === 'reviewer' && w.awaitingReview > 0 && <span className="text-[11px] font-semibold text-pen">{w.awaitingReview}</span>}
            </NavLink>
          ))}
          {list.length === 0 && <p className="px-3 py-2 text-[13px] text-ink-soft">No workspaces yet.</p>}
        </div>
        <div className="border-t border-line p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <Avatar name={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-medium">{user.name}</p>
              <p className="truncate text-[12px] text-ink-soft capitalize">{user.role}</p>
            </div>
            <button
              onClick={async () => {
                await logout();
                nav('/');
              }}
              className="rounded-lg p-1.5 text-ink-soft hover:bg-paper-deep hover:text-ink"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className={cn('sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/90 px-4 backdrop-blur lg:hidden', fullBleed && 'hidden')}>
        <Link to="/app">
          <Logo />
        </Link>
        <Link to="/inbox" className="relative rounded-lg p-2 text-ink-soft" aria-label="Inbox">
          <Bell className="size-5" />
          {inboxCount > 0 && <span className="absolute top-1 right-1 size-2.5 rounded-full bg-pen ring-2 ring-paper" />}
        </Link>
      </header>

      <div className={cn('sticky z-20 lg:top-0', fullBleed ? 'top-0' : 'top-14')}>{statusBar}</div>

      <main className={cn(fullBleed ? '' : 'mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-16')}>{children}</main>

      {/* Mobile bottom navigation */}
      {!fullBleed && (
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {[
            { to: '/app', label: 'Home', icon: Home, end: true },
            isLecturer ? { to: '/review', label: 'Review', icon: ClipboardCheck, count: reviewCount } : { to: '/workspaces', label: 'Workspaces', icon: FolderOpen, onClick: () => nav('/app#workspaces') },
            { to: '/inbox', label: 'Inbox', icon: InboxIcon, count: inboxCount },
            { to: '/settings', label: 'Settings', icon: SettingsIcon },
          ].map((item) =>
            'onClick' in item ? (
              <button key={item.label} onClick={item.onClick} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-ink-soft">
                <item.icon className="size-5" />
                {item.label}
              </button>
            ) : (
              <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cn('relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', isActive ? 'text-brand-700' : 'text-ink-soft')}>
                <item.icon className="size-5" />
                {item.label}
                {!!item.count && <span className="absolute top-1 left-1/2 ml-2 rounded-full bg-pen px-1.5 text-[10px] font-semibold text-white">{item.count}</span>}
              </NavLink>
            ),
          )}
        </nav>
      )}

      <CreateWorkspaceModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
