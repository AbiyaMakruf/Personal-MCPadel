'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Camera,
  Check,
  ChevronRight,
  Database,
  HardDrive,
  Image as ImageIcon,
  Lock,
  LogOut,
  RefreshCw,
  Sparkles,
  User,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProfileRecapShareModal from '@/components/ProfileRecapShareModal';
import { useApp } from '@/context/AppContext';

interface StorageStatsResponse {
  blob: {
    configured: boolean;
    usedBytes: number;
    limitBytes: number;
    fileCount: number;
    error?: string;
  };
  database: {
    configured: boolean;
    usedBytes: number;
    limitBytes: number;
    tournamentCount: number;
    error?: string;
  };
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function ProfilePage() {
  const {
    profile,
    updateProfile,
    tournaments,
    logout,
    settings,
    hydrated,
    haptic,
    currentAccount,
    isAdmin,
    isDemo,
    canUploadDocs,
    canViewStorage,
    canViewWebsiteStats,
  } = useApp();
  const isId = settings.language === 'id';

  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [clubName, setClubName] = useState(profile.clubName);
  const [savedNotice, setSavedNotice] = useState(false);
  const [storageStats, setStorageStats] = useState<StorageStatsResponse | null>(null);
  const [storageLoading, setStorageLoading] = useState(true);
  const [showRecapModal, setShowRecapModal] = useState(false);

  const loadStorageStats = () => {
    if (!canViewStorage) {
      setStorageLoading(false);
      return;
    }
    setStorageLoading(true);
    fetch('/api/storage-stats', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setStorageStats(data as StorageStatsResponse);
      })
      .catch(() => {})
      .finally(() => setStorageLoading(false));
  };

