'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppSettings, Tournament, UserProfile } from '@/types/tournament';
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  generateShortCode,
  loadAuth,
  loadPendingDeletes,
  loadProfile,
  loadSettings,
  loadTournaments,
  saveAuth,
  savePendingDeletes,
  saveProfile,
  saveSettings,
  saveTournaments,
  triggerHaptic,
} from '@/lib/storage';
import { uid } from '@/lib/matchmaker';

interface AppContextValue {
  tournaments: Tournament[];
  settings: AppSettings;
  profile: UserProfile;
  hydrated: boolean;
  dbConnected: boolean;
  isAuthenticated: boolean;
  login: (username: string, password: string) => boolean;
  logout: () => void;
  addTournament: (t: Tournament) => void;
  updateTournament: (id: string, updater: (prev: Tournament) => Tournament) => void;
  replaceTournamentLocal: (t: Tournament) => void;
  deleteTournament: (id: string) => void;
  deleteTournaments: (ids: string[]) => void;
  finishTournaments: (ids: string[]) => void;
  duplicateTournament: (id: string, customName?: string) => Tournament | null;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  importTournamentsJson: (json: string) => boolean;
  haptic: (pattern?: number | number[]) => void;
  openSettings: boolean;
  setOpenSettings: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const dbConnectedRef = useRef(false);
  const [openSettings, setOpenSettings] = useState(false);

