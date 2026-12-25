'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  HeartHandshake,
  Link2,
  MapPin,
  Smartphone,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import SelectField from '@/components/SelectField';
import { useApp } from '@/context/AppContext';
import { ALL_OWNER_ACCOUNTS, getTournamentOwner } from '@/lib/accounts';
import {
  computeFullPlayerAnalytics,
  detectDuplicateSuggestions,
  PLAYER_ALIASES_STORAGE_KEY,
  PlayerAliasMap,
} from '@/lib/playerAnalytics';

type Tab = 'site' | 'players' | 'courts';

const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function top<T extends string | number>(counts: Record<T, number>): { key: T; n: number } | null {
  let best: { key: T; n: number } | null = null;
  for (const k of Object.keys(counts) as T[]) {
    if (!best || counts[k] > best.n) best = { key: k, n: counts[k] };
  }
  return best;
}

function argMax(arr: number[]): number {
  let bi = 0;
  arr.forEach((v, i) => {
    if (v > arr[bi]) bi = i;
  });
  return arr[bi] > 0 ? bi : -1;
}

function fmtHour(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}

function Bars({
  items,
  color = 'var(--primary)',
}: {
  items: { label: string; value: number }[];
  color?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-1.5">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2 text-[11px]">
          <span className="w-16 shrink-0 truncate font-semibold text-[var(--text-secondary)]">
            {it.label}
          </span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full"
              style={{ width: `${(it.value / max) * 100}%`, background: color }}
            />
          </div>
          <span className="w-8 shrink-0 text-right font-bold">{it.value}</span>
        </div>
      ))}
    </div>
  );
}

