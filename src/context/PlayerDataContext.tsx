'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useApp } from '@/context/AppContext';
import type { PersonalPlayerSummary } from '@/lib/playerProfileStats';

const CACHE_KEY = 'mcpadel_player_me_cache_v1';

export interface PlayerProfileState {
  id: string;
  name: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  gender: string;
  dateOfBirth: string;
  phone: string;
  bio: string;
  isPublic: boolean;
  createdAt?: string;
}

interface PlayerDataContextValue {
  user: PlayerProfileState | null;
  summary: PersonalPlayerSummary | null;
  loading: boolean;
  refreshing: boolean;
  unreadCount: number;
  refresh: (force?: boolean) => Promise<void>;
  setUserLocal: (next: PlayerProfileState) => void;
  removeSessionLocal: (tournamentId: string, participantId: string) => void;
  setUnreadCount: (n: number) => void;
}

const PlayerDataContext = createContext<PlayerDataContextValue | null>(null);

function readCache(userId?: string): {
  user: PlayerProfileState;
  summary: PersonalPlayerSummary;
  ts: number;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.user || !parsed?.summary) return null;
    if (userId && parsed.user.id !== userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(user: PlayerProfileState, summary: PersonalPlayerSummary) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ user, summary, ts: Date.now() }));
  } catch {
    // ignore storage quota errors
  }
}

export function PlayerDataProvider({ children }: { children: React.ReactNode }) {
  const { currentAccount, isPlayer, hydrated } = useApp();
  const [user, setUser] = useState<PlayerProfileState | null>(null);
  const [summary, setSummary] = useState<PersonalPlayerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const loadedUserIdRef = useRef<string | null>(null);

  const refresh = useCallback(async (force = false) => {
    if (!isPlayer || !currentAccount?.id) return;
    if (force) setRefreshing(true);
    try {
      const [meRes, notifRes] = await Promise.all([
        fetch('/api/player/me', { cache: 'no-store' }),
        fetch('/api/notifications', { cache: 'no-store' }),
      ]);
      if (meRes.ok) {
        const data = await meRes.json();
        if (data?.user && data?.summary) {
          setUser(data.user);
          setSummary(data.summary);
          writeCache(data.user, data.summary);
        }
      }
      if (notifRes.ok) {
        const nd = await notifRes.json();
        setUnreadCount(Number(nd?.unreadCount || 0));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isPlayer, currentAccount?.id]);

  useEffect(() => {
    if (!hydrated) return;
    if (!isPlayer || !currentAccount?.id) {
      setUser(null);
      setSummary(null);
      setLoading(false);
      loadedUserIdRef.current = null;
      return;
    }

    if (loadedUserIdRef.current === currentAccount.id) return;
    loadedUserIdRef.current = currentAccount.id;

    // 1. Instant hydrate from sessionStorage cache so switching tabs is 0ms
    const cached = readCache(currentAccount.id);
    if (cached) {
      setUser(cached.user);
      setSummary(cached.summary);
      setLoading(false);
      // Silent background refresh only if cache is older than 60s
      if (Date.now() - cached.ts > 60_000) {
        refresh(false);
      } else {
        // Still keep unread badge fresh in background
        fetch('/api/notifications', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((nd) => {
            if (nd) setUnreadCount(Number(nd.unreadCount || 0));
          })
          .catch(() => {});
      }
    } else {
      setLoading(true);
      refresh(false);
    }
  }, [hydrated, isPlayer, currentAccount?.id, refresh]);

  const setUserLocal = useCallback((next: PlayerProfileState) => {
    setUser(next);
    setSummary((prevSummary) => {
      if (prevSummary) writeCache(next, prevSummary);
      return prevSummary;
    });
  }, []);

  const removeSessionLocal = useCallback(
    (tournamentId: string, participantId: string) => {
      setSummary((prev) => {
        if (!prev) return prev;
        const sessions = prev.sessions.filter(
          (s) => !(s.tournamentId === tournamentId && s.participantId === participantId)
        );
        const nextSummary = {
          ...prev,
          sessions,
          totals: {
            ...prev.totals,
            sessions: sessions.length,
          },
        };
        if (user) writeCache(user, nextSummary);
        return nextSummary;
      });
      // Recompute authoritative stats in background
      refresh(false);
    },
    [user, refresh]
  );

  return (
    <PlayerDataContext.Provider
      value={{
        user,
        summary,
        loading,
        refreshing,
        unreadCount,
        refresh,
        setUserLocal,
        removeSessionLocal,
        setUnreadCount,
      }}
    >
      {children}
    </PlayerDataContext.Provider>
  );
}

export function usePlayerData() {
  const ctx = useContext(PlayerDataContext);
  if (!ctx) throw new Error('usePlayerData must be used inside PlayerDataProvider');
  return ctx;
}

export function useOptionalPlayerData() {
  return useContext(PlayerDataContext);
}
