import { useNavigate } from 'react-router';
import { Bell, CheckCheck, FileUp, Mail, MessageSquare, RotateCcw, UserPlus, Eye, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import { useFetch } from '../lib/data';
import { useSession } from '../lib/session';
import { ago } from '../lib/format';
import { cn } from '../lib/utils';
import { Button, EmptyState, PageHeader, PageLoader } from '../components/ui';
import { InvitationList } from '../components/Widgets';
import type { Notification } from '../../shared/types';

const ICONS: Record<string, typeof Bell> = {
  submission: FileUp,
  feedback: CheckCircle2,
  reply: MessageSquare,
  invitation: Mail,
  member_joined: UserPlus,
  review_started: Eye,
  invite_declined: RotateCcw,
};

export default function Inbox() {
  const { data, loading, reload } = useFetch<{ notifications: Notification[]; unread: number }>('/notifications');
  const refreshCounts = useSession((s) => s.refreshCounts);
  const nav = useNavigate();
  const items = data?.notifications ?? [];

  const open = async (n: Notification) => {
    if (!n.read) {
      await api.post(`/notifications/${n.id}/read`).catch(() => {});
      refreshCounts();
    }
    if (n.link) nav(n.link);
  };

  return (
    <div>
      <PageHeader
        title="Inbox"
        subtitle="Invitations, submissions, feedback and replies."
        actions={
          data && data.unread > 0 ? (
            <Button
              variant="secondary"
              onClick={async () => {
                await api.post('/notifications/read-all');
                await reload();
                refreshCounts();
              }}
            >
              <CheckCheck className="size-4" /> Mark all as read
            </Button>
          ) : undefined
        }
      />
      <div className="mb-6">
        <InvitationList onChange={reload} />
      </div>
      <div className="card overflow-hidden">
        {loading && !data ? (
          <PageLoader />
        ) : items.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications yet">You'll be notified about invitations, new submissions, returned feedback and replies.</EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => {
              const Icon = ICONS[n.type] ?? Bell;
              return (
                <li key={n.id}>
                  <button onClick={() => open(n)} className={cn('flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-paper', !n.read && 'bg-brand-50/40')}>
                    <span className={cn('mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl', n.read ? 'bg-paper-deep text-ink-soft' : 'bg-brand-700 text-white')}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block', !n.read && 'font-semibold')}>{n.title}</span>
                      {n.body && <span className="mt-0.5 block truncate text-[13.5px] text-ink-soft">{n.body}</span>}
                    </span>
                    <span className="shrink-0 text-[12.5px] text-ink-soft">{ago(n.createdAt)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