function Card({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3">
      <h2 className="flex items-center gap-2 font-display text-sm font-bold">
        <Icon className="h-4 w-4 text-[var(--primary)]" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Accordion({
  title,
  icon: Icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 p-4 text-left"
      >
        <span className="flex items-center gap-2 font-display text-sm font-bold">
          <Icon className="h-4 w-4 text-[var(--primary)]" />
          {title}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && <div className="space-y-3 border-t border-[var(--border-warm)] p-4">{children}</div>}
    </section>
  );
}

interface VisitStats {
  configured: boolean;
  error?: string;
  totals?: {
    views: number;
    uniq: number;
    uniq_1d: number;
    uniq_7d: number;
    uniq_30d: number;
    views_1d: number;
    new_visitors: number;
    since: string | null;
  };
  daily?: { d: string; views: number; uniq: number }[];
  pages?: { path: string; views: number }[];
  devices?: { device: string; uniq: number }[];
  returning?: number;
}

export default function StatsPage() {
  const {
    tournaments,
    settings,
    haptic,
    currentAccount,
    isAdmin,
    canViewWebsiteStats,
  } = useApp();
  const isId = settings.language === 'id';
  const DAYS = isId ? DAYS_ID : DAYS_EN;
  const [tab, setTab] = useState<Tab>(canViewWebsiteStats ? 'site' : 'players');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [aliases, setAliases] = useState<PlayerAliasMap>({});
  const [aliasSource, setAliasSource] = useState('');
  const [aliasCanonical, setAliasCanonical] = useState('');
  const [aliasSaving, setAliasSaving] = useState(false);
  const [copiedMissYou, setCopiedMissYou] = useState(false);

  const aliasOwnerKey = isAdmin
    ? ownerFilter !== 'all'
      ? ownerFilter
      : 'zhorif'
    : currentAccount?.username || 'zhorif';
  const scopedAliasStorageKey =
    aliasOwnerKey === 'zhorif'
      ? PLAYER_ALIASES_STORAGE_KEY
      : `${PLAYER_ALIASES_STORAGE_KEY}__${aliasOwnerKey}`;

  useEffect(() => {
    if (!canViewWebsiteStats && tab === 'site') {
      setTab('players');
    }
  }, [canViewWebsiteStats, tab]);

  const loadAliases = React.useCallback(() => {
    try {
      const raw = window.localStorage.getItem(scopedAliasStorageKey);
      if (raw) setAliases(JSON.parse(raw) as PlayerAliasMap);
      else setAliases({});
    } catch {
      // ignore
    }
    const headers: Record<string, string> = currentAccount
      ? { 'x-mcpadel-account': currentAccount.username }
      : {};
    const url = isAdmin ? `/api/aliases?owner=${encodeURIComponent(aliasOwnerKey)}` : '/api/aliases';
    fetch(url, { cache: 'no-store', headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.configured && d.aliases) {
          setAliases(d.aliases as PlayerAliasMap);
          try {
            window.localStorage.setItem(scopedAliasStorageKey, JSON.stringify(d.aliases));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }, [scopedAliasStorageKey, currentAccount, isAdmin, aliasOwnerKey]);

  useEffect(() => {
    loadAliases();
    const handleRefresh = () => loadAliases();
    window.addEventListener('mcpadel:refresh', handleRefresh);
    return () => window.removeEventListener('mcpadel:refresh', handleRefresh);
  }, [loadAliases]);

  const scopedTournaments = useMemo(() => {
    if (!isAdmin || ownerFilter === 'all') return tournaments;
    return tournaments.filter((t) => getTournamentOwner(t) === ownerFilter);
  }, [tournaments, isAdmin, ownerFilter]);

  const accountSummaries = useMemo(() => {
    if (!isAdmin) return [];
    return ALL_OWNER_ACCOUNTS.map((ownerId) => {
      const list = tournaments.filter((t) => getTournamentOwner(t) === ownerId);
      const uniquePlayers = new Set<string>();
      let completedMatches = 0;
      for (const t of list) {
        for (const p of t.participants) uniquePlayers.add(p.name.trim().toLowerCase());
        for (const r of t.rounds) completedMatches += r.matches.filter((m) => m.finished).length;
      }
      return {
        ownerId,
        tournaments: list.length,
        matches: completedMatches,
        players: uniquePlayers.size,
      };
    });
  }, [tournaments, isAdmin]);

  const stats = useMemo(
    () => computeFullPlayerAnalytics(scopedTournaments, aliases),
    [scopedTournaments, aliases]
  );

  const duplicateSuggestions = useMemo(
    () => detectDuplicateSuggestions(stats.rawDistinctNames, aliases),
    [stats.rawDistinctNames, aliases]
  );

  const handleAddAlias = async (alias: string, canonical: string) => {
    const cleanAlias = alias.trim();
    const cleanCanonical = canonical.trim();
    if (!cleanAlias || !cleanCanonical || cleanAlias.toLowerCase() === cleanCanonical.toLowerCase()) {
      return;
    }
    haptic([10, 20]);
    setAliasSaving(true);
    const optimistic: PlayerAliasMap = { ...aliases, [cleanAlias.toLowerCase()]: cleanCanonical };
    setAliases(optimistic);
    try {
      window.localStorage.setItem(scopedAliasStorageKey, JSON.stringify(optimistic));
    } catch {
      // ignore
    }
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(currentAccount ? { 'x-mcpadel-account': currentAccount.username } : {}),
      };
      const res = await fetch('/api/aliases', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          alias: cleanAlias,
          canonical: cleanCanonical,
          ...(isAdmin ? { owner: aliasOwnerKey } : {}),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.configured && data.aliases) {
          setAliases(data.aliases as PlayerAliasMap);
          try {
            window.localStorage.setItem(scopedAliasStorageKey, JSON.stringify(data.aliases));
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // optimistic local state already saved
    } finally {
      setAliasSaving(false);
      setAliasSource('');
      setAliasCanonical('');
    }
  };

  const handleRemoveAlias = async (aliasKey: string) => {
    haptic();
    const next = { ...aliases };
    delete next[aliasKey];
    setAliases(next);
    try {
      window.localStorage.setItem(scopedAliasStorageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(currentAccount ? { 'x-mcpadel-account': currentAccount.username } : {}),
      };
      const res = await fetch('/api/aliases', {
        method: 'DELETE',
        headers,
        body: JSON.stringify({
          alias: aliasKey,
          ...(isAdmin ? { owner: aliasOwnerKey } : {}),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.configured && data.aliases) {
          setAliases(data.aliases as PlayerAliasMap);
          try {
            window.localStorage.setItem(scopedAliasStorageKey, JSON.stringify(data.aliases));
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore
    }
  };

  const [visits, setVisits] = useState<VisitStats | null>(null);
  useEffect(() => {
    if (!canViewWebsiteStats) return;
    fetch('/api/visit', { cache: 'no-store' })
      .then((r) => r.json())
      .then(setVisits)
      .catch(() => setVisits({ configured: true, error: 'failed' }));
  }, [canViewWebsiteStats]);

  const tabs: { id: Tab; label: string }[] = [
    ...(canViewWebsiteStats ? [{ id: 'site' as Tab, label: isId ? 'Website' : 'Website' }] : []),
    { id: 'players', label: isId ? 'Pemain' : 'Players' },
    { id: 'courts', label: isId ? 'Lapangan' : 'Courts' },
  ];

  const hourItems = stats.hours
    .map((v, h) => ({ label: fmtHour(h), value: v }))
    .filter((x) => x.value > 0);
  const monthItems = Object.entries(stats.months)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([k, v]) => ({ label: k, value: v }));
  const formatItems = Object.entries(stats.formats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, v]) => ({ label: k.replace(/_/g, ' '), value: v }));
  const courtItems = Object.entries(stats.courts)
    .sort((a, b) => b[1].matches - a[1].matches)
    .slice(0, 12)
    .map(([k, v]) => ({ label: k, value: v.matches }));
  const locationItems = Object.entries(stats.locations)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, v]) => ({ label: k, value: v }));

  const sortedPlayers = [...stats.players].sort(
    (a, b) => b.sessions - a.sessions || b.matches - a.matches || a.name.localeCompare(b.name)
  );
  const filteredPlayers = sortedPlayers.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase())
  );
  const topWinners = [...stats.players]
    .filter((p) => p.matches >= 3)
    .sort((a, b) => b.wins / b.matches - a.wins / a.matches || b.matches - a.matches)
    .slice(0, 5);

  const empty = scopedTournaments.length === 0;

  return (
    <AppShell title={isId ? 'Statistik' : 'Statistics'} showBack>
      <div className="space-y-4 pb-8">
        <div
          className={`grid gap-1.5 rounded-2xl bg-[var(--bg-elevated)] p-1 ${
            tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
          }`}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isAdmin && tab !== 'site' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(['all', ...ALL_OWNER_ACCOUNTS] as const).map((owner) => {
              const active = ownerFilter === owner;
              return (
                <button
                  key={owner}
                  type="button"
                  onClick={() => {
                    haptic();
                    setOwnerFilter(owner);
                  }}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7]'
                      : 'border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {owner === 'all' ? (isId ? 'Semua Akun' : 'All Accounts') : `@${owner}`}
                </button>
              );
            })}
          </div>
        )}

        {empty && tab !== 'site' && (
          <p className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 text-center text-xs text-[var(--text-secondary)]">
            {isId
              ? 'Belum ada data turnamen untuk dianalisis.'
              : 'No tournament data to analyse yet.'}
          </p>
        )}

        {tab === 'site' && canViewWebsiteStats && (
          <>
            {isAdmin && (
              <Accordion
                title={isId ? 'Ringkasan per Akun' : 'Accounts Overview'}
                icon={Users}
                defaultOpen
              >
                <div className="space-y-2">
                  {accountSummaries.map((row) => (
                    <div
                      key={row.ownerId}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs"
                    >
                      <span className="font-extrabold text-[var(--primary)]">@{row.ownerId}</span>
                      <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                        <span>
                          <b className="text-[var(--text-primary)]">{row.tournaments}</b>{' '}
                          {isId ? 'sesi' : 'sessions'}
                        </span>
                        <span>
                          <b className="text-[var(--text-primary)]">{row.matches}</b>{' '}
                          {isId ? 'match' : 'matches'}
                        </span>
                        <span>
                          <b className="text-[var(--text-primary)]">{row.players}</b>{' '}
                          {isId ? 'pemain' : 'players'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </Accordion>
            )}
            <Accordion
              title={isId ? 'Pengunjung (Visitors)' : 'Visitors'}
              icon={Eye}
              defaultOpen
            >
              {!visits ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Memuat...' : 'Loading...'}
                </p>
              ) : !visits.configured || visits.error || !visits.totals ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId
                    ? 'Data pengunjung belum tersedia (database belum terhubung).'
                    : 'Visitor data unavailable (database not connected).'}
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { l: isId ? 'Pengunjung Unik' : 'Unique Visitors', v: visits.totals.uniq },
                      { l: isId ? 'Total Page Views' : 'Total Page Views', v: visits.totals.views },
                      { l: isId ? 'Unik 24 Jam' : 'Unique (24h)', v: visits.totals.uniq_1d },
                      { l: isId ? 'Unik 7 Hari' : 'Unique (7d)', v: visits.totals.uniq_7d },
                      { l: isId ? 'Unik 30 Hari' : 'Unique (30d)', v: visits.totals.uniq_30d },
                      { l: isId ? 'Views 24 Jam' : 'Views (24h)', v: visits.totals.views_1d },
                      { l: isId ? 'Pengunjung Baru' : 'New Visitors', v: visits.totals.new_visitors },
                      { l: isId ? 'Pengunjung Kembali' : 'Returning Visitors', v: visits.returning ?? 0 },
                    ].map((c) => (
                      <div
                        key={c.l}
                        className="rounded-2xl bg-[var(--bg-surface-soft)] p-2.5 text-center"
                      >
                        <p className="font-display text-lg font-extrabold text-[var(--primary)]">
                          {c.v}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">{c.l}</p>
                      </div>
                    ))}
                  </div>
                  {visits.totals.since && (
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {isId ? 'Dihitung sejak' : 'Tracking since'}{' '}
                      {new Date(visits.totals.since).toLocaleDateString(isId ? 'id-ID' : 'en-US')}
                    </p>
                  )}
                </>
              )}
            </Accordion>

            {visits?.totals && (
              <>
                <Accordion
                  title={isId ? 'Pengunjung 14 Hari Terakhir' : 'Visitors – Last 14 Days'}
                  icon={BarChart3}
                >
                  <Bars
                    items={(visits.daily || []).map((x) => ({ label: x.d, value: x.uniq }))}
                  />
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {isId ? 'Jumlah pengunjung unik per hari.' : 'Unique visitors per day.'}
                  </p>
                </Accordion>
                <Accordion title={isId ? 'Halaman Terpopuler' : 'Top Pages'} icon={Eye}>
                  <Bars
                    items={(visits.pages || []).map((x) => ({ label: x.path, value: x.views }))}
                  />
                </Accordion>
                <Accordion title={isId ? 'Perangkat' : 'Devices'} icon={Smartphone}>
                  <Bars
                    items={(visits.devices || []).map((x) => ({
                      label:
                        x.device === 'mobile'
                          ? isId
                            ? 'HP'
                            : 'Mobile'
                          : isId
                          ? 'Laptop/PC'
                          : 'Desktop',
                      value: x.uniq,
                    }))}
                  />
                </Accordion>
              </>
            )}

            {!empty && (
              <>
                <Accordion title={isId ? 'Ringkasan Turnamen' : 'Tournament Overview'} icon={Trophy}>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: isId ? 'Turnamen' : 'Tournaments', value: tournaments.length },
                      { label: isId ? 'Pemain Unik' : 'Unique Players', value: stats.players.length },
                      { label: isId ? 'Match Selesai' : 'Matches Played', value: stats.totalMatches },
                      {
                        label: isId ? 'Rata-rata Pemain' : 'Avg Players',
                        value: stats.avgPlayers.toFixed(1),
                      },
                    ].map((c) => (
                      <div
                        key={c.label}
                        className="rounded-2xl bg-[var(--bg-surface-soft)] p-2.5 text-center"
                      >
                        <p className="font-display text-lg font-extrabold text-[var(--primary)]">
                          {c.value}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">{c.label}</p>
                      </div>
                    ))}
                  </div>
                </Accordion>
                <Accordion title={isId ? 'Hari Paling Ramai' : 'Busiest Days'} icon={Calendar}>
                  <Bars items={stats.days.map((v, i) => ({ label: DAYS[i], value: v }))} />
                </Accordion>
                <Accordion title={isId ? 'Jam Mulai Sesi' : 'Session Start Hours'} icon={Clock}>
                  <Bars items={hourItems} />
                </Accordion>
                <Accordion
                  title={isId ? 'Turnamen per Bulan' : 'Tournaments per Month'}
                  icon={BarChart3}
                >
                  <Bars items={monthItems} />
                </Accordion>
                <Accordion title={isId ? 'Format Terpopuler' : 'Popular Formats'} icon={Trophy}>
                  <Bars items={formatItems} />
                </Accordion>
              </>
            )}
          </>
        )}

        {!empty && tab === 'players' && (
          <>
            {/* #4 Retention, Cohort & Miss You List */}
            <Accordion
              title={isId ? 'Retensi Pemain & Miss You List' : 'Player Retention & Miss You List'}
              icon={UserCheck}
              defaultOpen
            >
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    l: isId ? 'Total Pemain Unik' : 'Unique Players',
                    v: stats.retention.totalPlayers,
                  },
                  {
                    l: isId ? 'Repeat Players' : 'Repeat Players',
                    v: `${stats.retention.repeatPlayers} (${stats.retention.retentionRate}%)`,
                  },
                  {
                    l: isId ? 'Pemain Baru (30h)' : 'First-Timers (30d)',
                    v: stats.retention.newLast30d,
                  },
                  {
                    l: isId ? 'Aktif (30 Hari)' : 'Active (30d)',
                    v: stats.retention.activeLast30d,
                  },
                ].map((c) => (
                  <div
                    key={c.l}
                    className="rounded-2xl bg-[var(--bg-surface-soft)] p-2.5 text-center"
                  >
                    <p className="font-display text-lg font-extrabold text-[var(--primary)]">
                      {c.v}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">{c.l}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--primary)]">
                    <UserMinus className="h-3.5 w-3.5" />
                    {isId
                      ? `Member Reguler Absen > 30 Hari (${stats.retention.missYouList.length})`
                      : `Regulars Inactive > 30 Days (${stats.retention.missYouList.length})`}
                  </span>
                  {stats.retention.missYouList.length > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        haptic();
                        const text = stats.retention.missYouList
                          .map(
                            (p) =>
                              `• ${p.name} (${p.sessions} sesi, terakhir ${p.daysSinceLastPlayed} hari lalu)`
                          )
                          .join('\n');
                        await navigator.clipboard?.writeText(text);
                        setCopiedMissYou(true);
                        setTimeout(() => setCopiedMissYou(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2.5 py-1 text-[10px] font-bold text-[var(--primary)]"
                    >
                      {copiedMissYou ? (
                        <>
                          <Check className="h-3 w-3" />
                          {isId ? 'Tersalin' : 'Copied'}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          {isId ? 'Salin' : 'Copy'}
                        </>
                      )}
                    </button>
                  )}
                </div>

                {stats.retention.missYouList.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {isId
                      ? 'Semua member reguler (min. 2 sesi) masih aktif bermain dalam 30 hari terakhir!'
                      : 'All regular members (2+ sessions) have played within the last 30 days!'}
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {stats.retention.missYouList.slice(0, 15).map((p) => (
                      <div
                        key={p.key}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="font-semibold truncate">
                          {p.name}{' '}
                          <span className="text-[var(--text-muted)]">({p.sessions}×)</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--warning)]">
                          {p.daysSinceLastPlayed} {isId ? 'hari lalu' : 'days ago'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Accordion>

            {/* #6 Community Top Chemistry Duos */}
            {stats.topDuos.length > 0 && (
              <Accordion
                title={isId ? 'Top Duos & Chemistry Komunitas' : 'Top Community Duos'}
                icon={HeartHandshake}
              >
                <div className="space-y-1.5">
                  {stats.topDuos.map((duo, idx) => (
                    <div
                      key={duo.pairKey}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-surface-soft)] px-3 py-2 text-xs"
                    >
                      <span className="font-bold truncate">
                        {idx + 1}. {duo.playerA} &amp; {duo.playerB}
                      </span>
                      <span className="shrink-0 font-extrabold text-[var(--primary)]">
                        {duo.winRate}% · {duo.wins}-{duo.losses}
                        {duo.ties > 0 ? `-${duo.ties}` : ''} ({duo.matches}×)
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-[var(--text-muted)]">
                  {isId
                    ? 'Dihitung dari seluruh pertandingan selesai lintas turnamen (min. 2 match bersama jika tersedia).'
                    : 'Computed across all finished matches across tournaments (min. 2 matches together when available).'}
                </p>
              </Accordion>
            )}

            {/* #12 Player Alias Merger */}
            <Accordion
              title={
                isId
                  ? `Gabung Alias Pemain (${Object.keys(aliases).length})`
                  : `Player Alias Merger (${Object.keys(aliases).length})`
              }
              icon={Link2}
            >
              <p className="text-[11px] text-[var(--text-secondary)]">
                {isId
                  ? 'Gabungkan variasi nama pemain dari Reclub (mis. "Abiya" → "Abiya Makruf") agar statistik & recap tidak terpecah.'
                  : 'Merge duplicate Reclub name variations (e.g. "Abiya" → "Abiya Makruf") so stats & recaps stay unified.'}
              </p>

              {duplicateSuggestions.length > 0 && (
                <div className="rounded-2xl border border-[var(--gold)]/60 bg-[var(--gold-soft)]/40 p-3 space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--primary)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--gold)]" />
                    {isId ? 'Saran Duplikat Terdeteksi' : 'Suggested Duplicates'}
                  </p>
                  <div className="space-y-1.5">
                    {duplicateSuggestions.map((s) => (
                      <div
                        key={`${s.alias}->${s.canonical}`}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="truncate font-semibold">
                          <span className="text-[var(--text-muted)]">{s.alias}</span> →{' '}
                          <span className="text-[var(--primary)] font-bold">{s.canonical}</span>
                        </span>
                        <button
                          type="button"
                          disabled={aliasSaving}
                          onClick={() => handleAddAlias(s.alias, s.canonical)}
                          className="shrink-0 rounded-lg bg-[var(--primary)] px-2.5 py-1 text-[10px] font-bold text-[#F7F2E7] disabled:opacity-50"
                        >
                          {isId ? 'Gabung' : 'Merge'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <SelectField
                    aria-label={isId ? 'Pilih nama duplikat' : 'Select duplicate name'}
                    value={aliasSource}
                    onChange={(e) => setAliasSource(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold outline-none"
                  >
                    <option value="">
                      {isId ? 'Pilih nama duplikat...' : 'Select duplicate name...'}
                    </option>
                    {stats.rawDistinctNames.map((nm) => (
                      <option key={`src-${nm}`} value={nm}>
                        {nm}
                      </option>
                    ))}
                  </SelectField>

                  <SelectField
                    aria-label={isId ? 'Gabung ke nama utama' : 'Merge into main name'}
                    value={aliasCanonical}
                    onChange={(e) => setAliasCanonical(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold outline-none"
                  >
                    <option value="">
                      {isId ? 'Gabung ke nama utama...' : 'Merge into main name...'}
                    </option>
                    {stats.rawDistinctNames
                      .filter((nm) => nm.toLowerCase() !== aliasSource.toLowerCase())
                      .map((nm) => (
                        <option key={`dst-${nm}`} value={nm}>
                          {nm}
                        </option>
                      ))}
                  </SelectField>
                </div>

                <button
                  type="button"
                  disabled={
                    aliasSaving ||
                    !aliasSource ||
                    !aliasCanonical ||
                    aliasSource.toLowerCase() === aliasCanonical.toLowerCase()
                  }
                  onClick={() => handleAddAlias(aliasSource, aliasCanonical)}
                  className="w-full rounded-xl bg-[var(--primary)] py-2 text-xs font-bold text-[#F7F2E7] disabled:opacity-45"
                >
                  {isId ? 'Gabungkan Nama' : 'Merge Names'}
                </button>
              </div>

              {Object.keys(aliases).length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Alias Aktif' : 'Active Aliases'}
                  </p>
                  {Object.entries(aliases).map(([aKey, canonical]) => (
                    <div
                      key={aKey}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs"
                    >
                      <span className="truncate font-semibold">
                        <span className="text-[var(--text-muted)]">{aKey}</span> →{' '}
                        <span className="text-[var(--primary)] font-bold">{canonical}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAlias(aKey)}
                        aria-label={`${isId ? 'Hapus alias' : 'Remove alias'} ${aKey}`}
                        className="text-[var(--danger)] p-1 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Accordion>

            {topWinners.length > 0 && (
              <Card
                title={isId ? 'Win Rate Tertinggi (min. 3 match)' : 'Top Win Rate (min. 3 matches)'}
                icon={Trophy}
              >
                <div className="space-y-1.5">
                  {topWinners.map((p, i) => (
                    <div key={p.key} className="flex items-center justify-between text-xs">
                      <span className="font-semibold">
                        {i + 1}. {p.name}
                      </span>
                      <span className="font-bold text-[var(--primary)]">
                        {Math.round((p.wins / p.matches) * 100)}% · {p.wins}/{p.matches}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <Card title={isId ? 'Paling Sering Ikut Sesi' : 'Most Frequent Attendees'} icon={Users}>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isId ? 'Cari pemain...' : 'Search player...'}
                className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-base sm:text-xs outline-none focus:border-[var(--primary)]"
              />
              <div className="space-y-1.5">
                {filteredPlayers.slice(0, 50).map((p, i) => {
                  const open = openKey === p.key;
                  const bestDay = argMax(p.days);
                  const bestHour = argMax(p.hours);
                  const bestCourt = top(p.courts);
                  const bestLoc = top(p.locations);
                  return (
                    <div
                      key={p.key}
                      className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)]"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenKey(open ? null : p.key)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                      >
                        <span className="min-w-0 truncate text-xs font-bold">
                          {i + 1}. {p.name}
                        </span>
                        <span className="shrink-0 text-[11px] font-bold text-[var(--primary)]">
                          {p.sessions} {isId ? 'sesi' : 'sessions'}
                        </span>
                      </button>
                      {open && (
                        <div className="space-y-3 border-t border-[var(--border-warm)] px-3 py-3 text-[11px]">
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                            <span className="text-[var(--text-muted)]">
                              {isId ? 'Match' : 'Matches'}
                            </span>
                            <span className="text-right font-bold">{p.matches}</span>
                            <span className="text-[var(--text-muted)]">W-L-T</span>
                            <span className="text-right font-bold">
                              {p.wins}-{p.losses}-{p.ties}
                            </span>
                            <span className="text-[var(--text-muted)]">Win rate</span>
                            <span className="text-right font-bold">
                              {p.matches ? Math.round((p.wins / p.matches) * 100) : 0}%
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {isId ? 'Hari favorit' : 'Favourite day'}
                            </span>
                            <span className="text-right font-bold">
                              {bestDay >= 0 ? DAYS[bestDay] : '-'}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {isId ? 'Jam biasa ikut' : 'Usual hour'}
                            </span>
                            <span className="text-right font-bold">
                              {bestHour >= 0 ? fmtHour(bestHour) : '-'}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {isId ? 'Lapangan favorit' : 'Favourite court'}
                            </span>
                            <span className="text-right font-bold">
                              {bestCourt ? `${bestCourt.key} (${bestCourt.n})` : '-'}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {isId ? 'Lokasi favorit' : 'Favourite venue'}
                            </span>
                            <span className="truncate text-right font-bold">
                              {bestLoc ? bestLoc.key : '-'}
                            </span>
                          </div>

                          {/* #7 Form Trend & Consistency */}
                          {p.recentForm.length > 0 && (
                            <div className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-2.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="flex items-center gap-1 font-extrabold text-[var(--primary)]">
                                  <Activity className="h-3.5 w-3.5" />
                                  {isId ? 'Form 5 Sesi Terakhir' : 'Last 5 Sessions Form'}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {p.consistencyScore !== null && (
                                    <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-primary)]">
                                      {isId ? 'Konsistensi' : 'Consistency'}: {p.consistencyScore}
                                      /100
                                    </span>
                                  )}
                                  {p.formTrend !== 'new' && (
                                    <span
                                      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                        p.formTrend === 'up'
                                          ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                          : p.formTrend === 'down'
                                          ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                                          : 'bg-[var(--gold-soft)] text-[var(--primary)]'
                                      }`}
                                    >
                                      {p.formTrend === 'up' && (
                                        <>
                                          <TrendingUp className="h-3 w-3" />
                                          {isId ? 'Naik' : 'Up'}
                                        </>
                                      )}
                                      {p.formTrend === 'down' && (
                                        <>
                                          <TrendingDown className="h-3 w-3" />
                                          {isId ? 'Turun' : 'Down'}
                                        </>
                                      )}
                                      {p.formTrend === 'steady' && (isId ? 'Stabil' : 'Steady')}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-1.5">
                                {p.recentForm.map((sf) => (
                                  <div
                                    key={sf.tournamentId}
                                    className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                                      sf.winRate >= 60
                                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                        : sf.winRate >= 40
                                        ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                                        : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                                    }`}
                                    title={sf.tournamentName}
                                  >
                                    {new Date(sf.date).toLocaleDateString(isId ? 'id-ID' : 'en-US', {
                                      day: 'numeric',
                                      month: 'short',
                                    })}{' '}
                                    · {sf.winRate}% ({sf.wins}/{sf.matches})
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* #6 Cross-Tournament Chemistry */}
                          {(p.bestPartner || p.mostFrequentPartner || p.toughestRival) && (
                            <div className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-2.5 space-y-1.5">
                              <p className="flex items-center gap-1 font-extrabold text-[var(--primary)]">
                                <HeartHandshake className="h-3.5 w-3.5" />
                                {isId ? 'Chemistry Lintas Turnamen' : 'Cross-Tournament Chemistry'}
                              </p>
                              {p.bestPartner && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[var(--text-muted)]">
                                    {isId ? 'Partner Terbaik' : 'Best Partner'}
                                  </span>
                                  <span className="font-bold text-right truncate">
                                    {p.bestPartner.name} ({p.bestPartner.winRate}% ·{' '}
                                    {p.bestPartner.wins}/{p.bestPartner.matches})
                                  </span>
                                </div>
                              )}
                              {p.mostFrequentPartner &&
                                p.mostFrequentPartner.key !== p.bestPartner?.key && (
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[var(--text-muted)]">
                                      {isId ? 'Partner Tersering' : 'Most Frequent Partner'}
                                    </span>
                                    <span className="font-bold text-right truncate">
                                      {p.mostFrequentPartner.name} ({p.mostFrequentPartner.matches}×
                                      · {p.mostFrequentPartner.winRate}%)
                                    </span>
                                  </div>
                                )}
                              {p.toughestRival && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[var(--text-muted)]">
                                    {isId ? 'Rival Tersulit' : 'Toughest Rival'}
                                  </span>
                                  <span className="font-bold text-right truncate text-[var(--danger)]">
                                    {p.toughestRival.name} ({p.toughestRival.rivalWinRate}% ·{' '}
                                    {p.toughestRival.losses}/{p.toughestRival.matches})
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredPlayers.length === 0 && (
                  <p className="py-3 text-center text-xs text-[var(--text-muted)]">
                    {isId ? 'Pemain tidak ditemukan.' : 'No players found.'}
                  </p>
                )}
              </div>
              <p className="text-[10px] text-[var(--text-muted)]">
                {isId
                  ? 'Hari & jam diambil dari tanggal/jam sesi turnamen. Nama pemain dicocokkan tanpa membedakan huruf besar/kecil + alias aktif.'
                  : 'Day & hour come from the tournament session date/time. Player names are matched case-insensitively + active aliases.'}
              </p>
            </Card>
          </>
        )}

        {!empty && tab === 'courts' && (
          <>
            <Card title={isId ? 'Lapangan Paling Sering Dipakai' : 'Most Used Courts'} icon={Building2}>
              {courtItems.length ? (
                <Bars items={courtItems} />
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Belum ada match selesai.' : 'No finished matches yet.'}
                </p>
              )}
            </Card>
            <Card title={isId ? 'Lokasi Paling Sering' : 'Most Frequent Venues'} icon={MapPin}>
              {locationItems.length ? (
                <Bars items={locationItems} />
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId
                    ? 'Isi kolom lokasi saat membuat turnamen untuk melihat statistik ini.'
                    : 'Fill in the location field when creating tournaments to see this.'}
                </p>
              )}
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