  useEffect(() => {
    const localList = loadTournaments();
    setTournaments(localList);
    const loadedSettings = loadSettings();
    setSettings(loadedSettings);
    setProfile(loadProfile());
    setIsAuthenticated(loadAuth());
    setHydrated(true);

    // Sync from Neon Postgres if configured on the server
    fetch('/api/tournaments', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.configured) {
          dbConnectedRef.current = true;
          setDbConnected(true);
          if (Array.isArray(data.tournaments)) {
            const deleted = new Set<string>([
              ...(Array.isArray(data.deletedIds) ? (data.deletedIds as string[]) : []),
              ...loadPendingDeletes(),
            ]);
            setTournaments((prev) => {
              const serverIds = new Set(data.tournaments.map((t: Tournament) => t.id));
              // Drop anything deleted elsewhere (tombstones) so stale devices converge
              const localOnly = prev.filter((t) => !serverIds.has(t.id) && !deleted.has(t.id));
              for (const lt of localOnly) {
                fetch('/api/tournaments', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ tournament: lt }),
                }).catch(() => {});
              }
              const merged = [
                ...localOnly,
                ...data.tournaments.filter((t: Tournament) => !deleted.has(t.id)),
              ];
              saveTournaments(merged);
              return merged;
            });
          }
        }
        // Retry deletes that previously failed (offline / interrupted)
        loadPendingDeletes().forEach((id) => syncDelete(id));
      })
      .catch(() => {
        // Fallback silently to localStorage
      });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.lang = settings.language;
  }, [settings.theme, settings.language, hydrated]);

  const login = (username: string, password: string): boolean => {
    if (username.trim().toLowerCase() === 'zhorif' && password === 'zhorif') {
      setIsAuthenticated(true);
      saveAuth(true);
      return true;
    }
    return false;
  };

  const logout = () => {
    setIsAuthenticated(false);
    saveAuth(false);
  };

  const persistTournaments = (next: Tournament[]) => {
    setTournaments(next);
    saveTournaments(next);
  };

  const syncUpsert = (t: Tournament) => {
    fetch('/api/tournaments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tournament: t }),
    }).catch(() => {});
  };

  const syncUpdate = (t: Tournament) => {
    fetch(`/api/tournaments/${t.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tournament: t }),
    }).catch(() => {});
  };

  const syncDelete = (id: string) => {
    // Track as pending until the server confirms, so failed deletes are retried
    savePendingDeletes([...loadPendingDeletes(), id]);
    fetch(`/api/tournaments/${id}`, { method: 'DELETE', keepalive: true })
      .then((res) => {
        if (res.ok) savePendingDeletes(loadPendingDeletes().filter((x) => x !== id));
      })
      .catch(() => {});
  };

  const addTournament = (t: Tournament) => {
    setTournaments((prev) => {
      const next = [t, ...prev.filter((item) => item.id !== t.id)];
      saveTournaments(next);
      return next;
    });
    syncUpsert(t);
  };

  const updateTournament = (id: string, updater: (prev: Tournament) => Tournament) => {
    let updatedItem: Tournament | null = null;
    setTournaments((prev) => {
      const next = prev.map((t) => {
        if (t.id === id) {
          updatedItem = { ...updater(t), updatedAt: new Date().toISOString() };
          return updatedItem;
        }
        return t;
      });
      saveTournaments(next);
      return next;
    });
    setTimeout(() => {
      if (updatedItem) syncUpdate(updatedItem);
    }, 0);
  };

  const replaceTournamentLocal = (incoming: Tournament) => {
    setTournaments((prev) => {
      const exists = prev.some((t) => t.id === incoming.id);
      const next = exists
        ? prev.map((t) => (t.id === incoming.id ? incoming : t))
        : [incoming, ...prev];
      saveTournaments(next);
      return next;
    });
  };

  const deleteTournament = (id: string) => {
    setTournaments((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveTournaments(next);
      return next;
    });
    syncDelete(id);
  };

  const deleteTournaments = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setTournaments((prev) => {
      const next = prev.filter((t) => !idSet.has(t.id));
      saveTournaments(next);
      return next;
    });
    ids.forEach((id) => syncDelete(id));
  };

  const finishTournaments = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    const updatedMap = new Map<string, Tournament>();
    setTournaments((prev) => {
      const next = prev.map((t) => {
        if (!idSet.has(t.id)) return t;
        const updated: Tournament = {
          ...t,
          status: 'finished',
          leaderboardRevealed: true,
          updatedAt: now,
          logs: [
            { id: uid('log'), timestamp: now, message: 'Tournament finished.' },
            ...t.logs,
          ],
        };
        updatedMap.set(updated.id, updated);
        return updated;
      });
      saveTournaments(next);
      return next;
    });
    setTimeout(() => {
      updatedMap.forEach((item) => syncUpdate(item));
    }, 0);
  };

  const duplicateTournament = (id: string, customName?: string): Tournament | null => {
    const src = tournaments.find((t) => t.id === id);
    if (!src) return null;
    const now = new Date().toISOString();
    const resolvedName =
      customName?.trim() ||
      `${src.name} (${settings.language === 'id' ? 'Salinan' : 'Copy'})`;
    const copy: Tournament = {
      ...src,
      id: generateShortCode(6),
      adminKey: generateShortCode(6),
      name: resolvedName,
      status: 'active',
      date: now,
      createdAt: now,
      updatedAt: now,
      photos: undefined,
      rounds: src.rounds.map((r) => ({
        ...r,
        id: uid('rnd'),
        matches: r.matches.map((m) => ({
          ...m,
          id: uid('m'),
          scoreA: 0,
          scoreB: 0,
          sets: undefined,
          normalGameState: undefined,
          finished: false,
        })),
      })),
      logs: [
        {
          id: uid('log'),
          timestamp: now,
          message: `Duplicated from "${src.name}" in MC Padel v2.0.0.`,
        },
      ],
    };
    setTournaments((prev) => {
      const next = [copy, ...prev];
      saveTournaments(next);
      return next;
    });
    syncUpsert(copy);
    return copy;
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const updateProfile = (patch: Partial<UserProfile>) => {
    const next: UserProfile = { ...profile, ...patch, tier: 'PRO' };
    setProfile(next);
    saveProfile(next);
  };

  const importTournamentsJson = (json: string): boolean => {
    try {
      const parsed = JSON.parse(json);
      if (!Array.isArray(parsed)) return false;
      persistTournaments(parsed);
      return true;
    } catch {
      return false;
    }
  };

  const haptic = (pattern?: number | number[]) => {
    triggerHaptic(settings.haptics, pattern);
  };

  return (
    <AppContext.Provider
      value={{
        tournaments,
        settings,
        profile,
        hydrated,
        dbConnected,
        isAuthenticated,
        login,
        logout,
        addTournament,
        updateTournament,
        replaceTournamentLocal,
        deleteTournament,
        deleteTournaments,
        finishTournaments,
        duplicateTournament,
        updateSettings,
        updateProfile,
        importTournamentsJson,
        haptic,
        openSettings,
        setOpenSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
