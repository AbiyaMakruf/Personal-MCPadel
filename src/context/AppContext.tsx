'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AccountInfo,
  authenticateAccount,
  getAccountByUsername,
} from '@/lib/accounts';
import { AppSettings, Tournament, UserProfile } from '@/types/tournament';
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  generateShortCode,
  loadAuthAccount,
  loadPendingDeletes,
  loadProfile,
  loadSettings,
  loadTournaments,
  saveAuthAccount,
  savePendingDeletes,
  saveProfile,
  saveSettings,
  saveTournaments,
  triggerHaptic,
} from '@/lib/storage';
import { uid } from '@/lib/matchmaker';

const ACCOUNT_HEADER = 'x-mcpadel-account';

interface LoginResult {
  ok: boolean;
  error?: string;
  account?: AccountInfo;
}

interface AppContextValue {
  tournaments: Tournament[];
  settings: AppSettings;
  profile: UserProfile;
  hydrated: boolean;
  dbConnected: boolean;
  currentAccount: AccountInfo | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isDemo: boolean;
  isPlayer: boolean;
  canUploadDocs: boolean;
  canViewStorage: boolean;
  canViewWebsiteStats: boolean;
  login: (username: string, password: string) => Promise<LoginResult>;
  setSessionAccount: (account: AccountInfo) => void;
  logout: () => void;
  addTournament: (t: Tournament) => void;
  updateTournament: (id: string, updater: (prev: Tournament) => Tournament) => void;
  replaceTournamentLocal: (t: Tournament) => void;
  refreshTournaments: (overrideAccount?: AccountInfo | null) => Promise<void>;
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
  const [currentAccount, setCurrentAccount] = useState<AccountInfo | null>(null);
  const currentAccountRef = useRef<AccountInfo | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const dbConnectedRef = useRef(false);
  const tournamentsRef = useRef<Tournament[]>([]);
  const [openSettings, setOpenSettings] = useState(false);

  const getAccountHeaders = (acc: AccountInfo | null): Record<string, string> =>
    acc ? { [ACCOUNT_HEADER]: acc.username } : {};

  const syncDelete = useCallback((id: string, acc?: AccountInfo | null) => {
    const activeAcc = acc !== undefined ? acc : currentAccountRef.current;
    const ownerKey = activeAcc?.username;
    savePendingDeletes([...loadPendingDeletes(ownerKey), id], ownerKey);
    fetch(`/api/tournaments/${id}`, {
      method: 'DELETE',
      headers: getAccountHeaders(activeAcc),
      keepalive: true,
    })
      .then((res) => {
        if (res.ok) {
          savePendingDeletes(
            loadPendingDeletes(ownerKey).filter((x) => x !== id),
            ownerKey
          );
        }
      })
      .catch(() => {});
  }, []);