  useEffect(() => {
    if (!canViewStorage) {
      setStorageLoading(false);
      return;
    }
    loadStorageStats();
    const handlePullRefresh = () => loadStorageStats();
    window.addEventListener('mcpadel:refresh', handlePullRefresh);
    return () => window.removeEventListener('mcpadel:refresh', handlePullRefresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canViewStorage]);

  useEffect(() => {
    if (!hydrated) return;
    setName(profile.name);
    setUsername(profile.username);
    setClubName(profile.clubName);
  }, [hydrated, profile]);

  const totalMatches = tournaments.reduce(
    (sum, t) =>
      sum + t.rounds.reduce((rSum, r) => rSum + r.matches.filter((m) => m.finished).length, 0),
    0
  );
  const photoSessionsCount = tournaments.filter((t) => (t.photos?.length || 0) > 0).length;
  const totalPhotosCount = tournaments.reduce((sum, t) => sum + (t.photos?.length || 0), 0);

  const handleSaveProfile = () => {
    haptic();
    updateProfile({ name, username, clubName });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <AppShell title={isId ? 'MC Padel · Profil' : 'MC Padel · Profile'}>
      <div className="space-y-5">
        {/* Organizer Card */}
        <div className="rounded-3xl bg-gradient-to-br from-[#6B1D26] via-[#4E1219] to-[#2A1215] p-5 text-[#F7F2E7] shadow-lg border border-[var(--gold)]/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/logo.jpeg"
                alt="MC Padel"
                className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-[var(--gold)]"
              />
              <div className="min-w-0">
                <h1 className="font-display text-lg font-extrabold truncate">{profile.name}</h1>
                <p className="text-xs text-[#D8B87E] truncate">
                  @{profile.username} · {profile.clubName}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#D8B87E] px-3 py-1 text-xs font-extrabold text-[#2A1215] shrink-0">
              {isAdmin ? 'ADMIN' : isDemo ? 'DEMO' : 'PRO'}
              {currentAccount ? ` · @${currentAccount.username}` : ''}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-black/25 p-3 text-center">
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                {tournaments.length}
              </p>
              <p className="text-[11px] opacity-80">{isId ? 'Turnamen' : 'Tournaments'}</p>
            </div>
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">{totalMatches}</p>
              <p className="text-[11px] opacity-80">{isId ? 'Match Selesai' : 'Matches Played'}</p>
            </div>
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">19</p>
              <p className="text-[11px] opacity-80">Format</p>
            </div>
          </div>
        </div>

        <Link
          href="/profile/stats"
          onClick={() => haptic()}
          className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--gold)] bg-[var(--gold-soft)] p-4"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[#F7F2E7]">
              <BarChart3 className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-[var(--primary)]">
                {isId ? 'Statistik' : 'Statistics'}
              </span>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {canViewWebsiteStats
                  ? isId
                    ? 'Website, pemain & lapangan'
                    : 'Website, players & courts'
                  : isId
                  ? 'Pemain & lapangan'
                  : 'Players & courts'}
              </span>
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--primary)]" />
        </Link>

        {canUploadDocs ? (
          <Link
            href="/profile/documentation"
            onClick={() => haptic()}
            className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
                <Camera className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-[var(--text-primary)]">
                  {isId ? 'Galeri Dokumentasi' : 'Documentation Gallery'}
                </span>
                <span className="block text-[11px] text-[var(--text-secondary)]">
                  {totalPhotosCount} {isId ? 'foto' : 'photos'} · {photoSessionsCount}{' '}
                  {isId ? 'turnamen' : 'tournaments'}
                </span>
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
          </Link>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/80 p-4 opacity-85">
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                <Lock className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">
                  {isId ? 'Galeri Dokumentasi' : 'Documentation Gallery'}
                  <span className="rounded-full bg-[var(--gold-soft)] border border-[var(--gold)]/50 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
                    PRO
                  </span>
                </span>
                <span className="block text-[11px] text-[var(--text-muted)]">
                  {isId
                    ? 'Terkunci pada akun Demo — tersedia di paket Pro'
                    : 'Locked on Demo account — available in Pro plan'}
                </span>
              </span>
            </span>
            <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            haptic();
            setShowRecapModal(true);
          }}
          className="flex w-full items-center justify-between gap-3 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 text-left shadow-xs active:scale-[0.99] transition"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[#F7F2E7]">
              <Sparkles className="h-5 w-5 text-[var(--gold)]" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-[var(--text-primary)]">
                {isId ? 'Buat Story Recap (SG)' : 'Create Recap Story (SG)'}
              </span>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {isId
                  ? 'Export PNG transparan jumlah match, pemain & venue'
                  : 'Transparent PNG with monthly matches, players & venue'}
              </span>
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
        </button>

        {/* Storage Usage Card (hidden on Demo accounts) */}
        {canViewStorage && (
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <HardDrive className="h-4.5 w-4.5 text-[var(--primary)]" />
              {isId ? 'Kapasitas Penyimpanan' : 'Storage Usage'}
            </h2>
            <button
              type="button"
              onClick={() => {
                haptic();
                loadStorageStats();
              }}
              aria-label={isId ? 'Muat ulang penyimpanan' : 'Refresh storage usage'}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--primary)] transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${storageLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {storageLoading && !storageStats ? (
            <div className="space-y-2.5 animate-pulse">
              <div className="h-12 rounded-2xl bg-[var(--bg-surface-soft)]" />
              <div className="h-12 rounded-2xl bg-[var(--bg-surface-soft)]" />
            </div>
          ) : storageStats ? (
            <div className="space-y-3">
              {/* Blob Storage */}
              {(() => {
                const { configured, usedBytes, limitBytes, fileCount, error } = storageStats.blob;
                const pct = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
                const barColor =
                  pct >= 90
                    ? 'bg-[var(--danger)]'
                    : pct >= 70
                    ? 'bg-[var(--warning)]'
                    : 'bg-gradient-to-r from-[var(--primary)] to-[var(--gold)]';
                return (
                  <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-bold">
                        <ImageIcon className="h-3.5 w-3.5 text-[var(--primary)]" />
                        {isId ? 'Foto (Vercel Blob)' : 'Photos (Vercel Blob)'}
                      </span>
                      <span className="font-extrabold text-[var(--primary)]">
                        {configured
                          ? `${formatBytes(usedBytes)} / ${formatBytes(limitBytes)}`
                          : isId
                          ? 'Belum aktif'
                          : 'Not configured'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${configured ? Math.max(pct > 0 ? 2 : 0, pct) : 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                      <span>
                        {error
                          ? error
                          : `${fileCount} ${isId ? 'foto tersimpan' : 'stored photos'}`}
                      </span>
                      {configured && <span className="font-bold">{pct.toFixed(1)}%</span>}
                    </div>
                  </div>
                );
              })()}

              {/* Database Storage */}
              {(() => {
                const { configured, usedBytes, limitBytes, tournamentCount, error } =
                  storageStats.database;
                const pct = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
                const barColor =
                  pct >= 90
                    ? 'bg-[var(--danger)]'
                    : pct >= 70
                    ? 'bg-[var(--warning)]'
                    : 'bg-gradient-to-r from-[var(--primary)] to-[var(--gold)]';
                return (
                  <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-bold">
                        <Database className="h-3.5 w-3.5 text-[var(--primary)]" />
                        {isId ? 'Database (Neon Postgres)' : 'Database (Neon Postgres)'}
                      </span>
                      <span className="font-extrabold text-[var(--primary)]">
                        {configured
                          ? `${formatBytes(usedBytes)} / ${formatBytes(limitBytes)}`
                          : isId
                          ? 'Lokal saja'
                          : 'Local only'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${configured ? Math.max(pct > 0 ? 2 : 0, pct) : 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                      <span>
                        {error
                          ? error
                          : `${tournamentCount} ${isId ? 'turnamen di database' : 'tournaments in DB'}`}
                      </span>
                      {configured && <span className="font-bold">{pct.toFixed(1)}%</span>}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : null}
        </div>
        )}

        {/* Profile Form */}
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <User className="h-4.5 w-4.5 text-[var(--primary)]" />
            {isId ? 'Profil Organizer' : 'Organizer Profile'}
          </h2>

          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                {isId ? 'Nama Tampilan' : 'Display Name'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Klub Utama' : 'Home Club'}
                </label>
                <input
                  type="text"
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveProfile}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
          >
            {savedNotice ? <Check className="h-4 w-4" /> : null}
            {savedNotice
              ? isId
                ? 'Profil Tersimpan!'
                : 'Profile Saved!'
              : isId
              ? 'Simpan Profil'
              : 'Save Profile'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            haptic();
            logout();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] py-3.5 text-xs font-bold text-[var(--danger)]"
        >
          <LogOut className="h-4 w-4" />
          {isId ? 'Keluar Akun Organizer' : 'Sign Out'}
        </button>
      </div>

      {showRecapModal && (
        <ProfileRecapShareModal
          tournaments={tournaments}
          onClose={() => setShowRecapModal(false)}
        />
      )}
    </AppShell>
  );
}
