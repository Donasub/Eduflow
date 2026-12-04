import { create } from 'zustand';
import { api } from './api';
import type { User } from '../../shared/types';

interface SessionState {
  user: User | null;
  loaded: boolean;
  demoMode: boolean;
  unread: number;
  pendingInvites: number;
  load: () => Promise<void>;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
  refreshCounts: () => Promise<void>;
}

export const useSession = create<SessionState>((set, get) => ({
  user: null,
  loaded: false,
  demoMode: false,
  unread: 0,
  pendingInvites: 0,
  async load() {
    try {
      const [{ user }, config] = await Promise.all([
        api.get<{ user: User | null }>('/auth/me'),
        api.get<{ demoMode: boolean }>('/config').catch(() => ({ demoMode: false })),
      ]);
      set({ user, demoMode: config.demoMode, loaded: true });
      if (user) get().refreshCounts();
    } catch {
      set({ loaded: true });
    }
  },
  setUser(user) {
    set({ user });
    if (user) get().refreshCounts();
  },
  async logout() {
    await api.post('/auth/logout').catch(() => {});
    set({ user: null, unread: 0, pendingInvites: 0 });
  },
  async refreshCounts() {
    if (!get().user) return;
    try {
      const r = await api.get<{ unread: number; pendingInvites: number }>('/notifications');
      set({ unread: r.unread, pendingInvites: r.pendingInvites });
    } catch {
      /* offline: keep last known counts */
    }
  },
}));
