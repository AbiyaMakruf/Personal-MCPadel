'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ChevronUp,
  ExternalLink,
  EyeOff,
  Info,
  Instagram,
  Layers,
  LayoutList,
  MapPin,
  MessageCircle,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import PhotoLightboxModal from '@/components/PhotoLightboxModal';
import DocPhotoThumb from '@/components/DocPhotoThumb';
import PlayerAnalysisModal from '@/components/PlayerAnalysisModal';
import TournamentInfoModal from '@/components/TournamentInfoModal';
import { useApp } from '@/context/AppContext';
import { decodeCompactLiveLink } from '@/lib/storage';
import { computeLeaderboard, formatRoundLabel, getFormatDef } from '@/lib/matchmaker';
import { LeaderboardEntry, Tournament } from '@/types/tournament';

function LiveTournamentContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { tournaments, hydrated, settings } = useApp();

  const [dbTournament, setDbTournament] = useState<Tournament | null>(null);
  const [dbChecked, setDbChecked] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const userSelectedRoundRef = useRef(false);

  const [tab, setTab] = useState<'rounds' | 'leaderboard' | 'docs'>('rounds');
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [selectedRoundIdx, setSelectedRoundIdx] = useState(0);
  const [collapsedRounds, setCollapsedRounds] = useState<Record<string, boolean>>({});
  const [lightboxPhotoIdx, setLightboxPhotoIdx] = useState<number | null>(null);
  const [selectedAnalysisEntry, setSelectedAnalysisEntry] = useState<LeaderboardEntry | null>(
    null
  );
  const [showInfo, setShowInfo] = useState(false);

  const pickActiveRoundIdx = (t: Tournament) => {
    if (!t.rounds || t.rounds.length === 0) return 0;
    const activeIdx = t.rounds.findIndex((r) => r.matches.some((m) => !m.finished));
    return activeIdx >= 0 ? activeIdx : t.rounds.length - 1;
  };

  const fetchLatestTournament = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch(`/api/tournaments/${params.id}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data?.tournament) {
            setDbTournament(data.tournament);
            setLastSyncedAt(new Date());
            if (!userSelectedRoundRef.current) {
              setSelectedRoundIdx(pickActiveRoundIdx(data.tournament));
            }
          }
        }
      } catch {
        // ignore transient network errors during background polling
      } finally {
        setDbChecked(true);
        if (isManual) setRefreshing(false);
      }
    },
    [params.id]
  );

  useEffect(() => {
    fetchLatestTournament(false);

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchLatestTournament(false);
      }
    }, 6000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchLatestTournament(false);
      }
    };
    const handlePullRefresh = () => {
      fetchLatestTournament(true);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('mcpadel:refresh', handlePullRefresh);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('mcpadel:refresh', handlePullRefresh);
    };
  }, [fetchLatestTournament]);

  useEffect(() => {
    if (tab === 'docs') {
      fetchLatestTournament(false);
    }
  }, [tab, fetchLatestTournament]);

  const encoded = searchParams.get('d') || searchParams.get('data');
  const decoded = useMemo(() => (encoded ? decodeCompactLiveLink(encoded) : null), [encoded]);
  const local = tournaments.find((t) => t.id === params.id);
  const tournament = dbTournament || decoded || local || null;

  const isId = settings.language === 'id';

  const leaderboard = useMemo(
    () => (tournament ? computeLeaderboard(tournament) : []),
    [tournament]
  );

  if ((!hydrated || !dbChecked) && !decoded && !local) {
    return (
      <AppShell title="MC Padel Live" publicMode hideBottomNav>
        <div className="h-40 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse" />
      </AppShell>
    );
  }

  if (!tournament) {
    return (
      <AppShell title="MC Padel Live" publicMode hideBottomNav>
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
          <img
            src="/logo.jpeg"
            alt="MC Padel"
            className="mx-auto h-14 w-14 rounded-full object-cover ring-2 ring-[var(--gold)]"
          />
          <h1 className="font-display text-lg font-bold text-[var(--primary)]">
            {isId ? 'Live Match Tidak Ditemukan' : 'Live Match Not Found'}
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            {isId
              ? 'Pastikan Anda membuka link live terbaru yang dibagikan oleh organizer MC Padel.'
              : 'Please make sure you opened the latest live link shared by the MC Padel organizer.'}
          </p>
        </div>
      </AppShell>
    );
  }

  const formatDef = getFormatDef(tournament.format);
  const pMap = new Map(tournament.participants.map((p) => [p.id, p]));
  const currentRound = tournament.rounds[selectedRoundIdx] || tournament.rounds[0];

  const isLeaderboardHidden =
    tournament.settings.hidePublicLeaderboard &&
    !tournament.leaderboardRevealed &&
    tournament.status !== 'finished';

  return (
    <AppShell
      title={tournament.name}
      publicMode
      rightActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowInfo(true)}
            aria-label={isId ? 'Info turnamen' : 'Tournament info'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)]"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => fetchLatestTournament(true)}
            aria-label={isId ? 'Muat ulang skor terbaru' : 'Refresh live scores'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-1 text-[10px] font-extrabold uppercase text-[var(--success)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)] animate-pulse" />
            {isId ? 'Langsung' : 'Live'}
          </span>
        </div>
      }
    >
      {/* Header Summary (hidden on Documentation tab) */}
      {tab !== 'docs' && (
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-3 py-1 text-xs font-bold text-[#F7F2E7]">
              <Trophy className="h-3.5 w-3.5 text-[var(--gold)]" />
              {formatDef.name}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                tournament.status === 'active'
                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                  : 'bg-[var(--gold-soft)] text-[var(--primary)]'
              }`}
            >
              {tournament.status === 'active'
                ? isId
                  ? 'Aktif'
                  : 'Active'
                : isId
                ? 'Selesai'
                : 'Finished'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
            <span>{new Date(tournament.date).toLocaleString(isId ? 'id-ID' : 'en-US')}</span>
            {tournament.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                {tournament.location}
              </span>
            )}
            <span>
              · {tournament.participants.length} {isId ? 'Pemain' : 'Players'}
            </span>
            <span>
              · {tournament.rounds.length} {isId ? 'Ronde' : 'Rounds'}
            </span>
            <span>
              · {tournament.courts.length} {isId ? 'Lapangan' : 'Courts'}
            </span>
            {lastSyncedAt && (
              <span>
                · {isId ? 'Sinkron' : 'Synced'}{' '}
                {lastSyncedAt.toLocaleTimeString(isId ? 'id-ID' : 'en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      {tab === 'rounds' ? (
        <div className="mt-4 space-y-4 pb-24">
          {/* Toolbar: Rounds Heading + Collapse All + View Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Ronde Pertandingan' : 'Match Rounds'}
            </h2>
            <div className="flex items-center gap-1.5">
              {viewMode === 'all' && tournament.rounds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const allCollapsedNow = tournament.rounds.every((r) =>
                      Boolean(collapsedRounds[r.id])
                    );
                    const next: Record<string, boolean> = {};
                    tournament.rounds.forEach((r) => {
                      next[r.id] = !allCollapsedNow;
                    });
                    setCollapsedRounds(next);
                  }}
                  className="flex items-center gap-1 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-bold"
                >
                  {tournament.rounds.every((r) => Boolean(collapsedRounds[r.id])) ? (
                    <>
                      <ChevronsUpDown className="h-3.5 w-3.5 text-[var(--primary)]" />
                      {isId ? 'Buka Semua' : 'Expand All'}
                    </>
                  ) : (
                    <>
                      <ChevronsDownUp className="h-3.5 w-3.5 text-[var(--primary)]" />
                      {isId ? 'Tutup Semua' : 'Collapse All'}
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewMode(viewMode === 'single' ? 'all' : 'single')}
                className="flex items-center gap-1.5 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold"
              >
                <LayoutList className="h-3.5 w-3.5 text-[var(--primary)]" />
                {viewMode === 'single'
                  ? isId
                    ? 'Semua Ronde'
                    : 'All Rounds'
                  : isId
                  ? 'Per Ronde'
                  : 'Single Round'}
              </button>
            </div>
          </div>

          {viewMode === 'single' ? (
            <>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {tournament.rounds.map((r, idx) => {
                  const allDone = r.matches.every((m) => m.finished);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        userSelectedRoundRef.current = true;
                        setSelectedRoundIdx(idx);
                      }}
                      className={`shrink-0 flex items-center gap-1 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                        selectedRoundIdx === idx
                          ? 'bg-[var(--primary)] text-[#F7F2E7]'
                          : 'border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{r.label ? formatRoundLabel(r, isId) : `${r.number}`}</span>
                      {allDone && <CheckCircle2 className="h-3 w-3 text-[var(--gold)]" />}
                    </button>
                  );
                })}
              </div>

              {currentRound && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      {tournament.rounds.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={selectedRoundIdx <= 0}
                            onClick={() => {
                              userSelectedRoundRef.current = true;
                              setSelectedRoundIdx((i) => Math.max(0, i - 1));
                            }}
                            aria-label={isId ? 'Ronde sebelumnya' : 'Previous round'}
                            className="flex h-7 w-7 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--primary)] disabled:opacity-35"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={selectedRoundIdx >= tournament.rounds.length - 1}
                            onClick={() => {
                              userSelectedRoundRef.current = true;
                              setSelectedRoundIdx((i) => Math.min(tournament.rounds.length - 1, i + 1));
                            }}
                            aria-label={isId ? 'Ronde berikutnya' : 'Next round'}
                            className="flex h-7 w-7 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--primary)] disabled:opacity-35"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <h3 className="font-display text-base font-extrabold text-[var(--primary)]">
                        {formatRoundLabel(currentRound, isId)}
                      </h3>
                    </div>
                  </div>

                  {currentRound.matches.map((match) => {
                    const aWon = match.finished && match.scoreA > match.scoreB;
                    const bWon = match.finished && match.scoreB > match.scoreA;
                    const highlight =
                      settings.winnerHighlight !== 'none'
                        ? 'bg-[var(--gold-soft)]/50 ring-2 ring-[var(--gold)]'
                        : 'bg-[var(--bg-surface-soft)]';

                    return (
                      <div
                        key={match.id}
                        className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3 sm:p-4 shadow-xs"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)] truncate">
                            {match.courtName}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              match.finished
                                ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                            }`}
                          >
                            {match.finished
                              ? isId
                                ? 'Selesai'
                                : 'Finished'
                              : isId
                              ? 'Berlangsung'
                              : 'In Progress'}
                          </span>
                        </div>

                        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-2.5">
                          <div
                            className={`min-w-0 rounded-2xl p-2 ${
                              aWon ? highlight : 'bg-[var(--bg-surface-soft)]'
                            }`}
                          >
                            {match.sideA.map((pid) => (
                              <p key={pid} className="text-xs sm:text-sm font-bold truncate">
                                {pMap.get(pid)?.name || (isId ? 'Pemain' : 'Player')}
                              </p>
                            ))}
                          </div>

                          <div className="flex items-center gap-1 font-display text-base sm:text-lg font-extrabold shrink-0">
                            <span
                              className={`flex h-9 min-w-[2.1rem] items-center justify-center rounded-xl px-1.5 ${
                                aWon
                                  ? 'bg-[var(--primary)] text-[#F7F2E7]'
                                  : 'bg-[var(--bg-elevated)]'
                              }`}
                            >
                              {String(match.scoreA).padStart(2, '0')}
                            </span>
                            <span className="text-xs text-[var(--text-muted)]">-</span>
                            <span
                              className={`flex h-9 min-w-[2.1rem] items-center justify-center rounded-xl px-1.5 ${
                                bWon
                                  ? 'bg-[var(--primary)] text-[#F7F2E7]'
                                  : 'bg-[var(--bg-elevated)]'
                              }`}
                            >
                              {String(match.scoreB).padStart(2, '0')}
                            </span>
                          </div>

                          <div
                            className={`min-w-0 rounded-2xl p-2 text-right ${
                              bWon ? highlight : 'bg-[var(--bg-surface-soft)]'
                            }`}
                          >
                            {match.sideB.map((pid) => (
                              <p key={pid} className="text-xs sm:text-sm font-bold truncate">
                                {pMap.get(pid)?.name || (isId ? 'Pemain' : 'Player')}
                              </p>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {(() => {
                    const awayParticipants = tournament.participants.filter(
                      (p) => p.attendance === 'inactive' || p.attendance === 'left'
                    );
                    if (currentRound.restingIds.length === 0 && awayParticipants.length === 0) {
                      return null;
                    }
                    return (
                      <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs space-y-2">
                        {currentRound.restingIds.length > 0 && (
                          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                            <span className="font-extrabold text-[var(--text-secondary)]">
                              {isId ? 'Pemain Istirahat:' : 'Rest Players:'}
                            </span>
                            <span className="font-medium text-[var(--text-primary)]">
                              {currentRound.restingIds
                                .map((id) => pMap.get(id)?.name || (isId ? 'Pemain' : 'Player'))
                                .join(', ')}
                            </span>
                          </div>
                        )}
                        {awayParticipants.length > 0 && (
                          <div
                            className={`flex flex-wrap items-center gap-1.5 ${
                              currentRound.restingIds.length > 0
                                ? 'border-t border-[var(--border-warm)] pt-2'
                                : ''
                            }`}
                          >
                            <span className="font-extrabold text-[var(--text-secondary)]">
                              {isId ? 'Belum Datang / Absen:' : 'Away Players:'}
                            </span>
                            {awayParticipants.map((ap) => (
                              <span
                                key={ap.id}
                                className="rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]"
                              >
                                {ap.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {tournament.rounds.map((rnd) => {
                const isCollapsed = Boolean(collapsedRounds[rnd.id]);
                const finishedCount = rnd.matches.filter((m) => m.finished).length;
                const awayParticipants = tournament.participants.filter(
                  (p) => p.attendance === 'inactive' || p.attendance === 'left'
                );

                return (
                  <div
                    key={rnd.id}
                    className="space-y-3 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)]/55 p-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedRounds((prev) => ({ ...prev, [rnd.id]: !prev[rnd.id] }))
                      }
                      className="flex w-full items-center justify-between px-1 text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <h3 className="font-display text-base font-extrabold text-[var(--primary)] truncate">
                          {formatRoundLabel(rnd, isId)}
                        </h3>
                        <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] shrink-0">
                          {finishedCount}/{rnd.matches.length}
                        </span>
                      </div>
                      {isCollapsed ? (
                        <ChevronDown className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                      )}
                    </button>

                    {!isCollapsed && (
                      <div className="space-y-3">
                        {rnd.matches.map((match) => {
                          const aWon = match.finished && match.scoreA > match.scoreB;
                          const bWon = match.finished && match.scoreB > match.scoreA;
                          const highlight =
                            settings.winnerHighlight !== 'none'
                              ? 'bg-[var(--gold-soft)]/50 ring-2 ring-[var(--gold)]'
                              : 'bg-[var(--bg-surface-soft)]';

                          return (
                            <div
                              key={match.id}
                              className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3 sm:p-4 shadow-xs"
                            >
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)] truncate">
                                  {match.courtName}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    match.finished
                                      ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                      : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                                  }`}
                                >
                                  {match.finished
                                    ? isId
                                      ? 'Selesai'
                                      : 'Finished'
                                    : isId
                                    ? 'Berlangsung'
                                    : 'In Progress'}
                                </span>
                              </div>

                              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-2.5">
                                <div
                                  className={`min-w-0 rounded-2xl p-2 ${
                                    aWon ? highlight : 'bg-[var(--bg-surface-soft)]'
                                  }`}
                                >
                                  {match.sideA.map((pid) => (
                                    <p key={pid} className="text-xs sm:text-sm font-bold truncate">
                                      {pMap.get(pid)?.name || (isId ? 'Pemain' : 'Player')}
                                    </p>
                                  ))}
                                </div>

                                <div className="flex items-center gap-1 font-display text-base sm:text-lg font-extrabold shrink-0">
                                  <span
                                    className={`flex h-9 min-w-[2.1rem] items-center justify-center rounded-xl px-1.5 ${
                                      aWon
                                        ? 'bg-[var(--primary)] text-[#F7F2E7]'
                                        : 'bg-[var(--bg-elevated)]'
                                    }`}
                                  >
                                    {String(match.scoreA).padStart(2, '0')}
                                  </span>
                                  <span className="text-xs text-[var(--text-muted)]">-</span>
                                  <span
                                    className={`flex h-9 min-w-[2.1rem] items-center justify-center rounded-xl px-1.5 ${
                                      bWon
                                        ? 'bg-[var(--primary)] text-[#F7F2E7]'
                                        : 'bg-[var(--bg-elevated)]'
                                    }`}
                                  >
                                    {String(match.scoreB).padStart(2, '0')}
                                  </span>
                                </div>

                                <div
                                  className={`min-w-0 rounded-2xl p-2 text-right ${
                                    bWon ? highlight : 'bg-[var(--bg-surface-soft)]'
                                  }`}
                                >
                                  {match.sideB.map((pid) => (
                                    <p key={pid} className="text-xs sm:text-sm font-bold truncate">
                                      {pMap.get(pid)?.name || (isId ? 'Pemain' : 'Player')}
                                    </p>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {(rnd.restingIds.length > 0 || awayParticipants.length > 0) && (
                          <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs space-y-2">
                            {rnd.restingIds.length > 0 && (
                              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                                <span className="font-extrabold text-[var(--text-secondary)]">
                                  {isId ? 'Pemain Istirahat:' : 'Rest Players:'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)]">
                                  {rnd.restingIds
                                    .map((id) => pMap.get(id)?.name || (isId ? 'Pemain' : 'Player'))
                                    .join(', ')}
                                </span>
                              </div>
                            )}
                            {awayParticipants.length > 0 && (
                              <div
                                className={`flex flex-wrap items-center gap-1.5 ${
                                  rnd.restingIds.length > 0
                                    ? 'border-t border-[var(--border-warm)] pt-2'
                                    : ''
                                }`}
                              >
                                <span className="font-extrabold text-[var(--text-secondary)]">
                                  {isId ? 'Belum Datang / Absen:' : 'Away Players:'}
                                </span>
                                {awayParticipants.map((ap) => (
                                  <span
                                    key={ap.id}
                                    className="rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]"
                                  >
                                    {ap.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'leaderboard' ? (
        <div className="mt-4 space-y-3 pb-24">
          {!isLeaderboardHidden && (
            <p className="px-1 text-[11px] text-[var(--text-muted)]">
              {isId
                ? 'Ketuk nama pemain untuk melihat analisis pertandingan'
                : 'Tap any player to view full player analysis'}
            </p>
          )}
          {isLeaderboardHidden ? (
            <div className="rounded-3xl border border-[var(--gold)]/60 bg-[var(--bg-surface)] p-8 text-center space-y-2">
              <EyeOff className="mx-auto h-9 w-9 text-[var(--gold)]" />
              <h2 className="font-display text-base font-bold">
                {isId ? 'Klasemen Disembunyikan' : 'Leaderboard Hidden'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {isId
                  ? 'Klasemen akan terlihat setelah turnamen selesai atau dibuka oleh organizer.'
                  : 'Standings will become visible once the tournament finishes or is revealed by the organizer.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
                <table className="w-full text-xs">
                  <thead className="border-b border-[var(--border-warm)] bg-[var(--bg-elevated)] text-[11px] uppercase text-[var(--text-secondary)]">
                    <tr>
                      <th className="py-3 pl-3 pr-1.5 text-left">#</th>
                      <th className="py-3 px-1.5 text-left">{isId ? 'Pemain' : 'Player'}</th>
                      <th className="py-3 px-1.5 text-center">{isId ? 'Main' : 'G'}</th>
                      <th className="py-3 px-1.5 text-center">{isId ? 'M-K-S' : 'W-L-T'}</th>
                      <th className="py-3 px-1.5 text-center">{isId ? 'Sel' : 'Diff'}</th>
                      <th className="py-3 px-1.5 text-center">+M</th>
                      <th className="py-3 px-1.5 text-right">{isId ? 'Poin' : 'P'}</th>
                      <th className="py-3 pr-3 pl-1 text-right">{isId ? 'Menang%' : 'WR'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-warm)]">
                    {leaderboard.map((entry) => (
                      <tr
                        key={entry.participantId}
                        onClick={() => setSelectedAnalysisEntry(entry)}
                        className={`cursor-pointer transition hover:bg-[var(--bg-surface-soft)] active:bg-[var(--bg-elevated)] ${
                          entry.rank === 1 ? 'bg-[var(--gold-soft)]/35 font-semibold' : ''
                        }`}
                      >
                        <td className="py-3 pl-3 pr-1.5 font-display font-extrabold text-[var(--primary)]">
                          {entry.rank}
                        </td>
                        <td className="py-3 px-1.5 font-bold">
                          <span className="underline decoration-[var(--border-strong)]/60 underline-offset-2">
                            {entry.name}
                          </span>
                          {(((entry.joinedAtRound ?? 1) > 1 && entry.attendance !== 'inactive') ||
                            entry.attendance === 'left' ||
                            entry.attendance === 'inactive') && (
                            <div className="mt-0.5 flex flex-wrap gap-1">
                              {(entry.joinedAtRound ?? 1) > 1 && entry.attendance !== 'inactive' && (
                                <span className="inline-flex items-center rounded-full bg-[var(--gold-soft)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--primary)]">
                                  {isId ? 'Masuk' : 'Join'} R#{entry.joinedAtRound}
                                </span>
                              )}
                              {entry.attendance === 'left' && (
                                <span className="inline-flex items-center rounded-full bg-[var(--danger-soft)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--danger)]">
                                  {entry.leftAtRound
                                    ? `${isId ? 'Keluar' : 'Left'} R#${entry.leftAtRound}`
                                    : isId
                                    ? 'Keluar'
                                    : 'Left'}
                                </span>
                              )}
                              {entry.attendance === 'inactive' && (
                                <span className="inline-flex items-center rounded-full bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--text-secondary)]">
                                  {isId ? 'Belum Datang' : 'Not Arrived'}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-1.5 text-center">{entry.gamesPlayed}</td>
                        <td className="py-3 px-1.5 text-center whitespace-nowrap">
                          {entry.wins}-{entry.losses}-{entry.ties}
                        </td>
                        <td
                          className={`py-3 px-1.5 text-center font-semibold ${
                            entry.diff > 0
                              ? 'text-[var(--success)]'
                              : entry.diff < 0
                              ? 'text-[var(--danger)]'
                              : ''
                          }`}
                        >
                          {entry.diff > 0 ? `+${entry.diff}` : entry.diff}
                        </td>
                        <td className="py-3 px-1.5 text-center text-[var(--text-muted)]">
                          {entry.compensationPoints}
                        </td>
                        <td className="py-3 px-1.5 text-right font-display text-sm font-extrabold text-[var(--primary)]">
                          {entry.totalPoints}
                        </td>
                        <td className="py-3 pr-3 pl-1 text-right text-[var(--text-secondary)]">
                          {entry.winRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Leaderboard Legend Card */}
              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-4 py-3 text-[11px] text-[var(--text-secondary)] grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 shadow-xs">
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 font-extrabold text-[var(--primary)]">
                    {isId ? 'Main' : 'G'}
                  </span>
                  <span>
                    = {isId ? 'Total pertandingan dimainkan' : 'Total matches played'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 font-extrabold text-[var(--primary)]">
                    {isId ? 'M-K-S' : 'W-L-T'}
                  </span>
                  <span>= {isId ? 'Menang - Kalah - Seri' : 'Win - Losses - Ties'}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 font-extrabold text-[var(--primary)]">
                    {isId ? 'Menang%' : 'WR'}
                  </span>
                  <span>= {isId ? 'Persentase kemenangan' : 'Win Rate'}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 font-extrabold text-[var(--primary)]">
                    {isId ? 'Sel' : 'Diff'}
                  </span>
                  <span>
                    = {isId ? 'Selisih poin (Cetak - Kebobolan)' : 'Point Difference (For - Against)'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 font-extrabold text-[var(--primary)]">+M</span>
                  <span>
                    = {isId ? 'Poin kompensasi karena main lebih sedikit' : 'Compensation points for fewer matches played'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 font-extrabold text-[var(--primary)]">
                    {isId ? 'Poin' : 'P'}
                  </span>
                  <span>= {isId ? 'Total poin klasemen (termasuk +M)' : 'Total standings points (incl. +M)'}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-1 space-y-4 pb-4">
          {tournament.photos && tournament.photos.length > 0 ? (
            <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3 shadow-xs">
              <h3 className="font-display text-sm font-extrabold flex items-center gap-2">
                <Camera className="h-4 w-4 text-[var(--primary)]" />
                {isId ? 'Dokumentasi Pertandingan' : 'Match Documentation'} ({tournament.photos.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {tournament.photos.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setLightboxPhotoIdx(idx)}
                    aria-label={`${isId ? 'Buka foto' : 'Open photo'} ${idx + 1}`}
                    className="group block w-full overflow-hidden rounded-2xl border border-[var(--border-warm)] cursor-pointer focus:outline-none"
                  >
                    <DocPhotoThumb
                      src={src}
                      alt={`${isId ? 'Dokumentasi' : 'Doc'} ${idx + 1}`}
                      heightClass="h-32"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-8 text-center space-y-2 shadow-xs">
              <Camera className="mx-auto h-9 w-9 text-[var(--gold)]" />
              <h2 className="font-display text-base font-bold">
                {isId ? 'Belum Ada Dokumentasi' : 'No Documentation Yet'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {isId
                  ? 'Foto keseruan pertandingan akan muncul di sini setelah diunggah oleh organizer.'
                  : 'Match photos will appear here once uploaded by the organizer.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* MC Padel Community Links (only shown on Documentation tab) */}
      {tab === 'docs' && (
        <section className="mb-24 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-extrabold text-[var(--primary)]">
                {isId ? 'Gabung Komunitas MC Padel' : 'Join MC Padel Community'}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {isId
                  ? 'Gabung mabar rutin, info turnamen & update komunitas MC Padel'
                  : 'Join weekly mabar sessions, tournaments & MC Padel community updates'}
              </p>
            </div>
            <img
              src="/logo.jpeg"
              alt="MC Padel"
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-[var(--gold)]"
            />
          </div>

          <div className="space-y-2">
            <a
              href="https://reclub.co/clubs/@mc-padel-2"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--primary)] hover:bg-[var(--bg-elevated)]"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Users className="h-4 w-4" />
                </span>
                <span className="truncate">Reclub · @mc-padel-2</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            </a>

            <a
              href="https://chat.whatsapp.com/HZ9QaFfHB3B8Y0kssdcsFJ?mode=gi_t"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--primary)] hover:bg-[var(--bg-elevated)]"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <span className="truncate">
                  {isId ? 'Grup WhatsApp · MC Padel' : 'WhatsApp Group · MC Padel'}
                </span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            </a>

            <a
              href="https://www.instagram.com/mcpadelbandung"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--primary)] hover:bg-[var(--bg-elevated)]"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--gold-soft)] text-[var(--primary)]">
                  <Instagram className="h-4 w-4" />
                </span>
                <span className="truncate">Instagram · @mcpadelbandung</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            </a>
          </div>
        </section>
      )}

      {/* Read-only Bottom Tabs */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-warm)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid h-16 max-w-2xl grid-cols-3 gap-1.5 px-3 py-1.5">
          <button
            type="button"
            onClick={() => setTab('rounds')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[10px] font-extrabold transition ${
              tab === 'rounds'
                ? 'bg-[var(--primary)] text-[#F7F2E7]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span className="truncate">{isId ? 'Ronde' : 'Rounds'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[10px] font-extrabold transition ${
              tab === 'leaderboard'
                ? 'bg-[var(--primary)] text-[#F7F2E7]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Award className="h-4 w-4 shrink-0 text-[var(--gold)]" />
            <span className="truncate">{isId ? 'Klasemen' : 'Leaderboard'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('docs')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[10px] font-extrabold transition ${
              tab === 'docs'
                ? 'bg-[var(--primary)] text-[#F7F2E7]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <span className="flex items-center gap-1 shrink-0">
              <Camera className="h-4 w-4 shrink-0" />
              {(tournament.photos?.length || 0) > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[9px] font-extrabold ${
                    tab === 'docs'
                      ? 'bg-[#F7F2E7] text-[var(--primary)]'
                      : 'bg-[var(--gold-soft)] text-[var(--primary)]'
                  }`}
                >
                  {tournament.photos?.length}
                </span>
              )}
            </span>
            <span className="truncate">{isId ? 'Dokumentasi' : 'Documentation'}</span>
          </button>
        </div>
      </nav>

      {lightboxPhotoIdx !== null && tournament.photos && tournament.photos.length > 0 && (
        <PhotoLightboxModal
          photos={tournament.photos}
          activeIndex={lightboxPhotoIdx}
          tournamentName={tournament.name}
          onChangeIndex={setLightboxPhotoIdx}
          onClose={() => setLightboxPhotoIdx(null)}
        />
      )}

      {selectedAnalysisEntry && (
        <PlayerAnalysisModal
          tournament={tournament}
          entry={selectedAnalysisEntry}
          onClose={() => setSelectedAnalysisEntry(null)}
        />
      )}

      {showInfo && (
        <TournamentInfoModal tournament={tournament} onClose={() => setShowInfo(false)} />
      )}
    </AppShell>
  );
}

export default function LiveTournamentPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="MC Padel Live" publicMode hideBottomNav>
          <div className="h-40 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse" />
        </AppShell>
      }
    >
      <LiveTournamentContent />
    </Suspense>
  );
}
