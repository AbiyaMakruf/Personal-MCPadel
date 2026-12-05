'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Share2, Sparkles, TrendingUp, Users, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { computeLeaderboard, formatRoundLabel } from '@/lib/matchmaker';
import { LeaderboardEntry, Match, Tournament } from '@/types/tournament';

interface PlayerAnalysisModalProps {
  tournament: Tournament;
  entry: LeaderboardEntry;
  onClose: () => void;
}

interface PairStat {
  id: string;
  name: string;
  games: number;
  wins: number;
  losses: number;
  ties: number;
  diff: number;
  winRate: number;
}

interface MatchHistoryItem {
  roundNumber: number;
  roundLabel?: string;
  match: Match;
  yourTeamNames: string[];
  opponentNames: string[];
  scoreFor: number;
  scoreAgainst: number;
  outcome: 'W' | 'L' | 'T';
}

export default function PlayerAnalysisModal({
  tournament,
  entry,
  onClose,
}: PlayerAnalysisModalProps) {
  const { settings, haptic } = useApp();
  const isId = settings.language === 'id';
  const [listModal, setListModal] = useState<'partners' | 'opponents' | null>(null);
  const [sharedCopied, setSharedCopied] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (listModal) setListModal(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [listModal, onClose]);

  const analysis = useMemo(() => {
    const pMap = new Map(tournament.participants.map((p) => [p.id, p.name]));
    const partnerMap = new Map<string, PairStat>();
    const opponentMap = new Map<string, PairStat>();
    const history: MatchHistoryItem[] = [];
    const rankProgression: { roundNumber: number; rank: number; outcome: 'W' | 'L' | 'T' }[] = [];

    const touchStat = (
      map: Map<string, PairStat>,
      id: string,
      scoreFor: number,
      scoreAgainst: number
    ) => {
      const existing = map.get(id) || {
        id,
        name: pMap.get(id) || (isId ? 'Pemain' : 'Player'),
        games: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        diff: 0,
        winRate: 0,
      };
      existing.games += 1;
      existing.diff += scoreFor - scoreAgainst;
      if (scoreFor > scoreAgainst) existing.wins += 1;
      else if (scoreFor < scoreAgainst) existing.losses += 1;
      else existing.ties += 1;
      existing.winRate = Math.round((existing.wins / existing.games) * 100);
      map.set(id, existing);
    };

    const sortedRounds = [...tournament.rounds].sort((a, b) => a.number - b.number);
    const accumulatedRounds: typeof sortedRounds = [];

    for (const round of sortedRounds) {
      accumulatedRounds.push(round);
      let roundOutcome: 'W' | 'L' | 'T' | null = null;

      for (const match of round.matches) {
        if (!match.finished) continue;
        const inA = match.sideA.includes(entry.participantId);
        const inB = match.sideB.includes(entry.participantId);
        if (!inA && !inB) continue;

        const ownSide = inA ? match.sideA : match.sideB;
        const oppSide = inA ? match.sideB : match.sideA;
        const scoreFor = inA ? match.scoreA : match.scoreB;
        const scoreAgainst = inA ? match.scoreB : match.scoreA;
        const outcome: 'W' | 'L' | 'T' =
          scoreFor > scoreAgainst ? 'W' : scoreFor < scoreAgainst ? 'L' : 'T';
        roundOutcome = outcome;

        for (const pid of ownSide) {
          if (pid !== entry.participantId) {
            touchStat(partnerMap, pid, scoreFor, scoreAgainst);
          }
        }
        for (const oid of oppSide) {
          touchStat(opponentMap, oid, scoreFor, scoreAgainst);
        }

        const fallbackName = isId ? 'Pemain' : 'Player';
        history.push({
          roundNumber: round.number,
          roundLabel: round.label,
          match,
          yourTeamNames: ownSide.map((id) => pMap.get(id) || fallbackName),
          opponentNames: oppSide.map((id) => pMap.get(id) || fallbackName),
          scoreFor,
          scoreAgainst,
          outcome,
        });
      }

      if (roundOutcome) {
        const snapshot = computeLeaderboard({ ...tournament, rounds: accumulatedRounds });
        const snapEntry = snapshot.find((s) => s.participantId === entry.participantId);
        if (snapEntry) {
          rankProgression.push({
            roundNumber: round.number,
            rank: snapEntry.rank,
            outcome: roundOutcome,
          });
        }
      }
    }

    const allPartners = Array.from(partnerMap.values()).sort(
      (a, b) => b.games - a.games || b.wins - a.wins || a.name.localeCompare(b.name)
    );
    const allOpponents = Array.from(opponentMap.values()).sort(
      (a, b) => b.games - a.games || b.wins - a.wins || a.name.localeCompare(b.name)
    );
    const bestPair =
      [...allPartners]
        .filter((p) => p.games >= 2)
        .sort(
          (a, b) =>
            b.winRate - a.winRate || b.wins - a.wins || b.diff - a.diff || b.games - a.games
        )[0] || null;

    const totalPlayers = Math.max(2, tournament.participants.length);
    const scoredAvg =
      entry.gamesPlayed > 0 ? (entry.pointsFor / entry.gamesPlayed).toFixed(1) : '0.0';
    const concededAvg =
      entry.gamesPlayed > 0 ? (entry.pointsAgainst / entry.gamesPlayed).toFixed(1) : '0.0';

    return {
      history,
      allPartners,
      allOpponents,
      bestPair,
      rankProgression,
      totalPlayers,
      scoredAvg,
      concededAvg,
    };
  }, [tournament, entry.participantId, entry.gamesPlayed, entry.pointsFor, entry.pointsAgainst, isId]);

  const handleShareSummary = async () => {
    haptic();
    const text = isId
      ? `${entry.name} · Peringkat #${entry.rank} (${entry.winRate}% Menang · ${entry.wins}M-${entry.losses}K-${entry.ties}S · ${entry.totalPoints} Poin) di ${tournament.name}`
      : `${entry.name} · Rank #${entry.rank} (${entry.winRate}% Win Rate · ${entry.wins}W-${entry.losses}L-${entry.ties}T · ${entry.totalPoints} Pts) in ${tournament.name}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: `${entry.name} · MC Padel`, text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(text);
    setSharedCopied(true);
    setTimeout(() => setSharedCopied(false), 1800);
  };

  // Rank Progression Chart Geometry
  const chartW = 320;
  const chartH = 128;
  const padL = 24;
  const padR = 16;
  const padT = 22;
  const padB = 22;
  const maxRank = Math.max(4, analysis.totalPlayers);
  const pts = analysis.rankProgression;
  const plotPoints = pts.map((pt, idx) => {
    const x =
      pts.length <= 1
        ? chartW / 2
        : padL + (idx / (pts.length - 1)) * (chartW - padL - padR);
    const y =
      padT + ((Math.max(1, pt.rank) - 1) / Math.max(1, maxRank - 1)) * (chartH - padT - padB);
    return { ...pt, x, y };
  });
  const polylinePoints = plotPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-analysis-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-page)] shadow-2xl animate-mc-pop"
      >
        {/* Sticky Top Handle + Player Header */}
        <div className="sticky top-0 z-10 border-b border-[var(--border-warm)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-5 pt-2.5 pb-3.5">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="player-analysis-title"
                className="font-display text-lg font-extrabold text-[var(--text-primary)] truncate"
              >
                {entry.name}
                {entry.isGuest ? ' ★' : ''}
              </h2>
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                {isId ? 'Analisis Pemain' : 'Player Analysis'}
                {sharedCopied ? ` · ${isId ? 'Tersalin!' : 'Copied!'}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleShareSummary}
                aria-label={isId ? 'Bagikan ringkasan pemain' : 'Share player summary'}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)]"
              >
                <Share2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={isId ? 'Tutup analisis pemain' : 'Close player analysis'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3.5 pb-8">
          {/* 1. Hero Win Rate & Rank Card */}
          <div className="flex items-center justify-between rounded-3xl bg-[var(--primary)] px-5 py-4 text-[#F7F2E7] shadow-md">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                {isId ? 'Persentase Menang' : 'Win Rate'}
              </p>
              <p className="font-display text-3xl font-extrabold">{entry.winRate}%</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                {isId ? 'Peringkat' : 'Rank'}
              </p>
              <p className="font-display text-3xl font-extrabold text-[var(--gold)]">
                #{entry.rank}
              </p>
            </div>
          </div>

          {/* 2. Match Record & Form Dots Card */}
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3 shadow-xs">
            <div className="grid grid-cols-4 divide-x divide-[var(--border-warm)] text-center">
              <div>
                <p className="font-display text-xl font-extrabold text-[var(--text-primary)]">
                  {entry.gamesPlayed}
                </p>
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {isId ? 'Main' : 'Played'}
                </p>
              </div>
              <div>
                <p className="font-display text-xl font-extrabold text-[var(--success)]">
                  {entry.wins}
                </p>
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {isId ? 'Menang' : 'Won'}
                </p>
              </div>
              <div>
                <p className="font-display text-xl font-extrabold text-[var(--danger)]">
                  {entry.losses}
                </p>
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {isId ? 'Kalah' : 'Lost'}
                </p>
              </div>
              <div>
                <p className="font-display text-xl font-extrabold text-[var(--text-secondary)]">
                  {entry.ties}
                </p>
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {isId ? 'Seri' : 'Ties'}
                </p>
              </div>
            </div>

            {analysis.history.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-[var(--border-warm)]/60">
                {analysis.history.map((h, i) => (
                  <span
                    key={i}
                    title={`${formatRoundLabel({ number: h.roundNumber, label: h.roundLabel }, isId)}: ${h.scoreFor}-${h.scoreAgainst}`}
                    className={`h-2.5 w-2.5 rounded-full ${
                      h.outcome === 'W'
                        ? 'bg-[var(--success)]'
                        : h.outcome === 'L'
                        ? 'bg-[var(--danger)]'
                        : 'bg-[var(--text-muted)]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* 3. Points Summary Card */}
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-4 py-3 divide-y divide-[var(--border-warm)] shadow-xs text-xs">
            <div className="flex items-center justify-between py-2">
              <span className="font-semibold text-[var(--text-secondary)]">
                {isId ? 'Total Poin' : 'Total Points'}
                {entry.compensationPoints > 0
                  ? ` (${isId ? 'termasuk' : 'incl.'} +${entry.compensationPoints} +M)`
                  : ''}
              </span>
              <span className="font-display text-base font-extrabold text-[var(--primary)]">
                {entry.totalPoints}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="font-semibold text-[var(--text-secondary)]">
                {isId ? 'Selisih Poin' : 'Point Diff'}
              </span>
              <span
                className={`font-display text-base font-extrabold ${
                  entry.diff > 0
                    ? 'text-[var(--success)]'
                    : entry.diff < 0
                    ? 'text-[var(--danger)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {entry.diff > 0 ? `+${entry.diff}` : entry.diff}
              </span>
            </div>
          </div>

          {/* 4. Score Statistics */}
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs">
            <div className="grid grid-cols-2 divide-x divide-[var(--border-warm)] text-center">
              <div className="px-2">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {isId ? 'Skor Dicetak / rata-rata' : 'Scored / avg'}
                </p>
                <p className="mt-0.5 font-display text-lg font-extrabold text-[var(--success)]">
                  {entry.pointsFor}{' '}
                  <span className="text-xs font-bold opacity-85">({analysis.scoredAvg})</span>
                </p>
              </div>
              <div className="px-2">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {isId ? 'Kebobolan / rata-rata' : 'Conceded / avg'}
                </p>
                <p className="mt-0.5 font-display text-lg font-extrabold text-[var(--danger)]">
                  {entry.pointsAgainst}{' '}
                  <span className="text-xs font-bold opacity-85">({analysis.concededAvg})</span>
                </p>
              </div>
            </div>
          </div>

          {/* 5. Pairings (Best Pair + Most Paired / Most Opposed) */}
          {(analysis.allPartners.length > 0 || analysis.allOpponents.length > 0) && (
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 px-1 font-display text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                <Users className="h-3.5 w-3.5 text-[var(--primary)]" />
                {isId ? 'Statistik Pasangan & Lawan' : 'Pairings'}
              </h3>

              {analysis.bestPair && (
                <div className="rounded-2xl border border-[var(--border-warm)] border-l-4 border-l-[var(--primary)] bg-[var(--bg-surface)] p-3.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
                        <Sparkles className="h-3 w-3 text-[var(--gold)]" />
                        {isId ? 'Pasangan Terbaik' : 'Best Pair'}
                      </p>
                      <p className="mt-0.5 font-display text-sm font-extrabold truncate">
                        {analysis.bestPair.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {isId
                          ? `${analysis.bestPair.games} main bersama · ${analysis.bestPair.wins}M ${analysis.bestPair.losses}K`
                          : `${analysis.bestPair.games} together · ${analysis.bestPair.wins}W ${analysis.bestPair.losses}L`}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-display text-xl font-extrabold text-[var(--success)]">
                        {analysis.bestPair.winRate}%
                      </p>
                      <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                        {isId ? 'Menang' : 'Win Rate'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {analysis.allPartners.length > 0 && (
                  <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3 shadow-xs space-y-2">
                    <p className="text-[11px] font-extrabold text-[var(--primary)]">
                      {isId ? 'Partner Terbanyak' : 'Most Paired'}
                    </p>
                    <div className="space-y-1 text-xs">
                      {analysis.allPartners.slice(0, 3).map((p, idx) => (
                        <div key={p.id} className="flex items-center justify-between gap-1">
                          <span className="truncate">
                            {idx + 1}. {p.name}
                          </span>
                          <span className="shrink-0 font-bold text-[var(--text-secondary)]">
                            {p.games}x
                          </span>
                        </div>
                      ))}
                    </div>
                    {analysis.allPartners.length > 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          haptic();
                          setListModal('partners');
                        }}
                        className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[var(--primary)] hover:underline"
                      >
                        {isId
                          ? `Lihat semua (${analysis.allPartners.length})`
                          : `View all (${analysis.allPartners.length})`}
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}

                {analysis.allOpponents.length > 0 && (
                  <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3 shadow-xs space-y-2">
                    <p className="text-[11px] font-extrabold text-[var(--primary)]">
                      {isId ? 'Lawan Terbanyak' : 'Most Opposed'}
                    </p>
                    <div className="space-y-1 text-xs">
                      {analysis.allOpponents.slice(0, 3).map((p, idx) => (
                        <div key={p.id} className="flex items-center justify-between gap-1">
                          <span className="truncate">
                            {idx + 1}. {p.name}
                          </span>
                          <span className="shrink-0 font-bold text-[var(--text-secondary)]">
                            {p.games}x
                          </span>
                        </div>
                      ))}
                    </div>
                    {analysis.allOpponents.length > 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          haptic();
                          setListModal('opponents');
                        }}
                        className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[var(--primary)] hover:underline"
                      >
                        {isId
                          ? `Lihat semua (${analysis.allOpponents.length})`
                          : `View all (${analysis.allOpponents.length})`}
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {analysis.allPartners.length > 0 && (
                <p className="px-1 text-[10px] text-[var(--text-muted)]">
                  {isId
                    ? 'Pasangan Terbaik dihitung dari minimal 2 pertandingan bermain bersama.'
                    : 'Best Pair is based on at least 2 matches played together.'}
                </p>
              )}
            </div>
          )}

          {/* 6. Rank Progression SVG Chart */}
          {plotPoints.length > 0 && (
            <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  <TrendingUp className="h-3.5 w-3.5 text-[var(--primary)]" />
                  {isId ? 'Grafik Perkembangan Peringkat' : 'Rank Progression'}
                </h3>
                <div className="flex items-center gap-2 text-[10px] font-semibold text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[var(--success)]" />
                    {isId ? 'Menang' : 'Won'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[var(--danger)]" />
                    {isId ? 'Kalah' : 'Lost'}
                  </span>
                </div>
              </div>

              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-32 overflow-visible"
                role="img"
                aria-label={isId ? 'Grafik perkembangan peringkat' : 'Rank progression chart'}
              >
                {/* Horizontal guide lines */}
                {[1, Math.ceil(maxRank / 2), maxRank].map((rVal, i) => {
                  const y =
                    padT + ((rVal - 1) / Math.max(1, maxRank - 1)) * (chartH - padT - padB);
                  return (
                    <g key={i}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity={0.12}
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="9"
                        fill="currentColor"
                        opacity={0.55}
                      >
                        #{rVal}
                      </text>
                    </g>
                  );
                })}

                {plotPoints.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylinePoints}
                  />
                )}

                {plotPoints.map((pt, i) => (
                  <g key={i}>
                    <text
                      x={pt.x}
                      y={pt.y - 8}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="var(--text-primary)"
                    >
                      #{pt.rank}
                    </text>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={4.5}
                      stroke="var(--bg-surface)"
                      strokeWidth="1.5"
                      fill={
                        pt.outcome === 'W'
                          ? 'var(--success)'
                          : pt.outcome === 'L'
                          ? 'var(--danger)'
                          : 'var(--text-muted)'
                      }
                    />
                  </g>
                ))}
              </svg>
            </div>
          )}

          {/* 7. Games History */}
          <div className="space-y-2">
            <h3 className="px-1 font-display text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              {isId
                ? `Riwayat Pertandingan (${analysis.history.length})`
                : `Games History (${analysis.history.length})`}
            </h3>

            {analysis.history.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 text-center text-xs text-[var(--text-muted)]">
                {isId ? 'Belum ada pertandingan selesai.' : 'No finished matches yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {analysis.history.map((item) => (
                  <div
                    key={item.match.id}
                    className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3 shadow-xs space-y-2"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-[var(--text-muted)] uppercase">
                        {formatRoundLabel(
                          { number: item.roundNumber, label: item.roundLabel },
                          isId
                        )}{' '}
                        · {item.match.courtName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-extrabold ${
                          item.outcome === 'W'
                            ? 'bg-[var(--success-soft)] text-[var(--success)]'
                            : item.outcome === 'L'
                            ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                        }`}
                      >
                        {item.outcome === 'W'
                          ? isId
                            ? 'Menang'
                            : 'Won'
                          : item.outcome === 'L'
                          ? isId
                            ? 'Kalah'
                            : 'Lost'
                          : isId
                          ? 'Seri'
                          : 'Tie'}
                      </span>
                    </div>

                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold text-[var(--primary)]">
                          {isId ? 'Tim Anda' : 'Your team'}
                        </p>
                        <p className="font-bold truncate">{item.yourTeamNames.join(' & ')}</p>
                      </div>

                      <div className="rounded-xl bg-[var(--bg-elevated)] px-2.5 py-1 font-display text-sm font-extrabold text-[var(--primary)] shrink-0">
                        {item.scoreFor} - {item.scoreAgainst}
                      </div>

                      <div className="min-w-0 text-right">
                        <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                          {isId ? 'Lawan' : 'Opponents'}
                        </p>
                        <p className="font-bold truncate">{item.opponentNames.join(' & ')}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* All Partners / All Opponents Sub-Modal */}
      {listModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            e.stopPropagation();
            setListModal(null);
          }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[80dvh] overflow-y-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3 shadow-2xl animate-mc-pop"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-extrabold text-[var(--primary)]">
                {listModal === 'partners'
                  ? isId
                    ? 'Semua Partner di Turnamen Ini'
                    : 'All partners in this tournament'
                  : isId
                  ? 'Semua Lawan di Turnamen Ini'
                  : 'All opponents in this tournament'}
              </h4>
              <button
                type="button"
                onClick={() => setListModal(null)}
                aria-label={isId ? 'Tutup daftar' : 'Close list'}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[var(--border-warm)]">
              <table className="w-full text-xs">
                <thead className="border-b border-[var(--border-warm)] bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2 pl-3 pr-2 text-left">{isId ? 'Nama' : 'Name'}</th>
                    <th className="py-2 px-1.5 text-center">{isId ? 'Main' : 'G'}</th>
                    <th className="py-2 px-1.5 text-center">{isId ? 'M-K-S' : 'W-L-T'}</th>
                    <th className="py-2 pr-3 pl-1.5 text-right">{isId ? 'Menang%' : 'WR'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-warm)]">
                  {(listModal === 'partners' ? analysis.allPartners : analysis.allOpponents).map(
                    (row) => (
                      <tr key={row.id}>
                        <td className="py-2 pl-3 pr-2 font-bold">{row.name}</td>
                        <td className="py-2 px-1.5 text-center">{row.games}</td>
                        <td className="py-2 px-1.5 text-center whitespace-nowrap">
                          {row.wins}-{row.losses}-{row.ties}
                        </td>
                        <td className="py-2 pr-3 pl-1.5 text-right font-bold text-[var(--primary)]">
                          {row.winRate}%
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
