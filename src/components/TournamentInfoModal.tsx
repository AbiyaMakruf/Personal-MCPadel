'use client';

import React from 'react';
import { X } from 'lucide-react';
import { Tournament } from '@/types/tournament';
import { getFormatDef, isDynamicRankingFormat } from '@/lib/matchmaker';
import { useApp } from '@/context/AppContext';

interface TournamentInfoModalProps {
  tournament: Tournament;
  onClose: () => void;
}

export default function TournamentInfoModal({ tournament, onClose }: TournamentInfoModalProps) {
  const { settings } = useApp();
  const isId = settings.language === 'id';
  const formatDef = getFormatDef(tournament.format);
  const showMexicanoPairing =
    isDynamicRankingFormat(tournament.format) &&
    tournament.format !== 'koth' &&
    tournament.format !== 'team_koth';

  const normalRule = tournament.settings.normalScoringRule || {
    mode: 'first_to' as const,
    target: 4,
  };

  const scoringTypeLabel =
    tournament.scoringType === 'points'
      ? isId
        ? 'Skor Poin'
        : 'Point Scoring'
      : tournament.scoringType === 'normal'
      ? isId
        ? 'Skor Normal (15, 30, 40)'
        : 'Normal Scoring (15, 30, 40)'
      : isId
      ? 'Game & Set'
      : 'Games & Sets';

  const scoringRuleLabel =
    tournament.scoringType === 'normal'
      ? normalRule.mode === 'first_to'
        ? isId
          ? `First to ${normalRule.target} (Kejar Poin)`
          : `First to ${normalRule.target}`
        : isId
        ? `Total of ${normalRule.target} (Jumlah Game)`
        : `Total of ${normalRule.target}`
      : tournament.scoringType === 'points'
      ? tournament.settings.pointsPerMatch === 'unlimited'
        ? isId
          ? 'Jumlah Tidak Ditentukan'
          : 'Undefined Amount'
        : `${tournament.settings.pointsPerMatch} ${isId ? 'Poin' : 'Points'}`
      : `Best of ${tournament.settings.setsPerMatch} ${isId ? 'Set' : 'Sets'} (W:${tournament.settings.matchResultPoints.win} D:${tournament.settings.matchResultPoints.draw} L:${tournament.settings.matchResultPoints.loss})`;

  const activePlayersCount = tournament.participants.filter(
    (p) => (p.attendance || 'active') === 'active'
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm max-h-[82dvh] overflow-y-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 animate-mc-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold">
            {isId ? 'Info Turnamen' : 'Tournament Info'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup info turnamen' : 'Close tournament info'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[var(--text-muted)] shrink-0">Format</span>
            <span className="font-bold text-right">{formatDef.name}</span>
          </div>

          {showMexicanoPairing && (
            <div className="flex items-start justify-between gap-3">
              <span className="text-[var(--text-muted)] shrink-0">
                {isId ? 'Pairing Mexicano' : 'Mexicano Pairing'}
              </span>
              <span className="font-bold text-right">
                {tournament.settings.mexicanoPairing === 'smart'
                  ? 'Smart Mexicano'
                  : 'Standard (1+3 vs 2+4)'}
              </span>
            </div>
          )}

          <div className="flex items-start justify-between gap-3">
            <span className="text-[var(--text-muted)] shrink-0">
              {isId ? 'Sistem Skor' : 'Scoring'}
            </span>
            <span className="font-bold text-right">{scoringTypeLabel}</span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-[var(--text-muted)] shrink-0">
              {isId ? 'Aturan Skor' : 'Scoring Rule'}
            </span>
            <span className="font-bold text-right">{scoringRuleLabel}</span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-[var(--text-muted)] shrink-0">
              {isId ? 'Kompensasi Poin (+M)' : 'Compensation Points (+M)'}
            </span>
            <span className="font-bold text-right">
              {!tournament.settings.disableCompensationPoints
                ? isId
                  ? 'Aktif'
                  : 'Enabled'
                : isId
                ? 'Nonaktif'
                : 'Disabled'}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-[var(--text-muted)] shrink-0">
              {isId ? 'Urutkan Berdasarkan' : 'Sort By'}
            </span>
            <span className="font-bold text-right">
              {tournament.settings.sortLeaderboardBy === 'wins'
                ? isId
                  ? 'Kemenangan'
                  : 'Wins'
                : isId
                ? 'Poin'
                : 'Points'}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-[var(--text-muted)] shrink-0">
              {isId ? 'Aturan Seri' : 'Tiebreaker'}
            </span>
            <span className="font-bold text-right">
              {tournament.settings.tiebreakingRule === 'allow_tied'
                ? isId
                  ? 'Peringkat seri sama'
                  : 'Allow tied ranks'
                : tournament.settings.tiebreakingRule === 'skip_after_tied'
                ? isId
                  ? 'Lompati setelah seri'
                  : 'Skip after tied'
                : isId
                ? 'Tanpa seri (H2H)'
                : 'No tied ranks'}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-[var(--text-muted)] shrink-0">
              {isId ? 'Klasemen Privat' : 'Private Leaderboard'}
            </span>
            <span className="font-bold text-right">
              {tournament.settings.hidePublicLeaderboard
                ? isId
                  ? 'Ya'
                  : 'Yes'
                : isId
                ? 'Tidak'
                : 'No'}
            </span>
          </div>

          <div className="border-t border-[var(--border-warm)] pt-2 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[var(--text-muted)] shrink-0">
                {isId ? 'Pemain & Lapangan' : 'Players & Courts'}
              </span>
              <span className="font-bold text-right">
                {activePlayersCount}/{tournament.participants.length} {isId ? 'Pemain' : 'Players'} ·{' '}
                {tournament.courts.length} {isId ? 'Lapangan' : 'Courts'}
              </span>
            </div>

            <div className="flex items-start justify-between gap-3">
              <span className="text-[var(--text-muted)] shrink-0">
                {isId ? 'Tanggal' : 'Date'}
              </span>
              <span className="font-bold text-right">
                {new Date(tournament.date).toLocaleString(isId ? 'id-ID' : 'en-US')}
              </span>
            </div>

            {tournament.location && (
              <div className="flex items-start justify-between gap-3">
                <span className="text-[var(--text-muted)] shrink-0">
                  {isId ? 'Lokasi' : 'Location'}
                </span>
                <span className="font-bold text-right">{tournament.location}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
