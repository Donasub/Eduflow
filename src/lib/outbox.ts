// Offline-tolerant write queue. Marking (pen strokes, comments) is saved here first and sent when the
// network allows, so a lecturer on a weak connection never loses work. Requests are idempotent:
// ids are generated on the device, so replaying a request twice is harmless.
import { create } from 'zustand';
import { ApiError, api } from './api';

interface Job {
  key: string;
  method: 'PUT' | 'DELETE' | 'PATCH';
  url: string;
  body?: unknown;
}

const STORAGE_KEY = 'eduflow-outbox-v1';

function loadJobs(): Job[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

interface OutboxState {
  pending: number;
  syncing: boolean;
  lastError: string | null;
}
export const useOutbox = create<OutboxState>(() => ({ pending: loadJobs().length, syncing: false, lastError: null }));

let jobs: Job[] = loadJobs();
let flushing = false;

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
  useOutbox.setState({ pending: jobs.length });
}

export function enqueue(job: Job) {
  // A delete of something still waiting to be created cancels both.
  if (job.method === 'DELETE') {
    const createKey = job.key.replace(/^del:/, 'put:');
    const idx = jobs.findIndex((j) => j.key === createKey);
    // Only cancel if that create is not already on the wire.
    if (idx >= 0 && !(flushing && idx === 0)) {
      jobs.splice(idx, 1);
      persist();
      return;
    }
  }
  jobs = jobs.filter((j) => j.key !== job.key);
  jobs.push(job);
  persist();
  void flush();
}

export async function flush() {
  if (flushing || jobs.length === 0) return;
  flushing = true;
  useOutbox.setState({ syncing: true });
  try {
    while (jobs.length) {
      const job = jobs[0];
      try {
        if (job.method === 'PUT') await api.put(job.url, job.body);
        else if (job.method === 'PATCH') await api.patch(job.url, job.body);
        else await api.del(job.url);
        useOutbox.setState({ lastError: null });
      } catch (e) {
        if (e instanceof ApiError && (e.status === 0 || e.status >= 500 || e.status === 429)) {
          useOutbox.setState({ lastError: e.message });
          break; // network trouble: keep the job and retry later
        }
        // A permanent rejection (e.g. 403): drop it so the queue keeps moving.
        useOutbox.setState({ lastError: e instanceof Error ? e.message : 'A change could not be saved.' });
      }
      jobs = jobs.filter((j) => j !== job);
      persist();
    }
  } finally {
    flushing = false;
    useOutbox.setState({ syncing: false });
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flush());
  setInterval(() => void flush(), 15000);
  void flush();
}