  const refreshTournaments = useCallback(
    async (overrideAccount?: AccountInfo | null) => {
      const activeAcc =
        overrideAccount !== undefined ? overrideAccount : currentAccountRef.current;
      const ownerKey = activeAcc?.username;
      try {
        const res = await fetch('/api/tournaments', {
          cache: 'no-store',
          headers: getAccountHeaders(activeAcc),
        });
        const data = res.ok ? await res.json() : null;
        if (data && data.configured) {
          dbConnectedRef.current = true;
          setDbConnected(true);
          if (Array.isArray(data.tournaments)) {
            const deleted = new Set<string>([
              ...(Array.isArray(data.deletedIds) ? (data.deletedIds as string[]) : []),
              ...loadPendingDeletes(ownerKey),
            ]);
            const serverIds = new Set(data.tournaments.map((t: Tournament) => t.id));
            const localOnly = tournamentsRef.current.filter(
              (t) => !serverIds.has(t.id) && !deleted.has(t.id)
            );
            for (const lt of localOnly) {
              fetch('/api/tournaments', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...getAccountHeaders(activeAcc),
                },
                body: JSON.stringify({ tournament: lt }),
              }).catch(() => {});
            }
            const merged = [
              ...localOnly,
              ...data.tournaments.filter((t: Tournament) => !deleted.has(t.id)),
            ];
            tournamentsRef.current = merged;
            saveTournaments(merged, ownerKey);
            setTournaments(merged);
          }
        }
        loadPendingDeletes(ownerKey).forEach((id) => syncDelete(id, activeAcc));
      } catch {
        // Fallback silently to localStorage
      }
    },
    [syncDelete]
  );

  useEffect(() => {
    const savedUsername = loadAuthAccount();
    const localAccount = getAccountByUsername(savedUsername);
    const loadedSettings = loadSettings();
    setSettings(loadedSettings);

    if (localAccount) {
      currentAccountRef.current = localAccount;
      setCurrentAccount(localAccount);
      const localList = loadTournaments(localAccount.username);
      tournamentsRef.current = localList;
      setTournaments(localList);
      setProfile(loadProfile(localAccount));
      setHydrated(true);
      refreshTournaments(localAccount);
    } else {
      fetch('/api/auth', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const serverAccount = (data?.account || null) as AccountInfo | null;
          if (serverAccount) {
            currentAccountRef.current = serverAccount;
            setCurrentAccount(serverAccount);
            setProfile(loadProfile(serverAccount));
            if (serverAccount.role !== 'player') {
              saveAuthAccount(serverAccount.username);
              const localList = loadTournaments(serverAccount.username);
              tournamentsRef.current = localList;
              setTournaments(localList);
              refreshTournaments(serverAccount);
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          setHydrated(true);
        });
    }
  }, [refreshTournaments]);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.lang = settings.language;
  }, [settings.theme, settings.language, hydrated]);

  const setSessionAccount = (account: AccountInfo) => {
    currentAccountRef.current = account;
    setCurrentAccount(account);
    setProfile(loadProfile(account));
    if (account.role === 'player') {
      saveAuthAccount(null);
      tournamentsRef.current = [];
      setTournaments([]);
    } else {
      saveAuthAccount(account.username);
      const localList = loadTournaments(account.username);
      tournamentsRef.current = localList;
      setTournaments(localList);
      refreshTournaments(account);
    }
  };

  const login = async (username: string, password: string): Promise<LoginResult> => {
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.account) {
        const account = data.account as AccountInfo;
        setSessionAccount(account);
        return { ok: true, account };
      }
      return {
        ok: false,
        error: data?.error || 'Invalid username/email or password.',
      };
    } catch {
      // Offline fallback for built-in host/admin/demo accounts
      const fallback = authenticateAccount(username, password);
      if (fallback) {
        setSessionAccount(fallback);
        return { ok: true, account: fallback };
      }
      return { ok: false, error: 'Network error. Please try again.' };
    }
  };

  const logout = () => {
    currentAccountRef.current = null;
    setCurrentAccount(null);
    saveAuthAccount(null);
    tournamentsRef.current = [];
    setTournaments([]);
    setProfile(DEFAULT_PROFILE);
    fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
  };

  const persistTournaments = (next: Tournament[]) => {
    tournamentsRef.current = next;
    setTournaments(next);
    saveTournaments(next, currentAccountRef.current?.username);
  };

  const syncUpsert = (t: Tournament) => {
    fetch('/api/tournaments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAccountHeaders(currentAccountRef.current),
      },
      body: JSON.stringify({ tournament: t }),
    }).catch(() => {});
  };

  const syncUpdate = (
    t: Tournament,
    expectedUpdatedAt?: string,
    retryUpdater?: (serverLatest: Tournament) => Tournament,
    allowRetry = true
  ) => {
    fetch(`/api/tournaments/${t.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAccountHeaders(currentAccountRef.current),
      },
      body: JSON.stringify({ tournament: t, expectedUpdatedAt }),
      keepalive: true,
      cache: 'no-store',
    })
      .then(async (res) => {
        if (res.status === 409) {
          const data = await res.json().catch(() => null);
          const serverTournament = data?.tournament as Tournament | undefined;
          if (serverTournament) {
            if (retryUpdater && allowRetry) {
              const merged: Tournament = {
                ...retryUpdater(serverTournament),
                updatedAt: new Date().toISOString(),
              };
              replaceTournamentLocal(merged);
              syncUpdate(merged, serverTournament.updatedAt, undefined, false);
            } else {
              replaceTournamentLocal(serverTournament);
            }
          }
        }
      })
      .catch(() => {});
  };

  const addTournament = (t: Tournament) => {
    const activeAcc = currentAccountRef.current;
    const stampedOwner =
      t.ownerId || (activeAcc?.role === 'admin' ? 'zhorif' : activeAcc?.username || 'zhorif');
    const stamped: Tournament = { ...t, ownerId: stampedOwner };
    const next = [stamped, ...tournamentsRef.current.filter((item) => item.id !== stamped.id)];
    persistTournaments(next);
    syncUpsert(stamped);
  };

  const updateTournament = (id: string, updater: (prev: Tournament) => Tournament) => {
    const prev = tournamentsRef.current;
    let updatedItem: Tournament | null = null;
    let previousUpdatedAt: string | undefined;
    const next = prev.map((t) => {
      if (t.id === id) {
        previousUpdatedAt = t.updatedAt;
        updatedItem = { ...updater(t), updatedAt: new Date().toISOString() };
        return updatedItem;
      }
      return t;
    });
    persistTournaments(next);
    if (updatedItem) syncUpdate(updatedItem, previousUpdatedAt, updater);
  };

  const replaceTournamentLocal = (incoming: Tournament) => {
    const prev = tournamentsRef.current;
    const exists = prev.some((t) => t.id === incoming.id);
    const next = exists
      ? prev.map((t) => (t.id === incoming.id ? incoming : t))
      : [incoming, ...prev];
    persistTournaments(next);
  };

  const deleteTournament = (id: string) => {
    const next = tournamentsRef.current.filter((t) => t.id !== id);
    persistTournaments(next);
    syncDelete(id);
  };

  const deleteTournaments = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const next = tournamentsRef.current.filter((t) => !idSet.has(t.id));
    persistTournaments(next);
    ids.forEach((id) => syncDelete(id));
  };

  const finishTournaments = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    const updatedList: Tournament[] = [];
    const next = tournamentsRef.current.map((t) => {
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
      updatedList.push(updated);
      return updated;
    });
    persistTournaments(next);
    updatedList.forEach((item) => syncUpdate(item));
  };

  const duplicateTournament = (id: string, customName?: string): Tournament | null => {
    const src = tournaments.find((t) => t.id === id);
    if (!src) return null;
    const now = new Date().toISOString();
    const activeAcc = currentAccountRef.current;
    const copyOwner =
      activeAcc?.role === 'admin' ? src.ownerId || 'zhorif' : activeAcc?.username || 'zhorif';
    const resolvedName =
      customName?.trim() ||
      `${src.name} (${settings.language === 'id' ? 'Salinan' : 'Copy'})`;
    const copy: Tournament = {
      ...src,
      id: generateShortCode(6),
      ownerId: copyOwner,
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
    const next = [copy, ...tournamentsRef.current];
    persistTournaments(next);
    syncUpsert(copy);
    return copy;
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const updateProfile = (patch: Partial<UserProfile>) => {
    const activeAcc = currentAccountRef.current;
    const tier = activeAcc ? activeAcc.tier : 'PRO';
    const next: UserProfile = { ...profile, ...patch, tier };
    setProfile(next);
    saveProfile(next, activeAcc);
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

  const isAuthenticated = Boolean(currentAccount);
  const isAdmin = currentAccount?.role === 'admin';
  const isDemo = currentAccount?.role === 'demo';
  const isPlayer = currentAccount?.role === 'player';
  const canUploadDocs = currentAccount ? currentAccount.canUploadDocs : false;
  const canViewStorage = currentAccount ? currentAccount.canViewStorage : false;
  const canViewWebsiteStats = currentAccount ? currentAccount.canViewWebsiteStats : false;

  return (
    <AppContext.Provider
      value={{
        tournaments,
        settings,
        profile,
        hydrated,
        dbConnected,
        currentAccount,
        isAuthenticated,
        isAdmin,
        isDemo,
        isPlayer,
        canUploadDocs,
        canViewStorage,
        canViewWebsiteStats,
        login,
        setSessionAccount,
        logout,
        addTournament,
        updateTournament,
        replaceTournamentLocal,
        refreshTournaments,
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
