'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  Download,
  ExternalLink,
  HardDrive,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Send,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import AvatarLightbox from '@/components/AvatarLightbox';
import { useApp } from '@/context/AppContext';
import { getTournamentOwner } from '@/lib/accounts';
import { getFormatDef } from '@/lib/matchmaker';
import { computeFullPlayerAnalytics } from '@/lib/playerAnalytics';

type AdminTab = 'overview' | 'tournaments' | 'players' | 'announcements' | 'analytics';
type AnalyticsSubTab = 'website' | 'players' | 'courts' | 'storage';

interface RegisteredPlayerRow {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar_url: string | null;
  is_public: boolean;
  gender: string | null;
  date_of_birth: string | null;
  phone: string | null;
  bio: string | null;
  created_at: string;
}

interface StorageSummary {
  blob?: { configured: boolean; usedBytes: number; limitBytes: number; fileCount: number };
  database?: { configured: boolean; usedBytes: number; limitBytes: number; tournamentCount: number };
}

interface VisitSummary {
  configured?: boolean;
  totals?: {
    uniq: number;
    views: number;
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

function fmtBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function calcAge(dob: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}

function fmtGender(g: string | null, isId: boolean): string {
  if (g === 'male') return isId ? 'Laki-laki' : 'Male';
  if (g === 'female') return isId ? 'Perempuan' : 'Female';
  if (g === 'other') return isId ? 'Lainnya' : 'Other';
  return '-';
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const {
    tournaments,
    deleteTournament,
    isAuthenticated,
    isAdmin,
    hydrated,
    logout,
    settings,
    haptic,
  } = useApp();
  const isId = settings.language === 'id';

  const [tab, setTab] = useState<AdminTab>('overview');
  const [analyticsTab, setAnalyticsTab] = useState<AnalyticsSubTab>('website');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [players, setPlayers] = useState<RegisteredPlayerRow[]>([]);
  const [owners, setOwners] = useState<string[]>([]);
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  const [visits, setVisits] = useState<VisitSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [analyticsOwnerFilter, setAnalyticsOwnerFilter] = useState<string>('all');
  const [tQuery, setTQuery] = useState('');
  const [pQuery, setPQuery] = useState('');
  const [analyticsPlayerQuery, setAnalyticsPlayerQuery] = useState('');
  const [lightboxPlayer, setLightboxPlayer] = useState<RegisteredPlayerRow | null>(null);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annTarget, setAnnTarget] = useState<'all_players' | 'tournament'>('all_players');
  const [annTournamentId, setAnnTournamentId] = useState('');
  const [sending, setSending] = useState(false);
  const [annNotice, setAnnNotice] = useState('');

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (!isAdmin) {
      router.replace('/');
    }
  }, [hydrated, isAuthenticated, isAdmin, router]);

  useEffect(() => {
    if (!hydrated || !isAdmin) return;
    setLoading(true);
    Promise.all([
      fetch('/api/admin/overview', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/storage-stats', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/visit', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([ov, st, vi]) => {
        if (ov?.players) setPlayers(ov.players);
        if (Array.isArray(ov?.owners)) setOwners(ov.owners);
        if (st) setStorage(st);
        if (vi) setVisits(vi);
      })
      .finally(() => setLoading(false));
  }, [hydrated, isAdmin]);

  const ownerCounts = useMemo(() => {
    const counts: Record<string, number> = { all: tournaments.length };
    for (const o of owners) counts[o] = 0;
    for (const t of tournaments) {
      const o = getTournamentOwner(t);
      counts[o] = (counts[o] || 0) + 1;
    }
    return counts;
  }, [tournaments, owners]);

  const dynamicOwners = useMemo(() => {
    const set = new Set<string>(owners);
    for (const t of tournaments) set.add(getTournamentOwner(t));
    return Array.from(set).sort((a, b) => (ownerCounts[b] || 0) - (ownerCounts[a] || 0));
  }, [owners, tournaments, ownerCounts]);

  const filteredTournaments = useMemo(() => {
    const q = tQuery.trim().toLowerCase();
    return tournaments.filter((t) => {
      if (ownerFilter !== 'all' && getTournamentOwner(t) !== ownerFilter) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tournaments, ownerFilter, tQuery]);

  const filteredPlayers = useMemo(() => {
    const q = pQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q)
    );
  }, [players, pQuery]);

  const analyticsTournaments = useMemo(() => {
    if (analyticsOwnerFilter === 'all') return tournaments;
    return tournaments.filter((t) => getTournamentOwner(t) === analyticsOwnerFilter);
  }, [tournaments, analyticsOwnerFilter]);

  const fullAnalytics = useMemo(
    () => computeFullPlayerAnalytics(analyticsTournaments, {}),
    [analyticsTournaments]
  );

  const demographics = useMemo(() => {
    const genderCounts = { male: 0, female: 0, other: 0, unspecified: 0 };
    const ageBuckets = { '<20': 0, '20-29': 0, '30-39': 0, '40+': 0, 'N/A': 0 };
    for (const p of players) {
      if (p.gender === 'male') genderCounts.male += 1;
      else if (p.gender === 'female') genderCounts.female += 1;
      else if (p.gender === 'other') genderCounts.other += 1;
      else genderCounts.unspecified += 1;

      const age = calcAge(p.date_of_birth);
      if (age === null) ageBuckets['N/A'] += 1;
      else if (age < 20) ageBuckets['<20'] += 1;
      else if (age < 30) ageBuckets['20-29'] += 1;
      else if (age < 40) ageBuckets['30-39'] += 1;
      else ageBuckets['40+'] += 1;
    }
    return { genderCounts, ageBuckets };
  }, [players]);

  const handleExportPlayersExcel = () => {
    haptic();
    const rows = filteredPlayers.map((p) => ({
      Name: p.name,
      Username: `@${p.username}`,
      Email: p.email,
      Phone: p.phone || '',
      Gender: fmtGender(p.gender, false),
      DateOfBirth: p.date_of_birth || '',
      Age: calcAge(p.date_of_birth) ?? '',
      Visibility: p.is_public ? 'Public' : 'Private',
      Bio: p.bio || '',
      Joined: new Date(p.created_at).toLocaleDateString('en-CA'),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Registered Players');
    XLSX.writeFile(wb, `mcpadel-players-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    haptic();
    setSending(true);
    setAnnNotice('');
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: annTitle,
          body: annBody,
          target: annTarget,
          tournamentId: annTarget === 'tournament' ? annTournamentId : undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setAnnNotice(
          isId
            ? `Berhasil dikirim ke ${data.sentCount} player.`
            : `Sent to ${data.sentCount} player(s).`
        );
        setAnnTitle('');
        setAnnBody('');
      } else {
        setAnnNotice(data?.error || 'Failed to send announcement.');
      }
    } finally {
      setSending(false);
    }
  };

  if (!hydrated || !isAuthenticated || !isAdmin) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] mc-net-pattern">
        <div className="h-12 w-12 rounded-full border-4 border-[var(--gold)] border-t-[var(--primary)] animate-spin" />
      </div>
    );
  }

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: isId ? 'Ringkasan' : 'Overview', icon: LayoutDashboard },
    { id: 'tournaments', label: isId ? 'Turnamen' : 'Tournaments', icon: Trophy },
    { id: 'players', label: isId ? 'Player' : 'Players', icon: Users },
    { id: 'analytics', label: isId ? 'Analitik' : 'Analytics', icon: BarChart3 },
    { id: 'announcements', label: isId ? 'Pengumuman' : 'Announcements', icon: Megaphone },
  ];

  const renderSidebarContent = (onSelect?: () => void) => (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpeg"
              alt="MC Padel"
              className="h-10 w-10 rounded-full object-cover ring-2 ring-[var(--gold)]"
            />
            <div className="leading-tight">
              <span className="block font-display text-base font-extrabold text-[var(--primary)]">
                MC Padel
              </span>
              <span className="inline-block rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[9px] font-extrabold uppercase text-[var(--primary)]">
                Admin Panel
              </span>
            </div>
          </div>
          {onSelect && (
            <button
              type="button"
              onClick={onSelect}
              aria-label="Close sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  haptic();
                  setTab(item.id);
                  onSelect?.();
                }}
                className={`flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                  active
                    ? 'bg-[var(--primary)] text-[#F7F2E7] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-[var(--border-warm)] pt-4">
        <Link
          href="/create-tournament"
          onClick={() => onSelect?.()}
          className="flex w-full items-center justify-center rounded-2xl bg-[var(--gold-soft)] border border-[var(--gold)]/60 py-2.5 text-xs font-extrabold text-[var(--primary)]"
        >
          + {isId ? 'Buat Turnamen' : 'Create Tournament'}
        </Link>
        <button
          type="button"
          onClick={() => {
            logout();
            router.replace('/');
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] py-2.5 text-xs font-bold text-[var(--danger)]"
        >
          <LogOut className="h-3.5 w-3.5" />
          {isId ? 'Keluar' : 'Logout'}
        </button>
      </div>
    </div>
  );

  const sortedAnalyticsPlayers = [...fullAnalytics.players]
    .sort((a, b) => b.sessions - a.sessions || b.matches - a.matches)
    .filter((p) => p.name.toLowerCase().includes(analyticsPlayerQuery.trim().toLowerCase()));

  const formatItems = Object.entries(fullAnalytics.formats).sort((a, b) => b[1] - a[1]);
  const venueItems = Object.entries(fullAnalytics.locations).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const courtItems = Object.entries(fullAnalytics.courts).sort((a, b) => b[1].matches - a[1].matches).slice(0, 12);

  return (
    <div className="min-h-dvh w-full bg-[var(--bg-page)] text-[var(--text-primary)] mc-net-pattern lg:flex">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:border-r lg:border-[var(--border-warm)] lg:bg-[var(--bg-surface)] lg:sticky lg:top-0 lg:h-dvh">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Left Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 min-w-0">
        {/* Mobile Top Bar with Hamburger */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[var(--border-warm)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                haptic();
                setMobileMenuOpen(true);
              }}
              aria-label="Open menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-display text-base font-extrabold text-[var(--primary)] truncate">
              {navItems.find((n) => n.id === tab)?.label}
            </span>
          </div>
          <img
            src="/logo.jpeg"
            alt="MC Padel"
            className="h-8 w-8 rounded-full object-cover ring-2 ring-[var(--gold)]"
          />
        </header>

        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8 space-y-5">
          <div className="hidden lg:block">
            <h1 className="font-display text-2xl font-extrabold text-[var(--primary)]">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">MC Padel Community Admin &bull; @admin</p>
          </div>

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Player Terdaftar' : 'Registered Players'}
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-[var(--primary)]">
                    {loading ? '—' : players.length}
                  </p>
                </div>
                <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Total Turnamen' : 'Total Tournaments'}
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-[var(--primary)]">
                    {tournaments.length}
                  </p>
                </div>
                <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Host Aktif' : 'Active Hosts'}
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-[var(--primary)]">
                    {dynamicOwners.length}
                  </p>
                </div>
                <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Pengunjung (30h)' : 'Visitors (30d)'}
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-[var(--gold)]">
                    {visits?.totals?.uniq_30d ?? '—'}
                  </p>
                </div>
              </div>

              {/* Dynamic Host Breakdown Table (scalable for many hosts) */}
              <div className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
                <div className="border-b border-[var(--border-warm)] px-5 py-3.5">
                  <h2 className="font-display text-sm font-bold text-[var(--primary)]">
                    {isId ? 'Ringkasan per Host' : 'Breakdown by Host'}
                  </h2>
                </div>
                <div className="divide-y divide-[var(--border-warm)]/60 max-h-72 overflow-y-auto">
                  {dynamicOwners.map((owner) => (
                    <div
                      key={owner}
                      className="flex items-center justify-between px-5 py-3 text-xs"
                    >
                      <span className="font-bold text-[var(--primary)]">@{owner}</span>
                      <span className="rounded-full bg-[var(--bg-surface-soft)] px-2.5 py-0.5 font-extrabold text-[var(--text-primary)]">
                        {ownerCounts[owner] || 0} {isId ? 'turnamen' : 'tournaments'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TOURNAMENTS TAB */}
          {tab === 'tournaments' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={tQuery}
                    onChange={(e) => setTQuery(e.target.value)}
                    placeholder={isId ? 'Cari nama turnamen...' : 'Search tournament...'}
                    className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] pl-9 pr-4 py-2 text-sm outline-none"
                  />
                </div>

                <select
                  value={ownerFilter}
                  onChange={(e) => setOwnerFilter(e.target.value)}
                  className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--primary)] outline-none sm:w-52"
                >
                  <option value="all">
                    {isId ? `Semua Host (${tournaments.length})` : `All Hosts (${tournaments.length})`}
                  </option>
                  {dynamicOwners.map((o) => (
                    <option key={o} value={o}>
                      @{o} ({ownerCounts[o] || 0})
                    </option>
                  ))}
                </select>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="border-b border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[10px] font-extrabold uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3">{isId ? 'Turnamen' : 'Tournament'}</th>
                      <th className="px-4 py-3">Host</th>
                      <th className="px-4 py-3">Format</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">{isId ? 'Peserta' : 'Players'}</th>
                      <th className="px-4 py-3 text-right">{isId ? 'Aksi' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-warm)]/60">
                    {filteredTournaments.map((t) => (
                      <tr key={t.id} className="hover:bg-[var(--bg-surface-soft)]/60">
                        <td className="px-4 py-3 font-bold">{t.name}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 font-bold text-[var(--primary)]">
                            @{getTournamentOwner(t)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">
                          {getFormatDef(t.format).name}
                        </td>
                        <td className="px-4 py-3 uppercase font-bold">
                          <span
                            className={
                              t.status === 'active'
                                ? 'text-[var(--success)]'
                                : 'text-[var(--text-muted)]'
                            }
                          >
                            {t.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold">{t.participants.length}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/tournament/${t.id}`}
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-warm)] px-2.5 py-1 font-bold text-[var(--primary)]"
                            >
                              <ExternalLink className="h-3 w-3" /> Open
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Delete "${t.name}"?`)) deleteTournament(t.id);
                              }}
                              className="rounded-full border border-[var(--border-warm)] p-1.5 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="space-y-2.5 md:hidden">
                {filteredTournaments.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3.5 space-y-2 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold truncate">{t.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          @{getTournamentOwner(t)} · {getFormatDef(t.format).name} ·{' '}
                          {t.participants.length} {isId ? 'peserta' : 'players'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                          t.status === 'active'
                            ? 'bg-[var(--success-soft)] text-[var(--success)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-2 border-t border-[var(--border-warm)]/60 pt-2">
                      <Link
                        href={`/tournament/${t.id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-[11px] font-bold text-[var(--primary)]"
                      >
                        <ExternalLink className="h-3 w-3" /> Open
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${t.name}"?`)) deleteTournament(t.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--danger)]"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PLAYERS TAB (Full details + Excel Export + Desktop Table & Mobile Cards) */}
          {tab === 'players' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={pQuery}
                    onChange={(e) => setPQuery(e.target.value)}
                    placeholder={isId ? 'Cari nama / @username / email / HP...' : 'Search players...'}
                    className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] pl-9 pr-4 py-2 text-sm outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportPlayersExcel}
                  disabled={filteredPlayers.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--primary)] px-4 py-2 text-xs font-extrabold text-[#F7F2E7] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--gold)]" />
                  Export Excel (.xlsx)
                </button>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
                <table className="w-full min-w-[860px] text-left text-xs">
                  <thead className="border-b border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[10px] font-extrabold uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3">Player</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">{isId ? 'No. HP' : 'Phone'}</th>
                      <th className="px-4 py-3">Gender</th>
                      <th className="px-4 py-3">{isId ? 'Tgl Lahir (Umur)' : 'DOB (Age)'}</th>
                      <th className="px-4 py-3">{isId ? 'Profil' : 'Status'}</th>
                      <th className="px-4 py-3">{isId ? 'Gabung' : 'Joined'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-warm)]/60">
                    {filteredPlayers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-muted)]">
                          {isId ? 'Belum ada player terdaftar.' : 'No registered players yet.'}
                        </td>
                      </tr>
                    ) : (
                      filteredPlayers.map((p) => {
                        const age = calcAge(p.date_of_birth);
                        return (
                          <tr key={p.id} className="hover:bg-[var(--bg-surface-soft)]/50">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => setLightboxPlayer(p)}
                                  className="shrink-0 rounded-full hover:opacity-85 transition"
                                >
                                  {p.avatar_url ? (
                                    <img
                                      src={p.avatar_url}
                                      alt={p.name}
                                      className="h-8 w-8 rounded-full object-cover ring-1 ring-[var(--gold)]"
                                    />
                                  ) : (
                                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary-soft)] font-extrabold text-[var(--primary)]">
                                      {p.name.slice(0, 1).toUpperCase()}
                                    </span>
                                  )}
                                </button>
                                <div className="min-w-0">
                                  <p className="font-bold">{p.name}</p>
                                  <Link
                                    href={`/p/${p.username}`}
                                    className="text-[11px] font-semibold text-[var(--primary)] hover:underline"
                                  >
                                    @{p.username}
                                  </Link>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">{p.email}</td>
                            <td className="px-4 py-3 font-medium">{p.phone || '-'}</td>
                            <td className="px-4 py-3">{fmtGender(p.gender, isId)}</td>
                            <td className="px-4 py-3">
                              {p.date_of_birth
                                ? `${p.date_of_birth}${age !== null ? ` (${age})` : ''}`
                                : '-'}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  p.is_public
                                    ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                                }`}
                              >
                                {p.is_public ? 'Public' : 'Private'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[var(--text-muted)]">
                              {new Date(p.created_at).toLocaleDateString('id-ID')}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Friendly Player Cards */}
              <div className="space-y-2.5 md:hidden">
                {filteredPlayers.length === 0 ? (
                  <p className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                    {isId ? 'Belum ada player terdaftar.' : 'No registered players yet.'}
                  </p>
                ) : (
                  filteredPlayers.map((p) => {
                    const age = calcAge(p.date_of_birth);
                    return (
                      <div
                        key={p.id}
                        className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3.5 space-y-2.5 shadow-xs text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => setLightboxPlayer(p)}
                              className="shrink-0 rounded-full"
                            >
                              {p.avatar_url ? (
                                <img
                                  src={p.avatar_url}
                                  alt={p.name}
                                  className="h-10 w-10 rounded-full object-cover ring-2 ring-[var(--gold)]"
                                />
                              ) : (
                                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary-soft)] font-extrabold text-[var(--primary)]">
                                  {p.name.slice(0, 1).toUpperCase()}
                                </span>
                              )}
                            </button>
                            <div className="min-w-0">
                              <p className="font-display text-sm font-bold truncate">{p.name}</p>
                              <Link
                                href={`/p/${p.username}`}
                                className="text-[11px] font-semibold text-[var(--primary)]"
                              >
                                @{p.username}
                              </Link>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                              p.is_public
                                ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                            }`}
                          >
                            {p.is_public ? 'Public' : 'Private'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--bg-surface-soft)] p-2.5 text-[11px]">
                          <span className="truncate col-span-2 text-[var(--text-secondary)]">
                            <b>Email:</b> {p.email}
                          </span>
                          <span>
                            <b>HP:</b> {p.phone || '-'}
                          </span>
                          <span>
                            <b>Gender:</b> {fmtGender(p.gender, isId)}
                          </span>
                          <span className="col-span-2">
                            <b>{isId ? 'Lahir' : 'DOB'}:</b>{' '}
                            {p.date_of_birth
                              ? `${p.date_of_birth}${age !== null ? ` (${age} thn)` : ''}`
                              : '-'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ANALYTICS TAB (Embedded full stats: Website + Demographics + Players + Courts + Storage) */}
          {tab === 'analytics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-elevated)] p-1 sm:grid-cols-4">
                {(
                  [
                    { id: 'website', label: isId ? 'Website & Demo' : 'Web & Demo' },
                    { id: 'players', label: isId ? 'Pemain' : 'Players' },
                    { id: 'courts', label: isId ? 'Lapangan' : 'Courts' },
                    { id: 'storage', label: 'Storage' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setAnalyticsTab(st.id)}
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      analyticsTab === st.id
                        ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {analyticsTab === 'website' && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 shadow-xs">
                    <h2 className="font-display text-sm font-bold text-[var(--primary)]">
                      {isId ? 'Pengunjung Website' : 'Website Visitors'}
                    </h2>
                    <div className="grid grid-cols-2 gap-2 text-center">
                      {[
                        { l: isId ? 'Unik Total' : 'Unique Total', v: visits?.totals?.uniq ?? 0 },
                        { l: 'Total Views', v: visits?.totals?.views ?? 0 },
                        { l: isId ? 'Unik 24j' : 'Unique 24h', v: visits?.totals?.uniq_1d ?? 0 },
                        { l: isId ? 'Unik 30h' : 'Unique 30d', v: visits?.totals?.uniq_30d ?? 0 },
                      ].map((c) => (
                        <div key={c.l} className="rounded-2xl bg-[var(--bg-surface-soft)] p-3">
                          <p className="font-display text-xl font-extrabold text-[var(--primary)]">
                            {c.v}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">{c.l}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 shadow-xs">
                    <h2 className="font-display text-sm font-bold text-[var(--primary)]">
                      {isId ? 'Demografi Player Terdaftar' : 'Player Demographics'}
                    </h2>
                    <div className="space-y-2 text-xs">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-[var(--bg-surface-soft)] p-2">
                          <p className="font-display text-lg font-extrabold text-[var(--primary)]">
                            {demographics.genderCounts.male}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {isId ? 'Laki-laki' : 'Male'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[var(--bg-surface-soft)] p-2">
                          <p className="font-display text-lg font-extrabold text-[var(--primary)]">
                            {demographics.genderCounts.female}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {isId ? 'Perempuan' : 'Female'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[var(--bg-surface-soft)] p-2">
                          <p className="font-display text-lg font-extrabold text-[var(--text-muted)]">
                            {demographics.genderCounts.other + demographics.genderCounts.unspecified}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">N/A</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {Object.entries(demographics.ageBuckets).map(([bucket, count]) => (
                          <span
                            key={bucket}
                            className="rounded-full bg-[var(--gold-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary)]"
                          >
                            {bucket}: {count}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {(analyticsTab === 'players' || analyticsTab === 'courts') && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={analyticsOwnerFilter}
                    onChange={(e) => setAnalyticsOwnerFilter(e.target.value)}
                    className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--primary)] outline-none"
                  >
                    <option value="all">
                      {isId ? 'Semua Host' : 'All Hosts'} ({tournaments.length})
                    </option>
                    {dynamicOwners.map((o) => (
                      <option key={o} value={o}>
                        @{o} ({ownerCounts[o] || 0})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {analyticsTab === 'players' && (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={analyticsPlayerQuery}
                    onChange={(e) => setAnalyticsPlayerQuery(e.target.value)}
                    placeholder={isId ? 'Cari nama pemain di turnamen...' : 'Search tournament player...'}
                    className="w-full max-w-sm rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-4 py-2 text-xs outline-none"
                  />
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] divide-y divide-[var(--border-warm)]/60 overflow-hidden shadow-xs">
                    {sortedAnalyticsPlayers.slice(0, 30).map((p) => (
                      <div key={p.name} className="flex items-center justify-between px-4 py-2.5 text-xs">
                        <span className="font-bold truncate">{p.name}</span>
                        <span className="shrink-0 text-[var(--text-secondary)]">
                          <b className="text-[var(--primary)]">{p.sessions}</b> sesi · {p.wins}W-{p.matches - p.wins}L
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analyticsTab === 'courts' && (
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-2 shadow-xs">
                    <h3 className="font-display text-sm font-bold text-[var(--primary)]">Formats</h3>
                    {formatItems.map(([k, v]) => (
                      <div key={k} className="flex justify-between text-xs">
                        <span className="capitalize truncate">{k.replace(/_/g, ' ')}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-2 shadow-xs">
                    <h3 className="font-display text-sm font-bold text-[var(--primary)]">Venues</h3>
                    {venueItems.map(([k, v]) => (
                      <div key={k} className="flex justify-between text-xs gap-2">
                        <span className="truncate">{k}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-2 shadow-xs">
                    <h3 className="font-display text-sm font-bold text-[var(--primary)]">Courts</h3>
                    {courtItems.map(([k, v]) => (
                      <div key={k} className="flex justify-between text-xs gap-2">
                        <span className="truncate">{k}</span>
                        <b>{v.matches}</b>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analyticsTab === 'storage' && (
                <div className="grid gap-4 md:grid-cols-2">
                  {[
                    {
                      label: 'Vercel Blob (Photos)',
                      used: storage?.blob?.usedBytes || 0,
                      limit: storage?.blob?.limitBytes || 1,
                      sub: `${storage?.blob?.fileCount || 0} files`,
                    },
                    {
                      label: 'Neon Postgres (Database)',
                      used: storage?.database?.usedBytes || 0,
                      limit: storage?.database?.limitBytes || 1,
                      sub: `${storage?.database?.tournamentCount || 0} tournaments`,
                    },
                  ].map((item) => {
                    const pct = Math.min(100, (item.used / item.limit) * 100);
                    return (
                      <div
                        key={item.label}
                        className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-2.5 shadow-xs"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 font-bold">
                            <HardDrive className="h-4 w-4 text-[var(--primary)]" />
                            {item.label}
                          </span>
                          <span className="font-extrabold text-[var(--primary)]">
                            {fmtBytes(item.used)} / {fmtBytes(item.limit)}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--gold)]"
                            style={{ width: `${Math.max(2, pct)}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {item.sub} · {pct.toFixed(1)}%
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ANNOUNCEMENTS TAB */}
          {tab === 'announcements' && (
            <form
              onSubmit={handleSendAnnouncement}
              className="max-w-xl rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-xs"
            >
              {annNotice && (
                <p className="rounded-xl bg-[var(--success-soft)] px-3 py-2 text-xs font-bold text-[var(--success)]">
                  {annNotice}
                </p>
              )}
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  Target
                </label>
                <select
                  value={annTarget}
                  onChange={(e) => setAnnTarget(e.target.value as 'all_players' | 'tournament')}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                >
                  <option value="all_players">
                    {isId ? 'Semua Player Terdaftar' : 'All Registered Players'}
                  </option>
                  <option value="tournament">
                    {isId ? 'Player di Turnamen Tertentu' : 'Specific Tournament Players'}
                  </option>
                </select>
              </div>

              {annTarget === 'tournament' && (
                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Turnamen' : 'Tournament'}
                  </label>
                  <select
                    required
                    value={annTournamentId}
                    onChange={(e) => setAnnTournamentId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                  >
                    <option value="">{isId ? 'Pilih...' : 'Choose...'}</option>
                    {tournaments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Judul' : 'Title'}
                </label>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Pesan' : 'Message'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-6 py-3 text-xs font-extrabold text-[#F7F2E7] disabled:opacity-60"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 text-[var(--gold)]" />
                )}
                {isId ? 'Kirim Pengumuman' : 'Send Announcement'}
              </button>
            </form>
          )}
        </main>
      </div>

      {lightboxPlayer && (
        <AvatarLightbox
          src={lightboxPlayer.avatar_url}
          name={lightboxPlayer.name}
          username={lightboxPlayer.username}
          onClose={() => setLightboxPlayer(null)}
        />
      )}
    </div>
  );
}
