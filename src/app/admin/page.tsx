'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  ExternalLink,
  HardDrive,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Search,
  Send,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { ALL_OWNER_ACCOUNTS, getTournamentOwner } from '@/lib/accounts';
import { getFormatDef } from '@/lib/matchmaker';

type AdminTab = 'overview' | 'tournaments' | 'players' | 'announcements' | 'analytics';

interface RegisteredPlayerRow {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar_url: string | null;
  is_public: boolean;
  gender: string | null;
  created_at: string;
}

interface StorageSummary {
  blob?: { usedBytes: number; limitBytes: number; fileCount: number };
  database?: { usedBytes: number; limitBytes: number; tournamentCount: number };
}

interface VisitSummary {
  totals?: { uniq: number; views: number; uniq_1d: number; uniq_30d: number };
}

function fmtBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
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
  const [players, setPlayers] = useState<RegisteredPlayerRow[]>([]);
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  const [visits, setVisits] = useState<VisitSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [tQuery, setTQuery] = useState('');
  const [pQuery, setPQuery] = useState('');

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
        if (st) setStorage(st);
        if (vi) setVisits(vi);
      })
      .finally(() => setLoading(false));
  }, [hydrated, isAdmin]);

  const ownerCounts = useMemo(() => {
    const counts: Record<string, number> = { all: tournaments.length };
    for (const acc of ALL_OWNER_ACCOUNTS) counts[acc] = 0;
    for (const t of tournaments) {
      const o = getTournamentOwner(t);
      counts[o] = (counts[o] || 0) + 1;
    }
    return counts;
  }, [tournaments]);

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
        p.email.toLowerCase().includes(q)
    );
  }, [players, pQuery]);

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

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: isId ? 'Ringkasan' : 'Overview', icon: LayoutDashboard },
    { id: 'tournaments', label: isId ? 'Turnamen' : 'Tournaments', icon: Trophy },
    { id: 'players', label: isId ? 'Player' : 'Players', icon: Users },
    { id: 'announcements', label: isId ? 'Pengumuman' : 'Announcements', icon: Megaphone },
    { id: 'analytics', label: isId ? 'Analitik & Storage' : 'Analytics & Storage', icon: BarChart3 },
  ];

  return (
    <div className="min-h-dvh w-full bg-[var(--bg-page)] text-[var(--text-primary)] mc-net-pattern lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border-warm)] lg:bg-[var(--bg-surface)] lg:sticky lg:top-0 lg:h-dvh p-5 justify-between">
        <div className="space-y-6">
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
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-warm)] bg-[var(--bg-surface)]/95 backdrop-blur-md lg:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            <div className="flex items-center gap-2">
              <img
                src="/logo.jpeg"
                alt="MC Padel"
                className="h-8 w-8 rounded-full object-cover ring-2 ring-[var(--gold)]"
              />
              <span className="font-display text-base font-extrabold text-[var(--primary)]">
                Admin Panel
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                router.replace('/');
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--danger)]"
            >
              <LogOut className="h-3 w-3" />
              {isId ? 'Keluar' : 'Logout'}
            </button>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-4 pb-2.5">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[var(--primary)] text-[#F7F2E7]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>

        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[var(--primary)]">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                MC Padel Community Admin &bull; @admin
              </p>
            </div>
            <Link
              href="/profile/stats"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)]/60 bg-[var(--gold-soft)] px-3.5 py-1.5 text-xs font-bold text-[var(--primary)]"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {isId ? 'Statistik Lengkap' : 'Full Statistics'}
            </Link>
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
                    {isId ? 'Pengunjung (30h)' : 'Visitors (30d)'}
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-[var(--primary)]">
                    {visits?.totals?.uniq_30d ?? '—'}
                  </p>
                </div>
                <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    Blob Storage
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[var(--gold)]">
                    {storage?.blob ? fmtBytes(storage.blob.usedBytes) : '—'}
                  </p>
                </div>
              </div>

              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 shadow-xs">
                <h2 className="font-display text-base font-bold text-[var(--primary)]">
                  {isId ? 'Distribusi Turnamen per Akun' : 'Tournaments by Account'}
                </h2>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {ALL_OWNER_ACCOUNTS.map((acc) => (
                    <div
                      key={acc}
                      className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 text-center"
                    >
                      <p className="text-xs font-extrabold text-[var(--primary)]">@{acc}</p>
                      <p className="mt-1 font-display text-2xl font-extrabold">
                        {ownerCounts[acc] || 0}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TOURNAMENTS TAB */}
          {tab === 'tournaments' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', ...ALL_OWNER_ACCOUNTS] as const).map((owner) => (
                  <button
                    key={owner}
                    type="button"
                    onClick={() => setOwnerFilter(owner)}
                    className={`rounded-full border px-3 py-1 text-xs font-bold ${
                      ownerFilter === owner
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7]'
                        : 'border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {owner === 'all' ? (isId ? 'Semua' : 'All') : `@${owner}`} (
                    {ownerCounts[owner] || 0})
                  </button>
                ))}
              </div>

              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={tQuery}
                  onChange={(e) => setTQuery(e.target.value)}
                  placeholder={isId ? 'Cari nama turnamen...' : 'Search tournament...'}
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] pl-9 pr-4 py-2 text-sm outline-none"
                />
              </div>

              <div className="overflow-x-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="border-b border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[10px] font-extrabold uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3">{isId ? 'Turnamen' : 'Tournament'}</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3">Format</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">{isId ? 'Peserta' : 'Players'}</th>
                      <th className="px-4 py-3 text-right">{isId ? 'Aksi' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-warm)]/60">
                    {filteredTournaments.map((t) => (
                      <tr key={t.id} className="hover:bg-[var(--bg-surface-soft)]/60">
                        <td className="px-4 py-3 font-bold text-[var(--text-primary)]">{t.name}</td>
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
                              <ExternalLink className="h-3 w-3" />
                              Open
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Delete "${t.name}"?`)) {
                                  deleteTournament(t.id);
                                }
                              }}
                              className="inline-flex items-center justify-center rounded-full border border-[var(--border-warm)] p-1.5 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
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
            </div>
          )}

          {/* PLAYERS TAB */}
          {tab === 'players' && (
            <div className="space-y-4">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={pQuery}
                  onChange={(e) => setPQuery(e.target.value)}
                  placeholder={isId ? 'Cari player / email / @username...' : 'Search player...'}
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] pl-9 pr-4 py-2 text-sm outline-none"
                />
              </div>

              <div className="overflow-x-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="border-b border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[10px] font-extrabold uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3">{isId ? 'Nama' : 'Name'}</th>
                      <th className="px-4 py-3">Username</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">{isId ? 'Profil' : 'Visibility'}</th>
                      <th className="px-4 py-3">{isId ? 'Bergabung' : 'Joined'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-warm)]/60">
                    {filteredPlayers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-[var(--text-muted)]"
                        >
                          {isId ? 'Belum ada player terdaftar.' : 'No registered players yet.'}
                        </td>
                      </tr>
                    ) : (
                      filteredPlayers.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-bold">{p.name}</td>
                          <td className="px-4 py-3">
                            <Link
                              href={`/p/${p.username}`}
                              className="font-bold text-[var(--primary)] hover:underline"
                            >
                              @{p.username}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">{p.email}</td>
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
                      ))
                    )}
                  </tbody>
                </table>
              </div>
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

          {/* ANALYTICS & STORAGE TAB */}
          {tab === 'analytics' && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 shadow-xs">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-[var(--primary)]">
                  <BarChart3 className="h-4 w-4 text-[var(--gold)]" />
                  {isId ? 'Ringkasan Pengunjung' : 'Visitor Summary'}
                </h2>
                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <div className="rounded-2xl bg-[var(--bg-surface-soft)] p-3">
                    <p className="font-display text-2xl font-extrabold text-[var(--primary)]">
                      {visits?.totals?.uniq ?? '—'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">Unique Visitors</p>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-surface-soft)] p-3">
                    <p className="font-display text-2xl font-extrabold text-[var(--primary)]">
                      {visits?.totals?.views ?? '—'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">Total Views</p>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 shadow-xs">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-[var(--primary)]">
                  <HardDrive className="h-4 w-4 text-[var(--gold)]" />
                  Storage Usage
                </h2>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-soft)] px-3 py-2.5">
                    <span className="font-bold">Vercel Blob</span>
                    <span className="font-extrabold text-[var(--primary)]">
                      {storage?.blob
                        ? `${fmtBytes(storage.blob.usedBytes)} / ${fmtBytes(storage.blob.limitBytes)}`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-soft)] px-3 py-2.5">
                    <span className="font-bold">Neon Postgres</span>
                    <span className="font-extrabold text-[var(--primary)]">
                      {storage?.database
                        ? `${fmtBytes(storage.database.usedBytes)} / ${fmtBytes(storage.database.limitBytes)}`
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
