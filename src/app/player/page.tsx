'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import AvatarLightbox from '@/components/AvatarLightbox';
import PlayerShell from '@/components/PlayerShell';
import { useApp } from '@/context/AppContext';
import { usePlayerData } from '@/context/PlayerDataContext';
import type { PlayerSessionEntry } from '@/lib/playerProfileStats';

export default function PlayerHistoryPage() {
  const { settings, haptic } = useApp();
  const { user, summary, loading, refreshing, refresh, removeSessionLocal } = usePlayerData();
  const isId = settings.language === 'id';

  const [removeTarget, setRemoveTarget] = useState<PlayerSessionEntry | null>(null);
  const [removing, setRemoving] = useState(false);
  const [showAvatar, setShowAvatar] = useState(false);

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    haptic();
    setRemoving(true);
    try {
      const res = await fetch('/api/player/unlink-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tournamentId: removeTarget.tournamentId,
          participantId: removeTarget.participantId,
        }),
      });
      if (res.ok) {
        removeSessionLocal(removeTarget.tournamentId, removeTarget.participantId);
        setRemoveTarget(null);
      }
    } finally {
      setRemoving(false);
    }
  };

  const totals = summary?.totals;
  const sessions = summary?.sessions || [];

  return (
    <PlayerShell title={isId ? 'Riwayat Match' : 'Match History'}>
      <div className="space-y-4">
        {/* Compact Summary Strip */}
        <div className="rounded-3xl bg-gradient-to-br from-[#6B1D26] via-[#4E1219] to-[#2A1215] p-4 text-[#F7F2E7] shadow-md border border-[var(--gold)]/45">
          {user && (
            <div className="mb-3 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowAvatar(true)}
                  aria-label="Preview profile picture"
                  className="shrink-0 rounded-full focus:outline-none hover:opacity-90 transition"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-10 w-10 rounded-full object-cover ring-2 ring-[#D8B87E]"
                    />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D8B87E]/25 font-display text-sm font-extrabold text-[#F3E8D2] ring-2 ring-[#D8B87E]">
                      {user.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </button>
                <div className="min-w-0">
                  <p className="font-display text-base font-extrabold truncate">{user.name}</p>
                  <p className="text-[11px] text-[#D8B87E] truncate">@{user.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  refresh(true);
                }}
                aria-label="Refresh match history"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#F3E8D2] hover:bg-white/20 transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-black/25 p-2.5 text-center">
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                {totals?.sessions ?? 0}
              </p>
              <p className="text-[10px] opacity-80">{isId ? 'Sesi' : 'Sessions'}</p>
            </div>
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                {totals?.matches ?? 0}
              </p>
              <p className="text-[10px] opacity-80">{isId ? 'Match' : 'Matches'}</p>
            </div>
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                {totals?.winRate ?? 0}%
              </p>
              <p className="text-[10px] opacity-80">Win Rate</p>
            </div>
          </div>
        </div>

        {/* Linked Sessions List */}
        {loading && !summary ? (
          <div className="space-y-2.5">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-24 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse"
              />
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-7 text-center space-y-2">
            <Trophy className="mx-auto h-8 w-8 text-[var(--gold)]" />
            <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
              {isId ? 'Belum Ada Match Terhubung' : 'No Linked Matches Yet'}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)] max-w-xs mx-auto">
              {isId
                ? `Sebutkan username kamu (@${user?.username || 'username'}) ke host MC Padel agar riwayat pertandingan otomatis masuk ke sini.`
                : `Share your username (@${user?.username || 'username'}) with MC Padel hosts so your matches appear here automatically.`}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => (
              <div
                key={`${s.tournamentId}-${s.participantId}`}
                className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                        {s.formatName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          s.status === 'active'
                            ? 'bg-[var(--success-soft)] text-[var(--success)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {s.status === 'active'
                          ? isId
                            ? 'Aktif'
                            : 'Active'
                          : isId
                          ? 'Selesai'
                          : 'Finished'}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)] truncate">
                      {s.tournamentName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-[var(--gold)]" />
                        {new Date(s.date).toLocaleDateString(isId ? 'id-ID' : 'en-US', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      {s.location && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                          <MapPin className="h-3 w-3 shrink-0 text-[var(--primary)]" />
                          <span className="truncate">{s.location}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="block font-display text-lg font-extrabold text-[var(--primary)]">
                      #{s.rank}
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        /{s.totalParticipants}
                      </span>
                    </span>
                    <span className="block text-[11px] font-bold text-[var(--text-secondary)]">
                      {s.points} pts
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-warm)]/60 pt-2.5 text-[11px]">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    W-L-T: <b className="text-[var(--text-primary)]">{s.wins}-{s.losses}-{s.ties}</b>
                    {' · '}
                    Diff:{' '}
                    <b className="text-[var(--text-primary)]">
                      {s.diff >= 0 ? `+${s.diff}` : s.diff}
                    </b>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/live/${s.tournamentId}`}
                      onClick={() => haptic()}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary)]"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Live
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        haptic();
                        setRemoveTarget(s);
                      }}
                      aria-label={isId ? 'Hapus tautan match' : 'Remove match link'}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-muted)] hover:border-[var(--danger)] hover:text-[var(--danger)] transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showAvatar && user && (
        <AvatarLightbox
          src={user.avatarUrl}
          name={user.name}
          username={user.username}
          onClose={() => setShowAvatar(false)}
        />
      )}

      {removeTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-[var(--primary)]">
                {isId ? 'Hapus dari Riwayat?' : 'Remove from History?'}
              </h3>
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {isId
                ? `Tautan akunmu dari turnamen "${removeTarget.tournamentName}" (${removeTarget.participantName}) akan dilepas. Skor turnamen asli tidak berubah dan host tetap bisa menghubungkan ulang jika tidak sengaja terhapus.`
                : `Your account link from "${removeTarget.tournamentName}" (${removeTarget.participantName}) will be removed. Tournament scores stay intact and the host can re-link anytime.`}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold text-[var(--text-secondary)]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={handleConfirmRemove}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--danger)] py-2.5 text-xs font-extrabold text-white disabled:opacity-60"
              >
                {removing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isId ? 'Ya, Hapus' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PlayerShell>
  );
}
