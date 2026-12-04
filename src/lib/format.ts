import { differenceInCalendarDays, format, formatDistanceToNowStrict, parseISO } from 'date-fns';
import type { SubmissionStatus } from '../../shared/types';

export const STATUS_LABEL: Record<SubmissionStatus, string> = {
  submitted: 'Awaiting review',
  in_review: 'In review',
  changes_requested: 'Changes requested',
  approved: 'Approved',
};

export function ago(iso: string) {
  return `${formatDistanceToNowStrict(parseISO(iso))} ago`;
}

export function shortDate(isoOrDate: string | null | undefined) {
  if (!isoOrDate) return 'No date';
  return format(parseISO(isoOrDate), 'd MMM yyyy');
}

export function dueLabel(dueDate: string | null): { text: string; tone: 'muted' | 'ok' | 'soon' | 'late' } {
  if (!dueDate) return { text: 'No deadline', tone: 'muted' };
  const days = differenceInCalendarDays(parseISO(dueDate), new Date());
  if (days < 0) return { text: `${-days} day${days === -1 ? '' : 's'} overdue`, tone: 'late' };
  if (days === 0) return { text: 'Due today', tone: 'soon' };
  if (days === 1) return { text: 'Due tomorrow', tone: 'soon' };
  if (days <= 7) return { text: `Due in ${days} days`, tone: 'soon' };
  return { text: `Due ${format(parseISO(dueDate), 'd MMM')}`, tone: 'ok' };
}

export function waitingLabel(iso: string) {
  const hours = (Date.now() - Date.parse(iso)) / 3_600_000;
  if (hours < 1) return 'Just now';
  if (hours < 24) return `Waiting ${Math.floor(hours)}h`;
  const d = Math.floor(hours / 24);
  return `Waiting ${d} day${d === 1 ? '' : 's'}`;
}

export function money(amount: number, currency: string) {
  return `${currency}${Math.round(amount).toLocaleString()}`;
}

export function compact(n: number) {
  return n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : n.toLocaleString();
}

export function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name: string) {
  return name
    .replace(/^(Dr|Prof|Mr|Mrs|Ms|Engr)\.?\s+/i, '')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function turnaround(hours: number | null) {
  if (hours === null) return 'n/a';
  if (hours < 24) return `${Math.round(hours)}h`;
  return `${(hours / 24).toFixed(1)} days`;
}

/** UUID v4. crypto.randomUUID only exists on HTTPS/localhost, so fall back for LAN testing. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
