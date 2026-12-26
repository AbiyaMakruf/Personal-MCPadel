'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowDownUp,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ChevronUp,
  Copy,
  Filter,
  Flag,
  Layers,
  MapPin,
  MoreVertical,
  Plus,
  Search,
  Square,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import LandingPage from '@/components/LandingPage';
import SelectField from '@/components/SelectField';
import { useApp } from '@/context/AppContext';
import { ALL_OWNER_ACCOUNTS, getTournamentOwner } from '@/lib/accounts';
import { FORMAT_DEFINITIONS, Tournament } from '@/types/tournament';
import { getFormatDef } from '@/lib/matchmaker';

type HomeSortBy = 'date_desc' | 'date_asc' | 'updated_desc' | 'name_asc' | 'players_desc' | 'off';
type HomeGroupBy = 'month' | 'format' | 'location' | 'status' | 'off';

const VALID_SORT_OPTIONS: HomeSortBy[] = [
  'date_desc',
  'date_asc',
  'updated_desc',
  'name_asc',
  'players_desc',
  'off',
];
const VALID_GROUP_OPTIONS: HomeGroupBy[] = ['month', 'format', 'location', 'status', 'off'];
const HOME_SORT_STORAGE_KEY = 'mcpadel_home_sort';
const HOME_GROUP_STORAGE_KEY = 'mcpadel_home_group';

