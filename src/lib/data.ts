import { create } from 'zustand';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import type { WorkspaceSummary } from '../../shared/types';

/** Shared list of the user's workspaces (sidebar + dashboard). */
export const useWorkspaces = create<{ list: WorkspaceSummary[]; loaded: boolean; load: () => Promise<void> }>((set) => ({
  list: [],
  loaded: false,
  async load() {
    try {
      const r = await api.get<{ workspaces: WorkspaceSummary[] }>('/workspaces');
      set({ list: r.workspaces, loaded: true });
    } catch {
      set({ loaded: true });
    }
  },
}));

/** Minimal data-fetching hook: { data, error, loading, reload }. */
export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    if (!url) return;
    const n = ++seq.current;
    setLoading(true);
    try {
      const d = await api.get<T>(url);
      if (n === seq.current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      if (n === seq.current) setError(errorMessage(e));
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    setData(null);
    reload();
  }, [reload]);
  return { data, error, loading, reload, setData };
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
