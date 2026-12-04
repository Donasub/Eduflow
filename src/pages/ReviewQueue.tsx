import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useFetch } from '../lib/data';
import { EmptyState, PageHeader, PageLoader, Tabs } from '../components/ui';
import { SubmissionRow } from '../components/SubmissionRow';
import type { Submission } from '../../shared/types';

export default function ReviewQueue() {
  const { data, loading } = useFetch<{ submissions: Submission[] }>('/review-queue');
  const [filter, setFilter] = useState<string>('all');
  const subs = data?.submissions ?? [];
  const workspaces = [...new Map(subs.map((s) => [s.workspaceId, s.workspaceName])).entries()];
  const shown = filter === 'all' ? subs : subs.filter((s) => s.workspaceId === filter);
  const resubmissions = subs.filter((s) => s.version > 1).length;

  return (
    <div>
      <PageHeader
        eyebrow="Review queue"
        title="To review"
        subtitle={
          subs.length
            ? `${subs.length} submission${subs.length === 1 ? '' : 's'} waiting${resubmissions ? `, including ${resubmissions} resubmission${resubmissions === 1 ? '' : 's'} with a revision checklist` : ''}. Oldest first.`
            : undefined
        }
      />
      {workspaces.length > 1 && (
        <div className="mb-4">
          <Tabs value={filter} onChange={setFilter} items={[{ value: 'all', label: `All (${subs.length})` }, ...workspaces.map(([id, name]) => ({ value: id, label: name }))]} />
        </div>
      )}
      <div className="card overflow-hidden">
        {loading && !data ? (
          <PageLoader />
        ) : shown.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title="Nothing waiting for you">When a student submits, it lands here and you get a notification.</EmptyState>
        ) : (
          <div className="divide-y divide-line">
            {shown.map((s) => (
              <SubmissionRow key={s.id} s={s} perspective="reviewer" showWorkspace />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
