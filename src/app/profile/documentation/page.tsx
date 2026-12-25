'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownUp,
  Camera,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ChevronUp,
  ExternalLink,
  Lock,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import DocPhotoThumb from '@/components/DocPhotoThumb';
import PhotoLightboxModal from '@/components/PhotoLightboxModal';
import { useApp } from '@/context/AppContext';
import { getFormatDef } from '@/lib/matchmaker';

export default function ProfileDocumentationPage() {
  const {
    tournaments,
    updateTournament,
    refreshTournaments,
    hydrated,
    settings,
    haptic,
    canUploadDocs,
  } = useApp();
  const isId = settings.language === 'id';

  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [lightboxTarget, setLightboxTarget] = useState<{
    tournamentId: string;
    index: number;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    tournamentId: string;
    src: string;
    index: number;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const handlePullRefresh = () => {
      refreshTournaments();
    };
    window.addEventListener('mcpadel:refresh', handlePullRefresh);
    return () => window.removeEventListener('mcpadel:refresh', handlePullRefresh);
  }, [refreshTournaments]);

  const sessionsWithPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tournaments
      .filter((t) => (t.photos?.length || 0) > 0)
      .filter((t) => {
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          (t.location || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
        return sortOrder === 'newest' ? -diff : diff;
      });
  }, [tournaments, searchQuery, sortOrder]);

  const totalPhotosCount = useMemo(
    () => sessionsWithPhotos.reduce((sum, t) => sum + (t.photos?.length || 0), 0),
    [sessionsWithPhotos]
  );

  const allCollapsed =
    sessionsWithPhotos.length > 0 && sessionsWithPhotos.every((t) => Boolean(collapsedIds[t.id]));

  const toggleAllCollapsed = () => {
    haptic();
    if (allCollapsed) {
      setCollapsedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const t of sessionsWithPhotos) {
        next[t.id] = true;
      }
      setCollapsedIds(next);
    }
  };

  const activeLightboxTournament = lightboxTarget
    ? tournaments.find((t) => t.id === lightboxTarget.tournamentId) || null
    : null;

  const confirmDeletePhoto = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    haptic([12, 24]);
    try {
      if (deleteTarget.src.includes('.blob.vercel-storage.com/')) {
        await fetch('/api/upload', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: deleteTarget.src }),
        }).catch(() => {});
      }

      const targetTournament = tournaments.find((t) => t.id === deleteTarget.tournamentId);
      const remainingCount = Math.max(0, (targetTournament?.photos?.length || 1) - 1);

      updateTournament(deleteTarget.tournamentId, (prev) => ({
        ...prev,
        photos: (prev.photos || []).filter((_, i) => i !== deleteTarget.index),
      }));

      if (lightboxTarget && lightboxTarget.tournamentId === deleteTarget.tournamentId) {
        if (remainingCount === 0) {
          setLightboxTarget(null);
        } else if (lightboxTarget.index >= remainingCount) {
          setLightboxTarget({
            tournamentId: deleteTarget.tournamentId,
            index: remainingCount - 1,
          });
        }
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  if (hydrated && !canUploadDocs) {
    return (
      <AppShell
        title={isId ? 'MC Padel · Galeri Dokumentasi' : 'MC Padel · Documentation'}
        showBack
      >
        <div className="mt-6 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center space-y-3 shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--gold-soft)] text-[var(--primary)]">
            <Lock className="h-7 w-7" />
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--gold)]/50 bg-[var(--gold-soft)] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
            PRO FEATURE
          </span>
          <h1 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
            {isId ? 'Fitur Dokumentasi Terkunci' : 'Documentation Feature Locked'}
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)] max-w-xs mx-auto">
            {isId
              ? 'Upload & galeri foto dokumentasi pertandingan tidak tersedia pada akun Demo. Fitur ini akan hadir pada paket Pro.'
              : 'Match photo uploads and the documentation gallery are locked on Demo accounts and available in the Pro plan.'}
          </p>
          <div className="pt-2">
            <Link
              href="/profile"
              onClick={() => haptic()}
              className="inline-flex items-center justify-center rounded-2xl bg-[var(--primary)] px-5 py-2.5 text-xs font-bold text-[#F7F2E7]"
            >
              {isId ? 'Kembali ke Profil' : 'Back to Profile'}
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={isId ? 'MC Padel · Galeri Dokumentasi' : 'MC Padel · Documentation'}
      showBack
    >
      <div className="space-y-4">
        {/* Summary & Controls */}
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-3 py-1 text-xs font-bold text-[#F7F2E7]">
                <Camera className="h-3.5 w-3.5 text-[var(--gold)]" />
                {totalPhotosCount} {isId ? 'Foto' : 'Photos'}
              </span>
              <span className="inline-flex items-center rounded-full bg-[var(--gold-soft)] px-3 py-1 text-xs font-bold text-[var(--primary)]">
                {sessionsWithPhotos.length} {isId ? 'Turnamen' : 'Tournaments'}
              </span>
            </div>

            {sessionsWithPhotos.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'));
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-primary)] active:scale-95 transition"
                >
                  <ArrowDownUp className="h-3 w-3 text-[var(--primary)]" />
                  {sortOrder === 'newest'
                    ? isId
                      ? 'Terbaru'
                      : 'Newest'
                    : isId
                    ? 'Terlama'
                    : 'Oldest'}
                </button>
                <button
                  type="button"
                  onClick={toggleAllCollapsed}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-primary)] active:scale-95 transition"
                >
                  {allCollapsed ? (
                    <>
                      <ChevronsUpDown className="h-3 w-3 text-[var(--primary)]" />
                      {isId ? 'Buka Semua' : 'Expand All'}
                    </>
                  ) : (
                    <>
                      <ChevronsDownUp className="h-3 w-3 text-[var(--primary)]" />
                      {isId ? 'Tutup Semua' : 'Collapse All'}
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isId ? 'Cari nama turnamen atau lokasi...' : 'Search tournament name or location...'
              }
              className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2.5 pl-10 pr-9 text-base font-medium outline-none focus:border-[var(--primary)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Loading skeleton */}
        {!hydrated && (
          <div className="space-y-3">
            <div className="h-36 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse" />
            <div className="h-36 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse" />
          </div>
        )}

        {/* Empty state */}
        {hydrated && sessionsWithPhotos.length === 0 && (
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
            <Camera className="mx-auto h-10 w-10 text-[var(--text-muted)] opacity-60" />
            <p className="font-display text-base font-bold text-[var(--text-primary)]">
              {searchQuery.trim()
                ? isId
                  ? 'Tidak ada dokumentasi yang cocok'
                  : 'No matching documentation found'
                : isId
                ? 'Belum ada foto dokumentasi'
                : 'No documentation photos yet'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {searchQuery.trim()
                ? isId
                  ? 'Coba kata kunci turnamen atau lokasi lain.'
                  : 'Try another tournament name or location keyword.'
                : isId
                ? 'Upload foto dari tab Documentation di halaman turnamen agar muncul di sini.'
                : 'Upload photos from the Documentation tab inside any tournament to see them here.'}
            </p>
          </div>
        )}

        {/* Grouped by Tournament */}
        <div className="space-y-4">
          {sessionsWithPhotos.map((t) => {
            const photos = t.photos || [];
            const isCollapsed = Boolean(collapsedIds[t.id]);
            const formatDef = getFormatDef(t.format);

            return (
              <section
                key={t.id}
                className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      setCollapsedIds((prev) => ({ ...prev, [t.id]: !prev[t.id] }));
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold text-[var(--text-primary)] truncate">
                        {t.name}
                      </h2>
                      <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--primary)]">
                        {photos.length} {isId ? 'Foto' : 'Photos'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--text-muted)]">
                      <span>{formatDef.name}</span>
                      <span>·</span>
                      <span>{new Date(t.date).toLocaleString(isId ? 'id-ID' : 'en-US')}</span>
                      {t.location && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-[var(--primary)]" />
                            {t.location}
                          </span>
                        </>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href={`/tournament/${t.id}`}
                      onClick={() => haptic()}
                      aria-label={isId ? `Buka ${t.name}` : `Open ${t.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)] hover:bg-[var(--bg-elevated)] transition"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        haptic();
                        setCollapsedIds((prev) => ({ ...prev, [t.id]: !prev[t.id] }));
                      }}
                      aria-label={isCollapsed ? 'Expand' : 'Collapse'}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronUp className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1">
                    {photos.map((src, idx) => (
                      <button
                        key={`${t.id}-doc-${idx}-${src.slice(-16)}`}
                        type="button"
                        onClick={() => {
                          haptic();
                          setLightboxTarget({ tournamentId: t.id, index: idx });
                        }}
                        className="group overflow-hidden rounded-2xl border border-[var(--border-warm)] active:scale-95 transition"
                      >
                        <DocPhotoThumb
                          src={src}
                          alt={`${t.name} #${idx + 1}`}
                          heightClass="h-28 sm:h-32"
                          sizes="(max-width: 640px) 31vw, 180px"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {lightboxTarget && activeLightboxTournament && activeLightboxTournament.photos && (
        <PhotoLightboxModal
          photos={activeLightboxTournament.photos}
          activeIndex={lightboxTarget.index}
          tournamentName={activeLightboxTournament.name}
          onChangeIndex={(idx) =>
            setLightboxTarget((prev) => (prev ? { ...prev, index: idx } : null))
          }
          onClose={() => setLightboxTarget(null)}
          onRequestDelete={(src, idx) =>
            setDeleteTarget({ tournamentId: activeLightboxTournament.id, src, index: idx })
          }
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-xs rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">
                  {isId ? 'Hapus Foto?' : 'Delete Photo?'}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {isId
                    ? 'Foto ini akan dihapus permanen dari turnamen dan penyimpanan.'
                    : 'This photo will be permanently deleted from the tournament and storage.'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDeletePhoto}
                className="rounded-xl bg-[var(--danger)] py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {deleting ? (isId ? 'Menghapus...' : 'Deleting...') : isId ? 'Hapus' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