export default function HomePage() {
  const router = useRouter();
  const {
    tournaments,
    hydrated,
    settings,
    deleteTournament,
    deleteTournaments,
    finishTournaments,
    duplicateTournament,
    haptic,
    currentAccount,
    isAuthenticated,
    isAdmin,
    isDemo,
    isPlayer,
  } = useApp();
  const isId = settings.language === 'id';

  useEffect(() => {
    if (hydrated && isAuthenticated && isPlayer) {
      router.replace('/player');
    } else if (hydrated && isAuthenticated && isAdmin) {
      router.replace('/admin');
    }
  }, [hydrated, isAuthenticated, isPlayer, isAdmin, router]);

  const [statusTab, setStatusTab] = useState<'all' | 'active' | 'past'>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [formatFilter, setFormatFilter] = useState<string>('all');
  const [nameQuery, setNameQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tournament | null>(null);
  const [duplicateTarget, setDuplicateTarget] = useState<Tournament | null>(null);
  const [duplicateName, setDuplicateName] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [showBulkFinishConfirm, setShowBulkFinishConfirm] = useState(false);
  const [sortBy, setSortBy] = useState<HomeSortBy>('date_desc');
  const [groupBy, setGroupBy] = useState<HomeGroupBy>('month');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const savedSort = window.localStorage.getItem(HOME_SORT_STORAGE_KEY) as HomeSortBy | null;
      if (savedSort && VALID_SORT_OPTIONS.includes(savedSort)) {
        setSortBy(savedSort);
      }
      const savedGroup = window.localStorage.getItem(HOME_GROUP_STORAGE_KEY) as HomeGroupBy | null;
      if (savedGroup && VALID_GROUP_OPTIONS.includes(savedGroup)) {
        setGroupBy(savedGroup);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSortChange = (next: HomeSortBy) => {
    haptic();
    setSortBy(next);
    try {
      window.localStorage.setItem(HOME_SORT_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const handleGroupChange = (next: HomeGroupBy) => {
    haptic();
    setGroupBy(next);
    setCollapsedGroups({});
    try {
      window.localStorage.setItem(HOME_GROUP_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const ownerCounts = useMemo(() => {
    const counts: Record<string, number> = { all: tournaments.length };
    for (const acc of ALL_OWNER_ACCOUNTS) counts[acc] = 0;
    for (const t of tournaments) {
      const owner = getTournamentOwner(t);
      counts[owner] = (counts[owner] || 0) + 1;
    }
    return counts;
  }, [tournaments]);

  const filteredTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      if (isAdmin && ownerFilter !== 'all' && getTournamentOwner(t) !== ownerFilter) return false;
      if (statusTab === 'active' && t.status !== 'active') return false;
      if (statusTab === 'past' && t.status !== 'finished') return false;
      if (formatFilter !== 'all' && t.format !== formatFilter) return false;
      if (nameQuery.trim() && !t.name.toLowerCase().includes(nameQuery.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [tournaments, isAdmin, ownerFilter, statusTab, formatFilter, nameQuery]);

  const sortedTournaments = useMemo(() => {
    if (sortBy === 'off') return filteredTournaments;
    const copy = [...filteredTournaments];
    const safeTime = (iso: string | undefined) => {
      if (!iso) return NaN;
      return new Date(iso).getTime();
    };
    copy.sort((a, b) => {
      if (sortBy === 'date_desc' || sortBy === 'date_asc') {
        const ta = safeTime(a.date);
        const tb = safeTime(b.date);
        const validA = !Number.isNaN(ta);
        const validB = !Number.isNaN(tb);
        if (!validA && !validB) return 0;
        if (!validA) return 1;
        if (!validB) return -1;
        return sortBy === 'date_desc' ? tb - ta : ta - tb;
      }
      if (sortBy === 'updated_desc') {
        const ta = safeTime(a.updatedAt || a.createdAt || a.date);
        const tb = safeTime(b.updatedAt || b.createdAt || b.date);
        const validA = !Number.isNaN(ta);
        const validB = !Number.isNaN(tb);
        if (!validA && !validB) return 0;
        if (!validA) return 1;
        if (!validB) return -1;
        return tb - ta;
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'players_desc') {
        const diff = b.participants.length - a.participants.length;
        if (diff !== 0) return diff;
        const ta = safeTime(a.date);
        const tb = safeTime(b.date);
        if (!Number.isNaN(ta) && !Number.isNaN(tb)) return tb - ta;
        return 0;
      }
      return 0;
    });
    return copy;
  }, [filteredTournaments, sortBy]);

  const filteredIds = useMemo(
    () => sortedTournaments.map((t) => t.id),
    [sortedTournaments]
  );
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectId = (id: string) => {
    haptic();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    haptic();
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredIds);
    }
  };

  const groupedSections = useMemo(() => {
    if (groupBy === 'off') {
      return sortedTournaments.length > 0
        ? [{ key: '__all__', label: '', items: sortedTournaments }]
        : [];
    }

    const map = new Map<string, { key: string; label: string; items: Tournament[] }>();
    for (const t of sortedTournaments) {
      let key = '';
      let label = '';

      if (groupBy === 'month') {
        const d = new Date(t.date);
        if (Number.isNaN(d.getTime())) {
          key = '__recent__';
          label = isId ? 'Terbaru' : 'Recent';
        } else {
          key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          label = d.toLocaleDateString(isId ? 'id-ID' : 'en-US', {
            month: 'long',
            year: 'numeric',
          });
        }
      } else if (groupBy === 'format') {
        key = t.format;
        label = getFormatDef(t.format).name;
      } else if (groupBy === 'location') {
        const loc = (t.location || '').trim();
        key = loc ? loc.toLowerCase() : '__no_loc__';
        label = loc || (isId ? 'Tanpa Lokasi' : 'No Location');
      } else if (groupBy === 'status') {
        key = t.status;
        label =
          t.status === 'active'
            ? isId
              ? 'Aktif'
              : 'Active'
            : isId
            ? 'Selesai'
            : 'Finished';
      }

      if (!map.has(key)) {
        map.set(key, { key, label, items: [] });
      }
      map.get(key)!.items.push(t);
    }
    return Array.from(map.values());
  }, [sortedTournaments, groupBy, isId]);

  const allGroupsCollapsed =
    groupBy !== 'off' &&
    groupedSections.length > 0 &&
    groupedSections.every((g) => Boolean(collapsedGroups[g.key]));

  const toggleAllGroups = () => {
    haptic();
    if (allGroupsCollapsed) {
      setCollapsedGroups({});
    } else {
      const next: Record<string, boolean> = {};
      for (const g of groupedSections) {
        next[g.key] = true;
      }
      setCollapsedGroups(next);
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] mc-net-pattern">
        <div className="h-12 w-12 rounded-full border-4 border-[var(--gold)] border-t-[var(--primary)] animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  if (isPlayer) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] mc-net-pattern">
        <div className="h-12 w-12 rounded-full border-4 border-[var(--gold)] border-t-[var(--primary)] animate-spin" />
      </div>
    );
  }

  return (
    <AppShell>
      {/* Hero / Filter Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="grid flex-1 grid-cols-3 gap-1 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-1">
            {(
              [
                { id: 'all', label: isId ? 'Semua' : 'All' },
                { id: 'active', label: isId ? 'Aktif' : 'Active' },
                { id: 'past', label: isId ? 'Selesai' : 'Past' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  haptic();
                  setStatusTab(tab.id);
                }}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  statusTab === tab.id
                    ? 'bg-[var(--primary)] text-[#F7F2E7] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {tournaments.length > 0 && (
            <button
              type="button"
              onClick={() => {
                haptic();
                if (selectMode) {
                  setSelectMode(false);
                  setSelectedIds([]);
                } else {
                  setSelectMode(true);
                  setOpenMenuId(null);
                }
              }}
              aria-label={isId ? 'Pilih banyak turnamen' : 'Multi-select tournaments'}
              className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition ${
                selectMode
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7]'
                  : 'border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              }`}
            >
              <CheckSquare className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              haptic();
              setShowFilters(!showFilters);
            }}
            aria-label={isId ? 'Filter turnamen' : 'Filter tournaments'}
            className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition ${
              showFilters || formatFilter !== 'all' || nameQuery
                ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7]'
                : 'border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
            }`}
          >
            <Filter className="h-4 w-4" />
          </button>
        </div>

        {/* Demo Trial Badge / Admin Owner Filter */}
        {isDemo && currentAccount && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--gold)]/50 bg-[var(--gold-soft)]/70 px-3.5 py-2 text-xs text-[var(--primary)]">
            <span className="font-bold">
              {isId
                ? `Mode Demo Trial (@${currentAccount.username})`
                : `Demo Trial Mode (@${currentAccount.username})`}
            </span>
            <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[9px] font-extrabold uppercase text-[#F7F2E7]">
              FREE
            </span>
          </div>
        )}

        {isAdmin && (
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
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7]'
                      : 'border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span>{owner === 'all' ? (isId ? 'Semua Akun' : 'All') : `@${owner}`}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                      active ? 'bg-white/20 text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {ownerCounts[owner] || 0}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Sort By & Group By Bar */}
        {tournaments.length > 0 && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <ArrowDownUp className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-[var(--primary)]" />
                <SelectField
                  aria-label={isId ? 'Urutkan turnamen' : 'Sort tournaments'}
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value as HomeSortBy)}
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] py-2 pl-8 pr-7 text-xs font-bold text-[var(--text-primary)] outline-none"
                >
                  <option value="date_desc">
                    {isId ? 'Sort: Tanggal Terbaru' : 'Sort: Date (Newest)'}
                  </option>
                  <option value="date_asc">
                    {isId ? 'Sort: Tanggal Terlama' : 'Sort: Date (Oldest)'}
                  </option>
                  <option value="updated_desc">
                    {isId ? 'Sort: Terakhir Diubah' : 'Sort: Last Updated'}
                  </option>
                  <option value="name_asc">
                    {isId ? 'Sort: Nama (A–Z)' : 'Sort: Name (A–Z)'}
                  </option>
                  <option value="players_desc">
                    {isId ? 'Sort: Pemain Terbanyak' : 'Sort: Most Players'}
                  </option>
                  <option value="off">{isId ? 'Sort: Off' : 'Sort: Off'}</option>
                </SelectField>
              </div>

              <div className="relative">
                <Layers className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-[var(--primary)]" />
                <SelectField
                  aria-label={isId ? 'Kelompokkan turnamen' : 'Group tournaments'}
                  value={groupBy}
                  onChange={(e) => handleGroupChange(e.target.value as HomeGroupBy)}
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] py-2 pl-8 pr-7 text-xs font-bold text-[var(--text-primary)] outline-none"
                >
                  <option value="month">
                    {isId ? 'Grup: Bulan & Tahun' : 'Group: Month & Year'}
                  </option>
                  <option value="format">
                    {isId ? 'Grup: Format' : 'Group: Format'}
                  </option>
                  <option value="location">
                    {isId ? 'Grup: Lokasi' : 'Group: Location'}
                  </option>
                  <option value="status">
                    {isId ? 'Grup: Status' : 'Group: Status'}
                  </option>
                  <option value="off">{isId ? 'Grup: Off' : 'Group: Off'}</option>
                </SelectField>
              </div>
            </div>

            {groupBy !== 'off' && groupedSections.length > 0 && (
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {groupedSections.length} {isId ? 'grup' : 'groups'} · {sortedTournaments.length}{' '}
                  {isId ? 'turnamen' : 'tournaments'}
                </span>
                <button
                  type="button"
                  onClick={toggleAllGroups}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary)] active:scale-95 transition"
                >
                  {allGroupsCollapsed ? (
                    <>
                      <ChevronsUpDown className="h-3 w-3" />
                      {isId ? 'Buka Semua' : 'Expand All'}
                    </>
                  ) : (
                    <>
                      <ChevronsDownUp className="h-3 w-3" />
                      {isId ? 'Tutup Semua' : 'Collapse All'}
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Multi-Select Bulk Action Bar */}
        {selectMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--gold)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-sm animate-mc-pop">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="flex items-center gap-2 text-xs font-extrabold text-[var(--primary)]"
            >
              {allFilteredSelected ? (
                <CheckSquare className="h-4 w-4 text-[var(--primary)]" />
              ) : (
                <Square className="h-4 w-4 text-[var(--text-muted)]" />
              )}
              <span>
                {allFilteredSelected
                  ? isId
                    ? 'Batal Pilih Semua'
                    : 'Deselect All'
                  : isId
                  ? 'Pilih Semua'
                  : 'Select All'}{' '}
                ({selectedIds.length}/{filteredIds.length})
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  haptic();
                  setShowBulkFinishConfirm(true);
                }}
                className="flex items-center gap-1 rounded-xl border border-[var(--gold)] bg-[var(--gold-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--primary)] disabled:opacity-40"
              >
                <Flag className="h-3.5 w-3.5" />
                {isId ? 'Selesai' : 'Finish'}
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  haptic();
                  setShowBulkDeleteConfirm(true);
                }}
                className="flex items-center gap-1 rounded-xl bg-[var(--danger)] px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isId ? 'Hapus' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectMode(false);
                  setSelectedIds([]);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-warm)] text-[var(--text-secondary)]"
                aria-label={isId ? 'Keluar pilih banyak' : 'Exit multi-select'}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Expandable Filter Panel */}
        {showFilters && (
          <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3.5 space-y-2.5 animate-mc-pop">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder={isId ? 'Cari nama turnamen...' : 'Search by tournament name...'}
                value={nameQuery}
                onChange={(e) => setNameQuery(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-9 pr-8 py-2 text-sm outline-none focus:border-[var(--primary)]"
              />
              {nameQuery && (
                <button
                  type="button"
                  onClick={() => setNameQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <SelectField
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm font-medium outline-none"
            >
              <option value="all">{isId ? 'Semua Format' : 'All Formats'}</option>
              {FORMAT_DEFINITIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </SelectField>
          </div>
        )}
      </div>

      {/* Tournament List or Empty State */}
      {!hydrated ? (
        <div className="mt-8 space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-28 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse"
            />
          ))}
        </div>
      ) : sortedTournaments.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-7 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[var(--gold-soft)] p-1.5 ring-2 ring-[var(--gold)]/60">
            <img
              src="/logo.jpeg"
              alt="MC Padel"
              className="h-full w-full rounded-full object-cover"
            />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-xl font-extrabold text-[var(--primary)]">
              {isId ? 'Belum Ada Turnamen' : 'No Tournaments Yet'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-xs mx-auto">
              {isId
                ? 'Buat pertandingan Americano, Mexicano, KOTH, atau Knockout bersama komunitas MC Padel.'
                : 'Create an Americano, Mexicano, KOTH, or Knockout tournament with MC Padel Community.'}
            </p>
          </div>

          <div>
            <Link
              href="/create-tournament"
              onClick={() => haptic()}
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--primary)] px-6 py-3.5 text-sm font-extrabold text-[#F7F2E7] shadow-md hover:bg-[var(--primary-hover)] transition"
            >
              <Plus className="h-4 w-4 text-[var(--gold)]" />
              {isId ? 'Buat Turnamen Baru' : 'Create Tournament'}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {groupedSections.map((section) => {
            const isCollapsed = groupBy !== 'off' && Boolean(collapsedGroups[section.key]);
            return (
              <section key={section.key} className="space-y-2.5">
                {groupBy !== 'off' && (
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      setCollapsedGroups((prev) => ({
                        ...prev,
                        [section.key]: !prev[section.key],
                      }));
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-left shadow-2xs active:scale-[0.99] transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate text-xs font-extrabold uppercase tracking-wider text-[var(--primary)]">
                        {section.label}
                      </span>
                      <span className="shrink-0 rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--primary)]">
                        {section.items.length}
                      </span>
                    </div>
                    {isCollapsed ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    ) : (
                      <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    )}
                  </button>
                )}

                {!isCollapsed && (
                  <div className="space-y-3">
                    {section.items.map((t) => {
                  const def = getFormatDef(t.format);
                  const dateFormatted = new Date(t.date).toLocaleString(
                    isId ? 'id-ID' : 'en-US',
                    {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    }
                  );

                  const isSelected = selectedIds.includes(t.id);

                  const cardBody = (
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                          <Trophy className="h-3 w-3 text-[var(--gold)]" />
                          {def.name}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            t.status === 'active'
                              ? 'bg-[var(--success-soft)] text-[var(--success)]'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {t.status === 'active'
                            ? isId
                              ? 'Aktif'
                              : 'Active'
                            : isId
                            ? 'Selesai'
                            : 'Finished'}
                        </span>
                        {isAdmin && (
                          <span className="rounded-full border border-[var(--gold)]/50 bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                            @{getTournamentOwner(t)}
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-base font-extrabold text-[var(--text-primary)] truncate">
                        {t.name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[var(--gold)]" />
                          {dateFormatted}
                        </span>
                        {t.location && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                            <span className="truncate">{t.location}</span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-[var(--primary)]" />
                          {t.participants.length}{' '}
                          {def.isTeam ? (isId ? 'Tim' : 'Teams') : isId ? 'Pemain' : 'Players'}
                        </span>
                        <span>
                          · {t.courts.length} {isId ? 'Lapangan' : 'Courts'}
                        </span>
                        <span>
                          · {t.rounds.length} {isId ? 'Ronde' : 'Rounds'}
                        </span>
                      </div>
                    </div>
                  );

                  return (
                    <div
                      key={t.id}
                      onClick={selectMode ? () => toggleSelectId(t.id) : undefined}
                      className={`relative rounded-3xl border bg-[var(--bg-surface)] p-4 shadow-xs transition ${
                        selectMode ? 'cursor-pointer' : 'hover:border-[var(--gold)]'
                      } ${
                        selectMode && isSelected
                          ? 'border-[var(--primary)] ring-2 ring-[var(--gold)]/70 bg-[var(--gold-soft)]/20'
                          : 'border-[var(--border-warm)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        {selectMode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelectId(t.id);
                            }}
                            aria-label={`${isId ? 'Pilih' : 'Select'} ${t.name}`}
                            className="mt-0.5 shrink-0"
                          >
                            {isSelected ? (
                              <CheckSquare className="h-5 w-5 text-[var(--primary)]" />
                            ) : (
                              <Square className="h-5 w-5 text-[var(--text-muted)]" />
                            )}
                          </button>
                        )}

                        {selectMode ? (
                          cardBody
                        ) : (
                          <Link
                            href={`/tournament/${t.id}`}
                            onClick={() => haptic()}
                            className="flex-1 min-w-0"
                          >
                            {cardBody}
                          </Link>
                        )}

                        {/* 3-dots menu (hidden during multi-select) */}
                        {!selectMode && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuId(openMenuId === t.id ? null : t.id)
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--bg-elevated)]"
                            >
                              <MoreVertical className="h-4 w-4 text-[var(--text-secondary)]" />
                            </button>

                            {openMenuId === t.id && (
                              <div className="absolute right-0 top-9 z-20 w-40 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-1.5 shadow-xl animate-mc-pop">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDuplicateTarget(t);
                                    setDuplicateName(`${t.name} (${isId ? 'Salinan' : 'Copy'})`);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  {isId ? 'Duplikat' : 'Duplicate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget(t);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  {isId ? 'Hapus' : 'Delete'}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Floating + Action Button */}
      <Link
        href="/create-tournament"
        onClick={() => haptic()}
        aria-label={isId ? 'Buat Turnamen' : 'Create Tournament'}
        className="fixed bottom-20 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--primary)] text-[#F7F2E7] shadow-xl ring-2 ring-[var(--gold)] hover:bg-[var(--primary-hover)] active:scale-95 transition"
      >
        <Plus className="h-6 w-6" />
      </Link>

      {/* Delete Tournament Confirmation Pop-up */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="home-delete-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="home-delete-title"
                className="font-display text-lg font-extrabold text-[var(--danger)]"
              >
                {isId ? 'Hapus Turnamen?' : 'Delete Tournament?'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {isId ? (
                  <>
                    Turnamen <strong>{deleteTarget.name}</strong> beserta seluruh skor dan datanya
                    akan dihapus permanen. Yakin ingin menghapus?
                  </>
                ) : (
                  <>
                    Tournament <strong>{deleteTarget.name}</strong> along with all its scores and
                    data will be permanently deleted. Are you sure?
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  deleteTournament(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="rounded-2xl bg-[var(--danger)] py-2.5 text-xs font-bold text-white"
              >
                {isId ? 'Ya, Hapus' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Tournament Confirmation Pop-up */}
      {duplicateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="home-duplicate-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
                <Copy className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="home-duplicate-title"
                  className="font-display text-base font-extrabold text-[var(--primary)]"
                >
                  {isId ? 'Duplikat Turnamen?' : 'Duplicate Tournament?'}
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {isId
                    ? 'Skor akan direset 0-0 dengan daftar pemain & aturan yang sama.'
                    : 'Scores reset to 0-0 while keeping the same players & rules.'}
                </p>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Nama Turnamen Baru' : 'New Tournament Name'}
              </label>
              <input
                type="text"
                value={duplicateName}
                onChange={(e) => setDuplicateName(e.target.value)}
                placeholder={`${duplicateTarget.name} (${isId ? 'Salinan' : 'Copy'})`}
                className="mt-1.5 w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDuplicateTarget(null)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  const copy = duplicateTournament(duplicateTarget.id, duplicateName);
                  setDuplicateTarget(null);
                  if (copy) router.push(`/tournament/${copy.id}`);
                }}
                className="rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
              >
                {isId ? 'Ya, Duplikat' : 'Yes, Duplicate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Finish Confirmation Pop-up */}
      {showBulkFinishConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="bulk-finish-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
              <Flag className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="bulk-finish-title"
                className="font-display text-lg font-extrabold text-[var(--primary)]"
              >
                {isId
                  ? `Selesaikan ${selectedIds.length} Turnamen?`
                  : `Finish ${selectedIds.length} Tournaments?`}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {isId ? (
                  <>
                    Semua turnamen yang dipilih akan ditandai <strong>Selesai</strong> dan masuk ke
                    tab Selesai.
                  </>
                ) : (
                  <>
                    All selected tournaments will be marked <strong>Finished</strong> and moved to
                    the Past tab.
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowBulkFinishConfirm(false)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  finishTournaments(selectedIds);
                  setShowBulkFinishConfirm(false);
                  setSelectMode(false);
                  setSelectedIds([]);
                }}
                className="rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
              >
                {isId ? `Ya, Selesai (${selectedIds.length})` : `Yes, Finish (${selectedIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Pop-up */}
      {showBulkDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="bulk-delete-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="bulk-delete-title"
                className="font-display text-lg font-extrabold text-[var(--danger)]"
              >
                {isId
                  ? `Hapus ${selectedIds.length} Turnamen?`
                  : `Delete ${selectedIds.length} Tournaments?`}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {isId
                  ? `Seluruh ${selectedIds.length} turnamen yang dipilih beserta skor dan datanya akan dihapus permanen. Yakin ingin melanjutkan?`
                  : `All ${selectedIds.length} selected tournaments and their scores/data will be permanently deleted. Continue?`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirm(false)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  deleteTournaments(selectedIds);
                  setShowBulkDeleteConfirm(false);
                  setSelectMode(false);
                  setSelectedIds([]);
                }}
                className="rounded-2xl bg-[var(--danger)] py-2.5 text-xs font-bold text-white"
              >
                {isId ? `Ya, Hapus (${selectedIds.length})` : `Yes, Delete (${selectedIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
