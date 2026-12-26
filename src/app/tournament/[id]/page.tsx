'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { upload } from '@vercel/blob/client';
import {
  Activity,
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ChevronUp,
  Copy,
  Disc,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Flag,
  HelpCircle,
  Info,
  Layers,
  LayoutList,
  Link2,
  ListChecks,
  Loader2,
  Lock,
  Minus,
  MoreVertical,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sliders,
  Trash2,
  Trophy,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import SelectField from '@/components/SelectField';
import ScoreboardModal from '@/components/ScoreboardModal';
import ShareModal from '@/components/ShareModal';
import LinkPlayersModal from '@/components/LinkPlayersModal';
import SpinWheelModal from '@/components/SpinWheelModal';
import SimulationModal from '@/components/SimulationModal';
import ManageParticipantsModal from '@/components/ManageParticipantsModal';
import PhotoLightboxModal from '@/components/PhotoLightboxModal';
import DocPhotoThumb from '@/components/DocPhotoThumb';
import PlayerAnalysisModal from '@/components/PlayerAnalysisModal';
import TournamentInfoModal from '@/components/TournamentInfoModal';
import {
  ExportExcelModal,
  ExportPdfModal,
  ShareAdminModal,
} from '@/components/ExportModals';
import { useApp } from '@/context/AppContext';
import { decodeCompactLiveLink, generateShortCode } from '@/lib/storage';
import {
  advanceKnockoutWinners,
  computeLeaderboard,
  formatRoundLabel,
  generateGroupKnockoutPhase,
  generateRounds,
  getFormatDef,
  isDynamicRankingFormat,
  reshuffleTournamentRounds,
  uid,
} from '@/lib/matchmaker';
import { LeaderboardEntry, Match, Round, TiebreakingRule, Tournament } from '@/types/tournament';

function TournamentDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    tournaments,
    hydrated,
    isAuthenticated,
    addTournament,
    updateTournament: ctxUpdateTournament,
    replaceTournamentLocal,
    deleteTournament,
    duplicateTournament,
    settings,
    haptic,
    currentAccount,
    isDemo,
    canUploadDocs,
  } = useApp();

  const isId = settings.language === 'id';

  const encodedData = searchParams.get('d') || searchParams.get('data');
  const adminKeyParam = searchParams.get('k');
  const decodedShared = useMemo(() => {
    if (!encodedData) return null;
    return decodeCompactLiveLink(encodedData);
  }, [encodedData]);

  const localTournament = tournaments.find((t) => t.id === params.id);
  const [remoteTournament, setRemoteTournament] = useState<Tournament | null>(null);
  const [remoteChecked, setRemoteChecked] = useState(false);
  const fallbackAdminKey = useMemo(() => generateShortCode(6), []);

  useEffect(() => {
    if (localTournament) {
      setRemoteChecked(true);
      return;
    }
    let active = true;
    fetch(`/api/tournaments/${params.id}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.tournament) {
          setRemoteTournament(data.tournament);
        }
        setRemoteChecked(true);
      })
      .catch(() => {
        if (active) setRemoteChecked(true);
      });
    return () => {
      active = false;
    };
  }, [params.id, localTournament]);

  const tournament = localTournament || remoteTournament || decodedShared;
  const importedRef = useRef(false);

  const hasValidKey = Boolean(
    adminKeyParam && tournament?.adminKey && adminKeyParam === tournament.adminKey
  );
  const isCoAdminSession = !isAuthenticated && hasValidKey;

  const updateTournament = (id: string, updater: (prev: Tournament) => Tournament) => {
    if (localTournament) {
      ctxUpdateTournament(id, updater);
      return;
    }
    if (remoteTournament && remoteTournament.id === id) {
      const previousUpdatedAt = remoteTournament.updatedAt;
      const updated = { ...updater(remoteTournament), updatedAt: new Date().toISOString() };
      setRemoteTournament(updated);
      fetch(`/api/tournaments/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tournament: updated, expectedUpdatedAt: previousUpdatedAt }),
        keepalive: true,
        cache: 'no-store',
      })
        .then(async (res) => {
          if (res.status === 409) {
            const data = await res.json().catch(() => null);
            const serverLatest = data?.tournament as Tournament | undefined;
            if (serverLatest) {
              const merged = { ...updater(serverLatest), updatedAt: new Date().toISOString() };
              setRemoteTournament(merged);
              fetch(`/api/tournaments/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  tournament: merged,
                  expectedUpdatedAt: serverLatest.updatedAt,
                }),
                keepalive: true,
                cache: 'no-store',
              }).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    if (!hydrated || !isAuthenticated || localTournament || !decodedShared || importedRef.current)
      return;
    importedRef.current = true;
    addTournament(decodedShared);
  }, [hydrated, isAuthenticated, localTournament, decodedShared, addTournament]);

  // Main UI Tabs & Views
  const [activeTab, setActiveTab] = useState<'rounds' | 'leaderboard' | 'docs'>('rounds');
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [selectedRoundIdx, setSelectedRoundIdx] = useState(0);
  const [collapsedRounds, setCollapsedRounds] = useState<Record<string, boolean>>({});

  // Modals & Menus
  const [menuOpen, setMenuOpen] = useState(false);
  const [showLinkPlayers, setShowLinkPlayers] = useState(false);
  const [activeMatch, setActiveMatch] = useState<{ match: Match; roundNumber: number } | null>(
    null
  );
  const [showShare, setShowShare] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const [showExcel, setShowExcel] = useState(false);
  const [showShareAdmin, setShowShareAdmin] = useState(false);
  const [showSimulation, setShowSimulation] = useState(false);
  const [showSpinWheel, setShowSpinWheel] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [showUnfinishConfirm, setShowUnfinishConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);
  const [duplicateName, setDuplicateName] = useState('');
  const [showMoreRounds, setShowMoreRounds] = useState(false);
  const [customRoundsInput, setCustomRoundsInput] = useState('2');
  const parsedCustomRounds =
    customRoundsInput === '' ? 0 : Math.min(20, parseInt(customRoundsInput, 10) || 0);
  const isValidCustomRounds = parsedCustomRounds >= 1;
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [editName, setEditName] = useState('');
  const [editTiebreaker, setEditTiebreaker] = useState<TiebreakingRule>('allow_tied');
  const [editDisableCompensation, setEditDisableCompensation] = useState(false);
  const [editNormalMode, setEditNormalMode] = useState<'first_to' | 'total_of'>('first_to');
  const [editNormalTarget, setEditNormalTarget] = useState(4);
  const [editPointsPerMatch, setEditPointsPerMatch] = useState<number | 'unlimited'>(21);
  const [showEditConfirm, setShowEditConfirm] = useState(false);
  const [customizeRoundId, setCustomizeRoundId] = useState<string | null>(null);
  const [selectedAnalysisEntry, setSelectedAnalysisEntry] = useState<LeaderboardEntry | null>(
    null
  );
  const [reshuffleTargetRound, setReshuffleTargetRound] = useState<Round | null>(null);
  const [pendingPhotos, setPendingPhotos] = useState<string[]>([]);
  const [lightboxPhotoIdx, setLightboxPhotoIdx] = useState<number | null>(null);
  const [deletePhotoTarget, setDeletePhotoTarget] = useState<{ src: string; idx: number } | null>(
    null
  );
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
    overallPercent: number;
    fileName: string;
  } | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [roundWarning, setRoundWarning] = useState('');

  const leaderboard = useMemo(() => {
    if (!tournament) return [];
    return computeLeaderboard(tournament);
  }, [tournament]);

  // Auto-poll server every 8s when operating as a remote Co-Admin so concurrent courts stay synced
  useEffect(() => {
    if (!hydrated || localTournament || !remoteChecked || !isCoAdminSession) return;
    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      if (activeMatch || showManage || customizeRoundId) return;
      fetch(`/api/tournaments/${params.id}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.tournament) {
            setRemoteTournament(data.tournament);
          }
        })
        .catch(() => {});
    };
    const timer = setInterval(poll, 8000);
    return () => clearInterval(timer);
  }, [
    hydrated,
    params.id,
    localTournament,
    remoteChecked,
    isCoAdminSession,
    activeMatch,
    showManage,
    customizeRoundId,
  ]);

  // Refresh tournament snapshot when user pulls to refresh from AppShell
  useEffect(() => {
    const handlePullRefresh = () => {
      fetch(`/api/tournaments/${params.id}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.tournament) {
            if (localTournament) {
              replaceTournamentLocal(data.tournament);
            } else {
              setRemoteTournament(data.tournament);
            }
          }
        })
        .catch(() => {});
    };
    window.addEventListener('mcpadel:refresh', handlePullRefresh);
    return () => window.removeEventListener('mcpadel:refresh', handlePullRefresh);
  }, [params.id, localTournament, replaceTournamentLocal]);

  if (!hydrated || (!localTournament && !remoteChecked)) {
    return (
      <AppShell title="MC Padel" showBack={!adminKeyParam} hideBottomNav publicMode={Boolean(adminKeyParam)}>
        <div className="h-40 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse" />
      </AppShell>
    );
  }

  if (!tournament) {
    return (
      <AppShell
        title={isId ? 'Tidak Ditemukan' : 'Not Found'}
        showBack={!adminKeyParam}
        hideBottomNav
        publicMode={Boolean(adminKeyParam)}
      >
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
          <p className="font-display text-lg font-bold">
            {isId ? 'Turnamen tidak ditemukan' : 'Tournament not found'}
          </p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="rounded-2xl bg-[var(--primary)] px-5 py-2.5 text-sm font-bold text-[#F7F2E7]"
          >
            {isId ? 'Kembali ke Beranda' : 'Back to Home'}
          </button>
        </div>
      </AppShell>
    );
  }

  if (adminKeyParam && !isAuthenticated && !hasValidKey) {
    return (
      <AppShell title={isId ? 'Akses Ditolak' : 'Access Denied'} hideBottomNav publicMode>
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
          <ShieldCheck className="mx-auto h-10 w-10 text-[var(--danger)]" />
          <p className="font-display text-lg font-bold text-[var(--primary)]">
            {isId ? 'Link Co-Admin Tidak Valid' : 'Invalid Co-Admin Link'}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {isId
              ? 'Link akses admin sudah direset oleh organizer utama atau kode akses salah. Minta link terbaru dari organizer MC Padel.'
              : 'This admin access link was reset by the main organizer or the access code is invalid. Ask the MC Padel organizer for the latest link.'}
          </p>
          <button
            type="button"
            onClick={() => router.push(`/live/${tournament.id}`)}
            className="rounded-2xl bg-[var(--primary)] px-5 py-2.5 text-xs font-bold text-[#F7F2E7]"
          >
            {isId ? 'Buka Live View (Penonton)' : 'Open Live View (Spectators)'}
          </button>
        </div>
      </AppShell>
    );
  }

  const isFinished = tournament.status === 'finished';
  const formatDef = getFormatDef(tournament.format);
  const pMap = new Map(tournament.participants.map((p) => [p.id, p]));
  const currentRound = tournament.rounds[selectedRoundIdx] || tournament.rounds[0];
  const customizeRound: Round | null = customizeRoundId
    ? tournament.rounds.find((r) => r.id === customizeRoundId) || null
    : null;

  const appendLog = (message: string) => ({
    id: uid('log'),
    timestamp: new Date().toISOString(),
    message,
  });

  const handleSaveMatch = (roundNumber: number, updatedMatch: Match) => {
    if (isFinished) return;
    const logMessage = `Round #${roundNumber} (${updatedMatch.courtName}): ${updatedMatch.scoreA} - ${updatedMatch.scoreB}${
      updatedMatch.finished ? ' [Finished]' : ' [Draft]'
    }`;

    const applyLocalPatch = (prev: Tournament): Tournament => {
      let nextRounds = prev.rounds.map((r) =>
        r.number === roundNumber
          ? {
              ...r,
              matches: r.matches.map((m) => (m.id === updatedMatch.id ? updatedMatch : m)),
            }
          : r
      );
      if (prev.format === 'knockout' || prev.format === 'group_stage') {
        nextRounds = advanceKnockoutWinners(nextRounds);
      }
      return {
        ...prev,
        rounds: nextRounds,
        updatedAt: new Date().toISOString(),
        logs: [appendLog(logMessage), ...prev.logs],
      };
    };

    const optimistic = applyLocalPatch(tournament);
    if (localTournament) {
      replaceTournamentLocal(optimistic);
    } else if (remoteTournament && remoteTournament.id === tournament.id) {
      setRemoteTournament(optimistic);
    }

    fetch(`/api/tournaments/${tournament.id}/match`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roundNumber,
        match: updatedMatch,
        logMessage,
      }),
    })
      .then(async (res) => {
        if (res.status === 404) {
          // Tournament hasn't been synced to server yet; seed via PUT
          await fetch(`/api/tournaments/${tournament.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tournament: optimistic }),
          }).catch(() => {});
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data?.tournament) {
            if (localTournament) replaceTournamentLocal(data.tournament);
            else setRemoteTournament(data.tournament);
          }
        }
      })
      .catch(() => {});
  };

  const handleAssignSlot = (
    roundId: string,
    matchId: string,
    side: 'sideA' | 'sideB',
    slotIdx: number,
    newPlayerId: string
  ) => {
    if (isFinished) return;
    haptic();
    updateTournament(tournament.id, (prev) => {
      if (prev.status === 'finished') return prev;
      const targetRound = prev.rounds.find((r) => r.id === roundId);
      if (!targetRound) return prev;
      const targetMatch = targetRound.matches.find((item) => item.id === matchId);
      if (!targetMatch) return prev;
      const oldPlayerId = targetMatch[side][slotIdx];
      if (!oldPlayerId || oldPlayerId === newPlayerId) return prev;

      const updatedMatches = targetRound.matches.map((item) => {
        const nextSideA = item.sideA.map((id, i) => {
          if (item.id === matchId && side === 'sideA' && i === slotIdx) {
            return newPlayerId;
          }
          if (id === newPlayerId) {
            return oldPlayerId;
          }
          return id;
        });
        const nextSideB = item.sideB.map((id, i) => {
          if (item.id === matchId && side === 'sideB' && i === slotIdx) {
            return newPlayerId;
          }
          if (id === newPlayerId) {
            return oldPlayerId;
          }
          return id;
        });
        return { ...item, sideA: nextSideA, sideB: nextSideB };
      });

      const activeIds = prev.participants
        .filter((p) => p.attendance !== 'inactive' && p.attendance !== 'left')
        .map((p) => p.id);
      const assignedIds = new Set(
        updatedMatches.flatMap((m) => [...m.sideA, ...m.sideB])
      );
      const restingIds = activeIds.filter((id) => !assignedIds.has(id));
      const updatedRound = { ...targetRound, matches: updatedMatches, restingIds };
      const hasStarted = prev.rounds.some((r) =>
        r.matches.some((m) => m.finished || m.scoreA > 0 || m.scoreB > 0)
      );

      if (
        targetRound.number === 1 &&
        !hasStarted &&
        prev.rounds.length > 1 &&
        !isDynamicRankingFormat(prev.format) &&
        prev.format !== 'knockout' &&
        prev.format !== 'group_stage'
      ) {
        const nextSubsequent = generateRounds(prev, prev.rounds.length - 1, [updatedRound]);
        return {
          ...prev,
          rounds: [updatedRound, ...nextSubsequent],
        };
      }

      return {
        ...prev,
        rounds: prev.rounds.map((r) => (r.id === roundId ? updatedRound : r)),
      };
    });
  };

  const hasTournamentStarted = tournament.rounds.some((r) =>
    r.matches.some((m) => m.finished || m.scoreA > 0 || m.scoreB > 0)
  );
  const canReshuffleTournament = !isFinished && !hasTournamentStarted;

  const handleReshuffleRound = () => {
    if (!canReshuffleTournament) return;
    haptic();
    updateTournament(tournament.id, (prev) => {
      if (prev.status === 'finished') return prev;
      const started = prev.rounds.some((r) =>
        r.matches.some((m) => m.finished || m.scoreA > 0 || m.scoreB > 0)
      );
      if (started) return prev;
      const nextRounds = reshuffleTournamentRounds(prev);
      return {
        ...prev,
        rounds: nextRounds,
        logs: [
          appendLog(
            isId
              ? 'Mengacak ulang seluruh jadwal ronde turnamen.'
              : 'Reshuffled all tournament rounds.'
          ),
          ...prev.logs,
        ],
      };
    });
  };

  const canStartGroupKnockout =
    tournament.format === 'group_stage' &&
    !isFinished &&
    tournament.rounds.length > 0 &&
    !tournament.rounds.some((r) => r.isKnockoutStage) &&
    tournament.rounds.every((r) => r.matches.every((m) => m.finished));

  const handleStartGroupKnockout = () => {
    if (!canStartGroupKnockout) return;
    haptic([15, 30, 15]);
    const nextIdx = tournament.rounds.length;
    updateTournament(tournament.id, (prev) => {
      if (prev.rounds.some((r) => r.isKnockoutStage)) return prev;
      const koRounds = generateGroupKnockoutPhase(prev);
      if (koRounds.length === 0) return prev;
      return {
        ...prev,
        rounds: [...prev.rounds, ...koRounds],
        logs: [
          appendLog(
            isId
              ? 'Babak Gugur (Knockout) dimulai dari klasemen grup.'
              : 'Knockout stage started from group standings.'
          ),
          ...prev.logs,
        ],
      };
    });
    setSelectedRoundIdx(nextIdx);
  };

  const isDynamicFormat = isDynamicRankingFormat(tournament.format);
  const latestRound = tournament.rounds[tournament.rounds.length - 1];
  const latestRoundFinished = latestRound
    ? latestRound.matches.every((m) => m.finished)
    : true;

  const handleAddExtraRounds = (count: number) => {
    if (isFinished) return;
    if (isDynamicFormat && !latestRoundFinished) {
      setRoundWarning(
        isId
          ? `Selesaikan semua pertandingan di Ronde #${latestRound.number} terlebih dahulu sebelum membuat ronde berikutnya.`
          : `Finish all matches in Round #${latestRound.number} before generating the next round.`
      );
      setShowMoreRounds(false);
      return;
    }
    setRoundWarning('');
    haptic();
    const actualCount = isDynamicFormat ? 1 : count;
    updateTournament(tournament.id, (prev) => {
      const generated = generateRounds(prev, actualCount, prev.rounds);
      return {
        ...prev,
        rounds: [...prev.rounds, ...generated],
        logs: [
          appendLog(`Generated ${generated.length} additional round(s).`),
          ...prev.logs,
        ],
      };
    });
    setShowMoreRounds(false);
    setSelectedRoundIdx(tournament.rounds.length);
  };

  const handleResetTournament = () => {
    if (isFinished) return;
    haptic();
    updateTournament(tournament.id, (prev) => {
      if (prev.status === 'finished') return prev;
      return {
        ...prev,
        status: 'active',
        rounds: prev.rounds.map((r) => ({
          ...r,
          matches: r.matches.map((m) => ({
            ...m,
            scoreA: 0,
            scoreB: 0,
            sets: undefined,
            normalGameState: undefined,
            finished: false,
          })),
        })),
        logs: [appendLog('Tournament scores were reset.'), ...prev.logs],
      };
    });
  };

  const handleFinishTournament = () => {
    haptic([15, 30, 15]);
    updateTournament(tournament.id, (prev) => ({
      ...prev,
      status: 'finished',
      leaderboardRevealed: true,
      photos: pendingPhotos.length > 0 ? [...(prev.photos || []), ...pendingPhotos] : prev.photos,
      logs: [
        appendLog(
          `Tournament marked as Finished${
            pendingPhotos.length > 0 ? ` with ${pendingPhotos.length} documentation photo(s)` : ''
          }.`
        ),
        ...prev.logs,
      ],
    }));
    setPendingPhotos([]);
    setShowFinishConfirm(false);
    setActiveTab('leaderboard');
  };

  const handleUnfinishTournament = () => {
    haptic([12, 24]);
    updateTournament(tournament.id, (prev) => ({
      ...prev,
      status: 'active',
      logs: [appendLog('Tournament reopened (Unfinished) for editing.'), ...prev.logs],
    }));
    setShowUnfinishConfirm(false);
  };

  const deleteRemoteBlobIfUrl = (src: string) => {
    if (src.startsWith('https://')) {
      fetch('/api/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: src }),
      }).catch(() => {});
    }
  };

  const handleUploadFinishPhotos = async (e: React.ChangeEvent<HTMLInputElement>, directSave = false) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const safeTournamentId =
      tournament.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';

    setUploadError('');
    setUploadingPhotos(true);
    setUploadProgress({
      current: 1,
      total: files.length,
      overallPercent: 0,
      fileName: files[0].name,
    });

    try {
      const uploadedUrls: string[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const extMatch = file.name.match(/\.([a-zA-Z0-9]{2,5})$/);
        const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
        const baseName = file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[^a-zA-Z0-9_-]/g, '-')
          .slice(0, 32) || 'photo';
        const pathname = `tournaments/${safeTournamentId}/${Date.now()}-${baseName}.${ext}`;

        setUploadProgress({
          current: idx + 1,
          total: files.length,
          overallPercent: Math.round((idx / files.length) * 100),
          fileName: file.name,
        });

        const blob = await upload(pathname, file, {
          access: 'public',
          handleUploadUrl: '/api/upload/client',
          onUploadProgress: (evt) => {
            const filePct = Math.max(0, Math.min(100, evt.percentage || 0));
            const overall = Math.round(((idx + filePct / 100) / files.length) * 100);
            setUploadProgress({
              current: idx + 1,
              total: files.length,
              overallPercent: overall,
              fileName: file.name,
            });
          },
        });
        uploadedUrls.push(String(blob.url));
      }

      if (uploadedUrls.length > 0) {
        if (directSave) {
          updateTournament(tournament.id, (prev) => ({
            ...prev,
            photos: [...(prev.photos || []), ...uploadedUrls],
          }));
        } else {
          setPendingPhotos((prev) => [...prev, ...uploadedUrls]);
        }
      }
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : isId
          ? 'Gagal mengunggah foto.'
          : 'Failed to upload photos.'
      );
    } finally {
      setUploadingPhotos(false);
      setUploadProgress(null);
    }
  };

  const renderWinnerBoxClass = (isWinner: boolean) => {
    if (!isWinner || settings.winnerHighlight === 'none') {
      return 'bg-[var(--bg-surface-soft)]';
    }
    if (settings.winnerHighlight === 'gold_border') {
      return 'bg-[var(--gold-soft)]/50 ring-2 ring-[var(--gold)]';
    }
    if (settings.winnerHighlight === 'burgundy_badge') {
      return 'bg-[var(--primary-soft)]/60 ring-2 ring-[var(--primary)]';
    }
    return 'bg-[var(--success-soft)]/60 ring-2 ring-[var(--success)]';
  };

  const awayParticipants = tournament.participants.filter(
    (p) => p.attendance === 'inactive' || p.attendance === 'left'
  );

  const renderRoundCard = (round: Round, collapsible = false) => {
    const hasAnyScored = round.matches.some((m) => m.finished || m.scoreA > 0 || m.scoreB > 0);
    const finishedCount = round.matches.filter((m) => m.finished).length;
    const isCollapsed = collapsible && Boolean(collapsedRounds[round.id]);
    const toggleCollapse = () => {
      haptic();
      setCollapsedRounds((prev) => ({ ...prev, [round.id]: !prev[round.id] }));
    };

    return (
      <div
        key={round.id}
        className={`space-y-3 ${
          collapsible
            ? 'rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)]/55 p-3'
            : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {!collapsible && tournament.rounds.length > 1 && (
              <div className="flex items-center gap-1 mr-1">
                <button
                  type="button"
                  disabled={selectedRoundIdx <= 0}
                  onClick={() => {
                    haptic();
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
                    haptic();
                    setSelectedRoundIdx((i) => Math.min(tournament.rounds.length - 1, i + 1));
                  }}
                  aria-label={isId ? 'Ronde berikutnya' : 'Next round'}
                  className="flex h-7 w-7 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--primary)] disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {collapsible ? (
              <button
                type="button"
                onClick={toggleCollapse}
                className="flex items-center gap-2 text-left min-w-0"
              >
                <h3 className="font-display text-base font-extrabold text-[var(--primary)] truncate">
                  {formatRoundLabel(round, isId)}
                </h3>
                <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] shrink-0">
                  {finishedCount}/{round.matches.length}
                </span>
                {isCollapsed ? (
                  <ChevronDown className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <ChevronUp className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                )}
              </button>
            ) : (
              <h3 className="font-display text-base font-extrabold text-[var(--primary)]">
                {formatRoundLabel(round, isId)}
              </h3>
            )}
          </div>

          {!isFinished && !isCollapsed && (
            <button
              type="button"
              onClick={() => setCustomizeRoundId(round.id)}
              className="shrink-0 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--primary)] flex items-center gap-1"
            >
              <Sliders className="h-3.5 w-3.5" />
              {isId ? 'Atur' : 'Customize'}
            </button>
          )}
        </div>

        {!isCollapsed && (
          <>
            <div className="space-y-3">
          {round.matches.map((match) => {
            const aWon = match.finished && match.scoreA > match.scoreB;
            const bWon = match.finished && match.scoreB > match.scoreA;

            return (
              <div
                key={match.id}
                onClick={
                  isFinished
                    ? undefined
                    : () => {
                        haptic();
                        setActiveMatch({ match, roundNumber: round.number });
                      }
                }
                className={`rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3 sm:p-4 shadow-xs transition ${
                  isFinished
                    ? 'opacity-95'
                    : 'cursor-pointer hover:border-[var(--gold)] active:scale-[0.99]'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)] truncate">
                    {match.courtName}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      match.finished
                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {match.finished
                      ? isId
                        ? 'Selesai'
                        : 'Finished'
                      : isFinished
                      ? isId
                        ? 'Terkunci'
                        : 'Locked'
                      : isId
                      ? 'Ketuk untuk skor'
                      : 'Tap to score'}
                  </span>
                </div>

                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-2.5">
                  {/* Side A */}
                  <div className={`min-w-0 rounded-2xl p-2 sm:p-2.5 transition ${renderWinnerBoxClass(aWon)}`}>
                    {match.sideA.length === 0 ? (
                      <p className="text-xs italic text-[var(--text-muted)]">TBD</p>
                    ) : (
                      match.sideA.map((pid) => (
                        <p key={pid} className="text-xs sm:text-sm font-bold truncate">
                          {pMap.get(pid)?.name || (isId ? 'Pemain' : 'Player')}
                          {pMap.get(pid)?.isGuest ? ' ★' : ''}
                        </p>
                      ))
                    )}
                  </div>

                  {/* Score Boxes */}
                  <div className="flex items-center gap-1 sm:gap-1.5 font-display text-base sm:text-lg font-extrabold shrink-0">
                    <span
                      className={`flex h-9 min-w-[2.1rem] sm:h-10 sm:min-w-[2.5rem] items-center justify-center rounded-xl px-1.5 sm:px-2 ${
                        aWon
                          ? 'bg-[var(--primary)] text-[#F7F2E7]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      {String(match.scoreA).padStart(2, '0')}
                    </span>
                    <span className="text-[var(--text-muted)] text-xs sm:text-sm">-</span>
                    <span
                      className={`flex h-9 min-w-[2.1rem] sm:h-10 sm:min-w-[2.5rem] items-center justify-center rounded-xl px-1.5 sm:px-2 ${
                        bWon
                          ? 'bg-[var(--primary)] text-[#F7F2E7]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      {String(match.scoreB).padStart(2, '0')}
                    </span>
                  </div>

                  {/* Side B */}
                  <div
                    className={`min-w-0 rounded-2xl p-2 sm:p-2.5 text-right transition ${renderWinnerBoxClass(
                      bWon
                    )}`}
                  >
                    {match.sideB.length === 0 ? (
                      <p className="text-xs italic text-[var(--text-muted)]">TBD</p>
                    ) : (
                      match.sideB.map((pid) => (
                        <p key={pid} className="text-xs sm:text-sm font-bold truncate">
                          {pMap.get(pid)?.name || (isId ? 'Pemain' : 'Player')}
                          {pMap.get(pid)?.isGuest ? ' ★' : ''}
                        </p>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Rest Players & Away Players Summary Card (like PDLUP) */}
        {(round.restingIds.length > 0 || awayParticipants.length > 0) && (
          <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs space-y-2">
            {round.restingIds.length > 0 && (
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                <span className="font-extrabold text-[var(--text-secondary)]">
                  {isId ? 'Pemain Istirahat:' : 'Rest Players:'}
                </span>
                <span className="font-medium text-[var(--text-primary)]">
                  {round.restingIds
                    .map((id) => pMap.get(id)?.name || (isId ? 'Pemain' : 'Player'))
                    .join(', ')}
                </span>
              </div>
            )}
            {awayParticipants.length > 0 && (
              <div
                className={`flex flex-wrap items-center gap-1.5 ${
                  round.restingIds.length > 0 ? 'border-t border-[var(--border-warm)] pt-2' : ''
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

        {/* Pre-score Round Controls (locked when Finished) */}
        {!isFinished && !hasAnyScored && (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setCustomizeRoundId(round.id)}
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] py-2.5 text-xs font-bold hover:bg-[var(--bg-elevated)]"
            >
              <Sliders className="h-3.5 w-3.5 text-[var(--primary)]" />
              {isId ? `Atur Ronde ${round.number}` : `Customize Round ${round.number}`}
            </button>
            <button
              type="button"
              disabled={!canReshuffleTournament}
              title={
                !canReshuffleTournament
                  ? isId
                    ? 'Acak ulang hanya tersedia sebelum ronde pertama dimulai'
                    : 'Reshuffle is only available before Round 1 starts'
                  : undefined
              }
              onClick={() => {
                if (!canReshuffleTournament) return;
                haptic();
                setReshuffleTargetRound(round);
              }}
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] py-2.5 text-xs font-bold hover:bg-[var(--bg-elevated)] disabled:opacity-40 disabled:pointer-events-none transition"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[var(--gold)]" />
              {isId ? 'Acak Ulang' : 'Reshuffle'}
            </button>
          </div>
        )}
          </>
        )}
      </div>
    );
  };

  const menuItems = [
    { label: isId ? 'Info Turnamen' : 'Info', icon: Info, action: () => setShowInfo(true) },
    {
      label: isId ? 'Ubah Detail' : 'Edit',
      icon: Edit3,
      action: () => {
        const currentNormalRule = tournament.settings.normalScoringRule || {
          mode: 'first_to' as const,
          target: 4,
        };
        setEditName(tournament.name);
        setEditTiebreaker(tournament.settings.tiebreakingRule);
        setEditDisableCompensation(Boolean(tournament.settings.disableCompensationPoints));
        setEditNormalMode(currentNormalRule.mode);
        setEditNormalTarget(currentNormalRule.target);
        setEditPointsPerMatch(tournament.settings.pointsPerMatch);
        setShowEditConfirm(false);
        setShowEditDetails(true);
      },
    },
    ...(!isDemo
      ? [
          {
            label: isId ? 'Link Players (@)' : 'Link Players (@)',
            icon: Link2,
            action: () => setShowLinkPlayers(true),
          },
        ]
      : []),
    ...(!isFinished
      ? [
          {
            label: isId ? 'Atur Lapangan' : 'Edit Courts',
            icon: Layers,
            action: () => setShowManage(true),
          },
        ]
      : []),
    {
      label: isId ? 'Bagikan Akses' : 'Share Access',
      icon: ShieldCheck,
      action: () => {
        if (!tournament.adminKey) {
          updateTournament(tournament.id, (prev) => ({
            ...prev,
            adminKey: prev.adminKey || fallbackAdminKey,
          }));
        }
        setShowShareAdmin(true);
      },
    },
    { label: isId ? 'Ekspor PDF' : 'Export PDF', icon: FileText, action: () => setShowPdf(true) },
    {
      label: isId ? 'Ekspor Excel' : 'Export Excel',
      icon: FileSpreadsheet,
      action: () => setShowExcel(true),
    },
    {
      label: isId ? 'Duplikat' : 'Duplicate',
      icon: Copy,
      action: () => {
        setDuplicateName(`${tournament.name} (${isId ? 'Salinan' : 'Copy'})`);
        setShowDuplicateConfirm(true);
      },
    },
    {
      label: isId ? 'Simulasi' : 'Simulation',
      icon: Activity,
      action: () => setShowSimulation(true),
    },
    ...(!isFinished
      ? [
          {
            label: isId ? 'Reset Skor' : 'Reset',
            icon: RotateCcw,
            action: () => setShowResetConfirm(true),
          },
        ]
      : []),
    {
      label: isId ? 'Hapus' : 'Delete',
      icon: Trash2,
      danger: true,
      action: () => setShowDeleteConfirm(true),
    },
    isFinished
      ? {
          label: isId ? 'Buka Kunci' : 'Unfinish',
          icon: Unlock,
          action: () => setShowUnfinishConfirm(true),
        }
      : {
          label: isId ? 'Selesai' : 'Finish',
          icon: Flag,
          action: () => setShowFinishConfirm(true),
        },
    { label: isId ? 'Riwayat' : 'Logs', icon: ListChecks, action: () => setShowLogs(true) },
    { label: isId ? 'Bantuan' : 'Help', icon: HelpCircle, action: () => setShowHelp(true) },
    { label: isId ? 'Roda Putar' : 'Spin Wheel', icon: Disc, action: () => setShowSpinWheel(true) },
  ];

  const isLeaderboardHidden =
    tournament.settings.hidePublicLeaderboard &&
    !tournament.leaderboardRevealed &&
    tournament.status !== 'finished';

  return (
    <AppShell
      title={tournament.name}
      showBack={!isCoAdminSession}
      hideBottomNav
      publicMode={isCoAdminSession}
      rightActions={
        <div className="relative flex items-center gap-1.5">
          {isCoAdminSession && (
            <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[var(--primary)]">
              Co-Admin
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              haptic();
              setShowShare(true);
            }}
            aria-label={isId ? 'Bagikan turnamen' : 'Share tournament'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)]"
          >
            <Share2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              haptic();
              setMenuOpen(!menuOpen);
            }}
            aria-label={isId ? 'Menu Turnamen' : 'Tournament Menu'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)]"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-11 z-40 w-48 max-w-[calc(100vw-1.5rem)] max-h-[75dvh] overflow-y-auto rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-1.5 shadow-2xl animate-mc-pop">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      item.action();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      item.danger
                        ? 'text-[var(--danger)] hover:bg-[var(--danger-soft)]'
                        : 'hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      }
    >
      {/* Tournament Metadata Header (Rounds tab only) */}
      {activeTab === 'rounds' && (
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-2.5">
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
            <span>·</span>
            <span className="font-semibold">
              {tournament.scoringType === 'points'
                ? isId
                  ? 'Poin'
                  : 'Points'
                : tournament.scoringType === 'normal'
                ? isId
                  ? 'Skor Normal'
                  : 'Normal Scoring'
                : isId
                ? 'Game & Set'
                : 'Games & Sets'}
            </span>
            <span>·</span>
            <span>
              {tournament.participants.filter((p) => p.attendance !== 'inactive' && p.attendance !== 'left').length}{' '}
              {isId ? 'Aktif' : 'Active'}
              {tournament.participants.some((p) => p.attendance === 'inactive')
                ? ` (${tournament.participants.filter((p) => p.attendance === 'inactive').length} ${
                    isId ? 'Belum Datang' : 'Not Arrived'
                  })`
                : ''}
            </span>
            <span>·</span>
            <span>
              {tournament.rounds.length} {isId ? 'Ronde' : 'Rounds'}
            </span>
            <span>·</span>
            <span>
              {tournament.courts.length} {isId ? 'Lapangan' : 'Courts'}
            </span>
          </div>
        </div>
      )}

      {/* Finished / Locked Banner (Rounds tab only) */}
      {isFinished && activeTab === 'rounds' && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--gold)] bg-[var(--gold-soft)]/50 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="h-4 w-4 shrink-0 text-[var(--primary)]" />
            <span className="font-semibold text-[var(--primary)]">
              {isId
                ? 'Turnamen selesai & terkunci. Skor dan ronde tidak dapat diubah kecuali dibuka kembali.'
                : 'Tournament finished & locked. Scores and rounds cannot be changed unless reopened.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowUnfinishConfirm(true)}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[var(--primary)] px-3 py-1.5 text-[11px] font-bold text-[#F7F2E7] shadow-xs"
          >
            <Unlock className="h-3.5 w-3.5 text-[var(--gold)]" />
            {isId ? 'Buka Kunci' : 'Unfinish'}
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {activeTab === 'rounds' ? (
        <div className="mt-4 space-y-4 pb-24">
          {/* Match Rounds Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Ronde Pertandingan' : 'Match Rounds'}
            </h2>
            <div className="flex items-center gap-1.5">
              {viewMode === 'all' && tournament.rounds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    const allCollapsedNow = tournament.rounds.every((r) =>
                      Boolean(collapsedRounds[r.id])
                    );
                    const nextState: Record<string, boolean> = {};
                    tournament.rounds.forEach((r) => {
                      nextState[r.id] = !allCollapsedNow;
                    });
                    setCollapsedRounds(nextState);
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
                onClick={() => {
                  haptic();
                  setViewMode(viewMode === 'single' ? 'all' : 'single');
                }}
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
              {/* Round Pills */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {tournament.rounds.map((r, idx) => {
                  const allDone = r.matches.every((m) => m.finished);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        haptic();
                        setSelectedRoundIdx(idx);
                      }}
                      className={`shrink-0 flex items-center gap-1 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                        selectedRoundIdx === idx
                          ? 'bg-[var(--primary)] text-[#F7F2E7] shadow-sm'
                          : 'border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {r.label ? formatRoundLabel(r, isId) : `${r.number}`}
                      {allDone && <CheckCircle2 className="h-3 w-3 text-[var(--gold)]" />}
                    </button>
                  );
                })}
                {!isFinished && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isDynamicFormat) {
                        handleAddExtraRounds(1);
                      } else {
                        setShowMoreRounds(true);
                      }
                    }}
                    className="shrink-0 flex items-center gap-1 rounded-2xl border border-dashed border-[var(--primary)] bg-[var(--primary-soft)]/50 px-3.5 py-2 text-xs font-bold text-[var(--primary)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {isDynamicFormat
                      ? isId
                        ? 'Ronde Berikutnya'
                        : 'Next Round'
                      : isId
                      ? 'Tambah Ronde'
                      : 'More Rounds'}
                  </button>
                )}
              </div>

              {roundWarning && (
                <div className="rounded-2xl border border-[var(--warning)] bg-[var(--warning-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--warning)] flex items-center justify-between gap-2">
                  <span>{roundWarning}</span>
                  <button type="button" onClick={() => setRoundWarning('')}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {currentRound && renderRoundCard(currentRound)}
            </>
          ) : (
            <div className="space-y-4">
              {tournament.rounds.map((round) => renderRoundCard(round, true))}
              {roundWarning && (
                <div className="rounded-2xl border border-[var(--warning)] bg-[var(--warning-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--warning)] flex items-center justify-between gap-2">
                  <span>{roundWarning}</span>
                  <button type="button" onClick={() => setRoundWarning('')}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              {!isFinished && (
                <button
                  type="button"
                  onClick={() => {
                    if (isDynamicFormat) {
                      handleAddExtraRounds(1);
                    } else {
                      setShowMoreRounds(true);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--primary)] bg-[var(--primary-soft)]/40 py-3 text-xs font-bold text-[var(--primary)]"
                >
                  <Plus className="h-4 w-4" />
                  {isDynamicFormat
                    ? isId
                      ? 'Buat Ronde Berikutnya'
                      : 'Generate Next Round'
                    : isId
                    ? 'Buat Ronde Tambahan'
                    : 'Generate More Rounds'}
                </button>
              )}
            </div>
          )}

          {/* Bottom Quick Actions */}
          {canStartGroupKnockout && (
            <button
              type="button"
              onClick={handleStartGroupKnockout}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-4 py-3.5 text-xs sm:text-sm font-extrabold text-[#F7F2E7] shadow-md hover:bg-[var(--primary-hover)] transition"
            >
              <Trophy className="h-4 w-4 text-[var(--gold)]" />
              {isId ? 'Mulai Babak Gugur (Knockout)' : 'Start Knockout Stage'}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            {isFinished ? (
              <button
                type="button"
                onClick={() => setShowUnfinishConfirm(true)}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--primary)] bg-[var(--primary-soft)] px-2 py-3.5 text-[11px] sm:text-xs font-bold text-[var(--primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Unlock className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                <span className="truncate">{isId ? 'Buka Kunci' : 'Unfinish'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowFinishConfirm(true)}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2 py-3.5 text-[11px] sm:text-xs font-bold hover:bg-[var(--bg-elevated)]"
              >
                <Flag className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                <span className="truncate">{isId ? 'Selesai' : 'Finish'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={isFinished}
              onClick={() => setShowManage(true)}
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--gold)] px-2 py-3.5 text-[11px] sm:text-xs font-extrabold text-[#2A1215] shadow-sm disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Users className="h-4 w-4 shrink-0" />
              <span className="truncate">{isId ? 'Pemain & Lapangan' : 'Players & Courts'}</span>
            </button>
          </div>
        </div>
      ) : activeTab === 'leaderboard' ? (
        /* Leaderboard Tab */
        <div className="mt-1 space-y-3.5 pb-28">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold truncate">
                {isId ? 'Klasemen Langsung' : 'Live Leaderboard'}
              </h2>

              <div className="flex items-center gap-1.5 shrink-0">
                <div
                  role="group"
                  aria-label={isId ? 'Urutkan klasemen berdasarkan' : 'Sort leaderboard by'}
                  className="inline-flex rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-0.5 shadow-xs"
                >
                  {(['points', 'wins'] as const).map((mode) => {
                    const active = tournament.settings.sortLeaderboardBy === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          if (active) return;
                          haptic();
                          updateTournament(tournament.id, (prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              sortLeaderboardBy: mode,
                            },
                            logs: [
                              appendLog(
                                isId
                                  ? `Urutan klasemen diubah ke ${mode === 'wins' ? 'Berdasarkan Kemenangan' : 'Berdasarkan Poin'}.`
                                  : `Leaderboard sorting changed to ${mode === 'wins' ? 'By Wins' : 'By Points'}.`
                              ),
                              ...prev.logs,
                            ],
                          }));
                        }}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                          active
                            ? 'bg-[var(--primary)] text-[#F7F2E7] shadow-xs'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {mode === 'points'
                          ? isId
                            ? 'Poin'
                            : 'Points'
                          : isId
                          ? 'Menang'
                          : 'Wins'}
                      </button>
                    );
                  })}
                </div>

                {tournament.settings.hidePublicLeaderboard && (
                <button
                  type="button"
                  onClick={() =>
                    updateTournament(tournament.id, (prev) => ({
                      ...prev,
                      leaderboardRevealed: !prev.leaderboardRevealed,
                    }))
                  }
                  className="flex items-center gap-1 rounded-xl border border-[var(--gold)] bg-[var(--gold-soft)] px-3 py-1.5 text-xs font-bold text-[var(--primary)]"
                >
                  {tournament.leaderboardRevealed ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> {isId ? 'Sembunyikan' : 'Hide'}
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> {isId ? 'Tampilkan' : 'Reveal'}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-secondary)] shadow-xs">
            <Info className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
            <span>
              {isId
                ? 'Hanya pertandingan selesai yang dihitung · Ketuk nama pemain untuk melihat analisis'
                : 'Only finished matches count · Tap any player to view analysis'}
            </span>
          </div>
        </div>

          {isLeaderboardHidden ? (
            <div className="rounded-3xl border border-[var(--gold)]/60 bg-[var(--bg-surface)] p-8 text-center space-y-3">
              <EyeOff className="mx-auto h-10 w-10 text-[var(--gold)]" />
              <h3 className="font-display text-lg font-bold">
                {isId ? 'Klasemen Privat Aktif' : 'Private Leaderboard Active'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {isId
                  ? 'Klasemen disembunyikan dari tampilan publik sampai Anda membukanya atau turnamen selesai.'
                  : 'Standings are hidden from public view until you reveal them or finish the tournament.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  updateTournament(tournament.id, (prev) => ({
                    ...prev,
                    leaderboardRevealed: true,
                  }))
                }
                className="rounded-2xl bg-[var(--primary)] px-5 py-2.5 text-xs font-bold text-[#F7F2E7]"
              >
                {isId ? 'Tampilkan Klasemen Sekarang' : 'Reveal Leaderboard Now'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
                <table className="w-full text-xs">
                  <thead className="border-b border-[var(--border-warm)] bg-[var(--bg-elevated)] text-[11px] uppercase text-[var(--text-secondary)]">
                    <tr>
                      <th className="py-3 pl-4 pr-2 text-left">#</th>
                      <th className="py-3 px-2 text-left">{isId ? 'Pemain' : 'Player'}</th>
                      <th className="py-3 px-1.5 text-center">{isId ? 'Main' : 'G'}</th>
                      <th className="py-3 px-1.5 text-center">{isId ? 'M-K-S' : 'W-L-T'}</th>
                      <th className="py-3 px-1.5 text-center">{isId ? 'Sel' : 'Diff'}</th>
                      <th className="py-3 px-1.5 text-center">+M</th>
                      <th className="py-3 px-2 text-right">{isId ? 'Poin' : 'P'}</th>
                      <th className="py-3 pr-4 pl-1.5 text-right">{isId ? 'Menang%' : 'WR'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-warm)]">
                    {leaderboard.map((entry) => (
                      <tr
                        key={entry.participantId}
                        onClick={() => {
                          haptic();
                          setSelectedAnalysisEntry(entry);
                        }}
                        className={`cursor-pointer transition hover:bg-[var(--bg-surface-soft)] active:bg-[var(--bg-elevated)] ${
                          entry.rank === 1 ? 'bg-[var(--gold-soft)]/35 font-semibold' : ''
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2 font-display font-extrabold text-[var(--primary)]">
                          {entry.rank <= 3 ? (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--primary)] text-[#F7F2E7] text-[11px]">
                              {entry.rank}
                            </span>
                          ) : (
                            entry.rank
                          )}
                        </td>
                        <td className="py-3 px-2 font-bold">
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="underline decoration-[var(--border-strong)]/60 underline-offset-2">
                              {entry.name}
                            </span>
                            {entry.isGuest && (
                              <span className="text-[10px] text-[var(--gold)]">★</span>
                            )}
                          </div>
                          {((entry.joinedAtRound ?? 1) > 1 && entry.attendance !== 'inactive' ||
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
                        <td className="py-3 px-1.5 text-center text-[var(--text-secondary)]">
                          {entry.gamesPlayed}
                        </td>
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
                        <td className="py-3 px-2 text-right font-display text-sm font-extrabold text-[var(--primary)]">
                          {entry.totalPoints}
                        </td>
                        <td className="py-3 pr-4 pl-1.5 text-right text-[var(--text-secondary)]">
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
        /* Documentation Tab */
        <div className="mt-1 space-y-4 pb-28">
          {!canUploadDocs ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-7 text-center space-y-3 shadow-xs">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--gold-soft)] text-[var(--primary)]">
                <Lock className="h-6 w-6" />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--gold)]/50 bg-[var(--gold-soft)] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
                PRO
              </span>
              <h3 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                {isId ? 'Upload Dokumentasi Terkunci' : 'Documentation Upload Locked'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)] max-w-xs mx-auto">
                {isId
                  ? 'Fitur upload foto dokumentasi pertandingan dikunci pada akun Demo. Nikmati seluruh fitur turnamen, skor live, export PDF/Excel & Story Recap!'
                  : 'Match photo uploads are locked on Demo accounts. All tournament, live score, PDF/Excel export & Story Recap features remain unlocked!'}
              </p>
            </div>
          ) : (
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-extrabold flex items-center gap-2">
                <Camera className="h-4 w-4 text-[var(--primary)]" />
                {isId ? 'Dokumentasi Pertandingan' : 'Match Documentation'} ({tournament.photos?.length || 0})
              </h3>
              <label
                className={`cursor-pointer rounded-xl bg-[var(--primary-soft)] px-3 py-1.5 text-xs font-bold text-[var(--primary)] ${
                  uploadingPhotos ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                {uploadingPhotos ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {isId
                      ? `Mengunggah ${uploadProgress ? `${uploadProgress.overallPercent}%` : '...'}`
                      : `Uploading ${uploadProgress ? `${uploadProgress.overallPercent}%` : '...'}`}
                  </span>
                ) : isId ? (
                  '+ Tambah Foto'
                ) : (
                  '+ Add Photo'
                )}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploadingPhotos}
                  onChange={(e) => handleUploadFinishPhotos(e, true)}
                  className="hidden"
                />
              </label>
            </div>
            {uploadingPhotos && uploadProgress && (
              <div className="rounded-2xl border border-[var(--gold)]/50 bg-[var(--bg-surface-soft)] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--primary)]">
                  <span className="flex items-center gap-1.5 truncate">
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                    {isId
                      ? `Foto ${uploadProgress.current}/${uploadProgress.total}: ${uploadProgress.fileName}`
                      : `Photo ${uploadProgress.current}/${uploadProgress.total}: ${uploadProgress.fileName}`}
                  </span>
                  <span className="shrink-0 font-extrabold">{uploadProgress.overallPercent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] via-[var(--gold)] to-[var(--primary)] animate-pulse transition-all duration-200"
                    style={{ width: `${Math.max(5, uploadProgress.overallPercent)}%` }}
                  />
                </div>
              </div>
            )}
            {uploadError && (
              <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-[11px] font-semibold text-[var(--danger)]">
                {uploadError}
              </p>
            )}
            {tournament.photos && tournament.photos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {tournament.photos.map((src, idx) => (
                  <div
                    key={idx}
                    className="group relative overflow-hidden rounded-2xl border border-[var(--border-warm)]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        haptic();
                        setLightboxPhotoIdx(idx);
                      }}
                      aria-label={`${isId ? 'Buka foto' : 'Open photo'} ${idx + 1}`}
                      className="block w-full cursor-pointer focus:outline-none"
                    >
                      <DocPhotoThumb
                        src={src}
                        alt={`${isId ? 'Dokumentasi' : 'Doc'} ${idx + 1}`}
                        heightClass="h-32"
                      />
                    </button>
                    <button
                      type="button"
                      aria-label={isId ? 'Hapus foto' : 'Delete photo'}
                      onClick={(e) => {
                        e.stopPropagation();
                        haptic();
                        setDeletePhotoTarget({ src, idx });
                      }}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white hover:bg-[var(--danger)] transition"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-6 text-center space-y-2">
                <Camera className="mx-auto h-8 w-8 text-[var(--gold)]" />
                <p className="font-display text-sm font-bold">
                  {isId ? 'Belum Ada Dokumentasi' : 'No Documentation Yet'}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {isId
                    ? 'Tambahkan foto keseruan pertandingan agar peserta dapat melihat dan mengunduhnya.'
                    : 'Upload match photos so participants can view and download them.'}
                </p>
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {/* Fixed Tournament Bottom Tabs (Rounds / Leaderboard / Documentation) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-warm)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid h-16 max-w-2xl grid-cols-3 gap-1.5 px-3 py-1.5">
          <button
            type="button"
            onClick={() => {
              haptic();
              setActiveTab('rounds');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[10px] font-extrabold transition ${
              activeTab === 'rounds'
                ? 'bg-[var(--primary)] text-[#F7F2E7]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span className="truncate">{isId ? 'Ronde' : 'Rounds'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              haptic();
              setActiveTab('leaderboard');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[10px] font-extrabold transition ${
              activeTab === 'leaderboard'
                ? 'bg-[var(--primary)] text-[#F7F2E7]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Award className="h-4 w-4 shrink-0 text-[var(--gold)]" />
            <span className="truncate">{isId ? 'Klasemen' : 'Leaderboard'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              haptic();
              setActiveTab('docs');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[10px] font-extrabold transition ${
              activeTab === 'docs'
                ? 'bg-[var(--primary)] text-[#F7F2E7]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <span className="flex items-center gap-1 shrink-0">
              <Camera className="h-4 w-4 shrink-0" />
              {tournament.photos && tournament.photos.length > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[9px] font-extrabold ${
                    activeTab === 'docs'
                      ? 'bg-[#F7F2E7] text-[var(--primary)]'
                      : 'bg-[var(--gold-soft)] text-[var(--primary)]'
                  }`}
                >
                  {tournament.photos.length}
                </span>
              )}
            </span>
            <span className="truncate">{isId ? 'Dokumentasi' : 'Documentation'}</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      {activeMatch && (
        <ScoreboardModal
          tournament={tournament}
          match={activeMatch.match}
          roundNumber={activeMatch.roundNumber}
          onClose={() => setActiveMatch(null)}
          onSave={(updated) => handleSaveMatch(activeMatch.roundNumber, updated)}
        />
      )}

      {showShare && (
        <ShareModal
          tournament={tournament}
          leaderboard={leaderboard}
          onClose={() => setShowShare(false)}
        />
      )}

      {showPdf && (
        <ExportPdfModal
          tournament={tournament}
          leaderboard={leaderboard}
          onClose={() => setShowPdf(false)}
        />
      )}

      {showExcel && (
        <ExportExcelModal
          tournament={tournament}
          leaderboard={leaderboard}
          onClose={() => setShowExcel(false)}
        />
      )}

      {showShareAdmin && (
        <ShareAdminModal
          tournament={tournament}
          adminKey={tournament.adminKey || fallbackAdminKey}
          onRotateKey={() => {
            const nextKey = generateShortCode(6);
            updateTournament(tournament.id, (prev) => ({
              ...prev,
              adminKey: nextKey,
              logs: [appendLog('Reset Co-Admin access link.'), ...prev.logs],
            }));
          }}
          onClose={() => setShowShareAdmin(false)}
        />
      )}

      {showSimulation && (
        <SimulationModal tournament={tournament} onClose={() => setShowSimulation(false)} />
      )}

      {showSpinWheel && (
        <SpinWheelModal
          tournament={tournament}
          onClose={() => setShowSpinWheel(false)}
          onSaveWheel={(wheel) =>
            updateTournament(tournament.id, (prev) => ({
              ...prev,
              spinWheels: [wheel, ...prev.spinWheels],
              logs: [
                appendLog(`Spin Wheel "${wheel.title}" winner: ${wheel.lastWinner}`),
                ...prev.logs,
              ],
            }))
          }
        />
      )}

      {showManage && (
        <ManageParticipantsModal
          tournament={tournament}
          onClose={() => setShowManage(false)}
          onApplyChanges={(participants, courts, logMsg) =>
            updateTournament(tournament.id, (prev) => {
              let lastScoredIdx = -1;
              prev.rounds.forEach((r, idx) => {
                if (r.matches.some((m) => m.finished || m.scoreA > 0 || m.scoreB > 0)) {
                  lastScoredIdx = idx;
                }
              });
              const lockedRounds = prev.rounds.slice(0, lastScoredIdx + 1);
              const unscoredCount = Math.max(0, prev.rounds.length - lockedRounds.length);
              const validIds = new Set(participants.map((p) => p.id));
              const nextBase = {
                ...prev,
                participants,
                courts,
                rounds: lockedRounds,
              };
              const regenerated =
                unscoredCount > 0 && prev.format !== 'knockout' && prev.format !== 'group_stage'
                  ? generateRounds(nextBase, unscoredCount, lockedRounds)
                  : prev.rounds.slice(lockedRounds.length).map((r) => ({
                      ...r,
                      restingIds: r.restingIds.filter((id) => validIds.has(id)),
                    }));
              return {
                ...nextBase,
                rounds: [...lockedRounds, ...regenerated],
                logs: [appendLog(logMsg), ...prev.logs],
              };
            })
          }
        />
      )}

      {/* + More Rounds Modal (Custom Extra Rounds) */}
      {showMoreRounds && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl animate-mc-pop">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold text-[var(--primary)]">
                {isId ? 'Tambah Ronde Lagi?' : 'Generate More Rounds?'}
              </h3>
              <button
                type="button"
                onClick={() => setShowMoreRounds(false)}
                aria-label={isId ? 'Tutup' : 'Close'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[var(--gold)]/60 bg-[var(--gold-soft)]/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--primary)]">
                  {isId ? 'Jumlah ronde ditambahkan' : 'Number of rounds to add'}
                </span>
                <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                  1–20
                </span>
              </div>

              {/* Mobile-friendly - / Input / + Stepper */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={parsedCustomRounds <= 0}
                  onClick={() => {
                    haptic();
                    setCustomRoundsInput(String(Math.max(0, parsedCustomRounds - 1)));
                  }}
                  aria-label={isId ? 'Kurangi jumlah ronde' : 'Decrease rounds'}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--primary)] shadow-2xs active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition"
                >
                  <Minus className="h-4 w-4" />
                </button>

                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={customRoundsInput}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^0-9]/g, '');
                    if (digits === '') {
                      setCustomRoundsInput('');
                      return;
                    }
                    const clamped = Math.min(20, parseInt(digits, 10) || 0);
                    setCustomRoundsInput(String(clamped));
                  }}
                  aria-label={isId ? 'Jumlah ronde yang ditambahkan' : 'Number of rounds to add'}
                  placeholder="0"
                  className="h-11 w-20 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2 text-center font-display text-base font-extrabold text-[var(--primary)] outline-none focus:border-[var(--primary)]"
                />

                <button
                  type="button"
                  disabled={parsedCustomRounds >= 20}
                  onClick={() => {
                    haptic();
                    setCustomRoundsInput(String(Math.min(20, parsedCustomRounds + 1)));
                  }}
                  aria-label={isId ? 'Tambah jumlah ronde' : 'Increase rounds'}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--primary)] shadow-2xs active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {/* 1-tap quick preset chips */}
              <div className="flex items-center justify-center gap-1.5 pt-0.5">
                {[1, 2, 3, 5, 8].map((n) => {
                  const selected = parsedCustomRounds === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        haptic();
                        setCustomRoundsInput(String(n));
                      }}
                      className={`min-w-9 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7] shadow-2xs'
                          : 'border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--primary)]'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>

              {!isValidCustomRounds && (
                <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-1.5 text-center text-[11px] font-semibold text-[var(--danger)]">
                  {isId ? 'Minimal 1 ronde untuk ditambahkan.' : 'Enter at least 1 round to add.'}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowMoreRounds(false)}
                className="rounded-2xl border border-[var(--border-warm)] py-3 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!isValidCustomRounds}
                onClick={() => handleAddExtraRounds(parsedCustomRounds)}
                className="rounded-2xl bg-[var(--primary)] py-3 text-xs font-bold text-[#F7F2E7] disabled:opacity-40 disabled:pointer-events-none transition"
              >
                {isValidCustomRounds
                  ? isId
                    ? `Tambah ${parsedCustomRounds} Ronde`
                    : `Add ${parsedCustomRounds} ${parsedCustomRounds === 1 ? 'Round' : 'Rounds'}`
                  : isId
                  ? 'Tambah Ronde'
                  : 'Add Rounds'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customize Round Modal */}
      {customizeRound && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {isId ? `Atur Ronde #${customizeRound.number}` : `Customize Round #${customizeRound.number}`}
              </h3>
              <button
                type="button"
                onClick={() => setCustomizeRoundId(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {isId
                ? 'Atur susunan pasangan di tiap lapangan secara manual atau acak ulang. Memilih pemain yang sudah ada di slot lain akan otomatis menukar posisinya untuk mencegah duplikat.'
                : 'Adjust court matchups manually or reshuffle pairings. Selecting a player already in another slot automatically swaps them to prevent duplicates.'}
            </p>
            {(() => {
              const roundAssigned = new Set(
                customizeRound.matches.flatMap((item) => [...item.sideA, ...item.sideB])
              );
              const eligibleParticipants = (currentPid: string) =>
                tournament.participants.filter(
                  (p) =>
                    p.id === currentPid ||
                    (p.attendance !== 'inactive' && p.attendance !== 'left')
                );
              return (
                <div className="space-y-3">
                  {customizeRound.matches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-2 text-xs"
                    >
                      <p className="font-bold text-[var(--primary)]">{m.courtName}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                            {isId ? 'Tim A' : 'Side A'}
                          </span>
                          {m.sideA.map((pid, sIdx) => (
                            <SelectField
                              key={sIdx}
                              wrapperClassName="mt-1"
                              compact
                              value={pid}
                              onChange={(e) =>
                                handleAssignSlot(
                                  customizeRound.id,
                                  m.id,
                                  'sideA',
                                  sIdx,
                                  e.target.value
                                )
                              }
                              className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold outline-none"
                            >
                              {eligibleParticipants(pid).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                  {p.id !== pid && roundAssigned.has(p.id)
                                    ? isId
                                      ? ' (Tukar)'
                                      : ' (Swap)'
                                    : ''}
                                </option>
                              ))}
                            </SelectField>
                          ))}
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                            {isId ? 'Tim B' : 'Side B'}
                          </span>
                          {m.sideB.map((pid, sIdx) => (
                            <SelectField
                              key={sIdx}
                              wrapperClassName="mt-1"
                              compact
                              value={pid}
                              onChange={(e) =>
                                handleAssignSlot(
                                  customizeRound.id,
                                  m.id,
                                  'sideB',
                                  sIdx,
                                  e.target.value
                                )
                              }
                              className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold outline-none"
                            >
                              {eligibleParticipants(pid).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                  {p.id !== pid && roundAssigned.has(p.id)
                                    ? isId
                                      ? ' (Tukar)'
                                      : ' (Swap)'
                                    : ''}
                                </option>
                              ))}
                            </SelectField>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
            <button
              type="button"
              onClick={() => setCustomizeRoundId(null)}
              className="w-full rounded-2xl bg-[var(--primary)] py-3 text-xs font-bold text-[#F7F2E7]"
            >
              {isId ? 'Selesai' : 'Done'}
            </button>
          </div>
        </div>
      )}

      {/* Info Modal */}
      {showInfo && (
        <TournamentInfoModal tournament={tournament} onClose={() => setShowInfo(false)} />
      )}

      {/* Edit Tournament Details & Settings Modal */}
      {showEditDetails && (() => {
        const currentNormal = tournament.settings.normalScoringRule || {
          mode: 'first_to' as const,
          target: 4,
        };
        const hasAnyFinishedMatch = tournament.rounds.some((r) =>
          r.matches.some((m) => m.finished)
        );
        const currentDisableComp = Boolean(tournament.settings.disableCompensationPoints);
        const tiebreakerChanged = editTiebreaker !== tournament.settings.tiebreakingRule;
        const compensationChanged = editDisableCompensation !== currentDisableComp;
        const scoringRuleChanged =
          tournament.scoringType === 'normal'
            ? editNormalMode !== currentNormal.mode || editNormalTarget !== currentNormal.target
            : tournament.scoringType === 'points'
            ? editPointsPerMatch !== tournament.settings.pointsPerMatch
            : false;
        const anyRuleChanged =
          !isFinished && (tiebreakerChanged || compensationChanged || scoringRuleChanged);

        const formatTiebreaker = (rule: TiebreakingRule) =>
          rule === 'allow_tied'
            ? isId
              ? 'Peringkat seri sama'
              : 'Allow tied ranks'
            : rule === 'skip_after_tied'
            ? isId
              ? 'Lompati setelah seri'
              : 'Skip after tied'
            : isId
            ? 'Tanpa seri (H2H)'
            : 'No tied ranks';

        const formatNormalRule = (mode: 'first_to' | 'total_of', target: number) =>
          mode === 'first_to' ? `First to ${target}` : `Total of ${target}`;

        const formatPointsTarget = (pts: number | 'unlimited') =>
          pts === 'unlimited'
            ? isId
              ? 'Tidak Ditentukan'
              : 'Undefined'
            : `${pts} ${isId ? 'Poin' : 'Pts'}`;

        const changeSummaries: { label: string; from: string; to: string }[] = [];
        if (tiebreakerChanged) {
          changeSummaries.push({
            label: isId ? 'Aturan Seri' : 'Tiebreaker',
            from: formatTiebreaker(tournament.settings.tiebreakingRule),
            to: formatTiebreaker(editTiebreaker),
          });
        }
        if (compensationChanged) {
          changeSummaries.push({
            label: isId ? 'Kompensasi Poin (+M)' : 'Compensation Points (+M)',
            from: !currentDisableComp ? (isId ? 'Aktif' : 'Enabled') : isId ? 'Nonaktif' : 'Disabled',
            to: !editDisableCompensation
              ? isId
                ? 'Aktif'
                : 'Enabled'
              : isId
              ? 'Nonaktif'
              : 'Disabled',
          });
        }
        if (scoringRuleChanged) {
          if (tournament.scoringType === 'normal') {
            changeSummaries.push({
              label: isId ? 'Aturan Skor Normal' : 'Normal Scoring Rule',
              from: formatNormalRule(currentNormal.mode, currentNormal.target),
              to: formatNormalRule(editNormalMode, editNormalTarget),
            });
          } else if (tournament.scoringType === 'points') {
            changeSummaries.push({
              label: isId ? 'Poin per Match' : 'Points per Match',
              from: formatPointsTarget(tournament.settings.pointsPerMatch),
              to: formatPointsTarget(editPointsPerMatch),
            });
          }
        }

        const commitEditDetails = () => {
          const trimmedName = editName.trim() ? editName.trim() : tournament.name;
          const logParts: string[] = [];
          if (trimmedName !== tournament.name) {
            logParts.push(
              isId
                ? `Nama: "${tournament.name}" → "${trimmedName}"`
                : `Name: "${tournament.name}" → "${trimmedName}"`
            );
          }
          for (const item of changeSummaries) {
            logParts.push(`${item.label}: ${item.from} → ${item.to}`);
          }

          updateTournament(tournament.id, (prev) => ({
            ...prev,
            name: trimmedName,
            settings: isFinished
              ? prev.settings
              : {
                  ...prev.settings,
                  tiebreakingRule: editTiebreaker,
                  disableCompensationPoints: editDisableCompensation,
                  ...(prev.scoringType === 'normal'
                    ? {
                        normalScoringRule: {
                          mode: editNormalMode,
                          target: editNormalTarget,
                        },
                      }
                    : {}),
                  ...(prev.scoringType === 'points'
                    ? {
                        pointsPerMatch: editPointsPerMatch,
                      }
                    : {}),
                },
            logs:
              logParts.length > 0
                ? [
                    {
                      id: uid('log'),
                      timestamp: new Date().toISOString(),
                      message: isId
                        ? `Pengaturan turnamen diperbarui (${logParts.join('; ')})`
                        : `Tournament settings updated (${logParts.join('; ')})`,
                    },
                    ...prev.logs,
                  ]
                : prev.logs,
          }));
          haptic([10, 20]);
          setShowEditConfirm(false);
          setShowEditDetails(false);
        };

        return (
          <>
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
              <div className="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">
                    {isId ? 'Ubah Detail Turnamen' : 'Edit Tournament'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowEditDetails(false)}
                    aria-label={isId ? 'Tutup' : 'Close'}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                      {isId ? 'Nama Turnamen' : 'Tournament Name'}
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-base font-semibold outline-none"
                    />
                  </div>

                  {isFinished ? (
                    <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 text-xs text-[var(--text-secondary)]">
                      {isId
                        ? 'Aturan skor, kompensasi poin, dan tiebreaker dikunci karena turnamen sudah selesai. Hanya nama turnamen yang dapat diubah.'
                        : 'Scoring rules, compensation points, and tiebreaker are locked because this tournament is finished. Only the tournament name can be edited.'}
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                          {isId ? 'Aturan Seri (Tiebreaker)' : 'Tiebreaking Rule'}
                        </label>
                        <SelectField
                          wrapperClassName="mt-1"
                          value={editTiebreaker}
                          onChange={(e) => setEditTiebreaker(e.target.value as TiebreakingRule)}
                          className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs font-semibold outline-none"
                        >
                          <option value="allow_tied">
                            {isId
                              ? 'Peringkat seri sama (1, 2, 2, 3...)'
                              : 'Allow tied ranks (1, 2, 2, 3...)'}
                          </option>
                          <option value="skip_after_tied">
                            {isId
                              ? 'Lompati setelah seri (1, 2, 2, 4...)'
                              : 'Skip after tied ranks (1, 2, 2, 4...)'}
                          </option>
                          <option value="no_tied">
                            {isId
                              ? 'Tanpa seri (H2H & selisih skor)'
                              : 'No tied ranks (H2H & diff)'}
                          </option>
                        </SelectField>
                      </div>

                      {/* Compensation Points (+M) Toggle */}
                      <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[var(--text-primary)]">
                              {isId ? 'Kompensasi Poin (+M)' : 'Compensation Points (+M)'}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                              {isId
                                ? 'Beri poin rata-rata untuk pemain yang mendapat rest agar adil.'
                                : 'Grant average points to resting players for fair standings.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={!editDisableCompensation}
                            aria-label={
                              isId ? 'Aktifkan Kompensasi Poin' : 'Enable Compensation Points'
                            }
                            onClick={() => {
                              haptic();
                              setEditDisableCompensation((v) => !v);
                            }}
                            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition ${
                              !editDisableCompensation
                                ? 'bg-[var(--primary)]'
                                : 'bg-[var(--border-warm)]'
                            }`}
                          >
                            <span
                              className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                                !editDisableCompensation ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                        <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
                          {!editDisableCompensation
                            ? isId
                              ? 'Status: Aktif (Leaderboard langsung hitung ulang)'
                              : 'Status: Enabled (Recalculates leaderboard immediately)'
                            : isId
                            ? 'Status: Nonaktif (Tanpa +M)'
                            : 'Status: Disabled (No +M)'}
                        </p>
                      </div>

                      {/* Scoring Rule (Normal or Points) */}
                      {tournament.scoringType === 'normal' && (
                        <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-2.5">
                          <label className="block text-[11px] font-bold uppercase text-[var(--text-muted)]">
                            {isId ? 'Aturan Skor Normal' : 'Normal Scoring Rule'}
                          </label>
                          <SelectField
                            aria-label={isId ? 'Mode Skor Normal' : 'Normal Scoring Rule Mode'}
                            value={editNormalMode}
                            onChange={(e) => {
                              haptic();
                              setEditNormalMode(e.target.value as 'first_to' | 'total_of');
                            }}
                            className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-bold outline-none"
                          >
                            <option value="first_to">
                              {isId ? 'First to (Kejar Poin)' : 'First to (Target Wins)'}
                            </option>
                            <option value="total_of">
                              {isId ? 'Total of (Jumlah Game)' : 'Total of (Fixed Games)'}
                            </option>
                          </SelectField>

                          <div className="flex items-center justify-between rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-1.5">
                            <span className="text-[11px] font-bold text-[var(--text-muted)]">
                              Target
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                aria-label={
                                  isId ? 'Kurangi Target Skor Normal' : 'Decrease Normal Target'
                                }
                                onClick={() => {
                                  haptic();
                                  setEditNormalTarget((t) => Math.max(1, t - 1));
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] active:scale-95 transition"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-6 text-center font-display text-base font-extrabold text-[var(--primary)]">
                                {editNormalTarget}
                              </span>
                              <button
                                type="button"
                                aria-label={
                                  isId ? 'Tambah Target Skor Normal' : 'Increase Normal Target'
                                }
                                onClick={() => {
                                  haptic();
                                  setEditNormalTarget((t) => Math.min(12, t + 1));
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[#F7F2E7] active:scale-95 transition"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {tournament.scoringType === 'points' && (
                        <div>
                          <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                            {isId ? 'Poin per Match' : 'Points per Match'}
                          </label>
                          <SelectField
                            wrapperClassName="mt-1"
                            value={String(editPointsPerMatch)}
                            onChange={(e) => {
                              haptic();
                              setEditPointsPerMatch(
                                e.target.value === 'unlimited'
                                  ? 'unlimited'
                                  : Number(e.target.value)
                              );
                            }}
                            className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs font-semibold outline-none"
                          >
                            <option value="16">{isId ? '16 Poin' : '16 Points'}</option>
                            <option value="21">{isId ? '21 Poin' : '21 Points'}</option>
                            <option value="24">{isId ? '24 Poin' : '24 Points'}</option>
                            <option value="32">{isId ? '32 Poin' : '32 Points'}</option>
                            <option value="unlimited">
                              {isId ? 'Jumlah Tidak Ditentukan' : 'Undefined Amount'}
                            </option>
                          </SelectField>
                        </div>
                      )}

                      {hasAnyFinishedMatch && scoringRuleChanged && (
                        <div className="flex items-start gap-2 rounded-2xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3 text-[11px] leading-relaxed text-[var(--text-primary)]">
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[var(--warning)]" />
                          <span>
                            {isId
                              ? 'Peringatan: Sudah ada match yang selesai. Skor ronde sebelumnya tidak berubah otomatis dan perubahan aturan skor bisa membuat bobot poin antar ronde menjadi tidak setara.'
                              : 'Warning: Some matches are already finished. Previous scores will not auto-adjust, and changing scoring rules mid-tournament may make point weights across rounds unequal.'}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditDetails(false)}
                    className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (anyRuleChanged) {
                        haptic();
                        setShowEditConfirm(true);
                      } else {
                        commitEditDetails();
                      }
                    }}
                    className="rounded-xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
                  >
                    {isId ? 'Simpan' : 'Save'}
                  </button>
                </div>
              </div>
            </div>

            {showEditConfirm && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4">
                <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                        scoringRuleChanged && hasAnyFinishedMatch
                          ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                          : 'bg-[var(--primary)]/10 text-[var(--primary)]'
                      }`}
                    >
                      <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold">
                        {isId ? 'Konfirmasi Perubahan Pengaturan' : 'Confirm Settings Change'}
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {isId
                          ? 'Pastikan perubahan di bawah sudah sesuai:'
                          : 'Please review the changes below:'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 text-xs">
                    {changeSummaries.map((item) => (
                      <div key={item.label} className="space-y-0.5">
                        <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                          {item.label}
                        </p>
                        <p className="font-semibold">
                          <span className="text-[var(--text-muted)]">{item.from}</span>{' '}
                          <span className="text-[var(--primary)]">→ {item.to}</span>
                        </p>
                      </div>
                    ))}
                  </div>

                  {scoringRuleChanged && hasAnyFinishedMatch ? (
                    <div className="rounded-2xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3 text-[11px] leading-relaxed text-[var(--text-primary)]">
                      <p className="font-bold text-[var(--warning)]">
                        {isId
                          ? 'Peringatan: Turnamen Sudah Berjalan'
                          : 'Warning: Matches Already Completed'}
                      </p>
                      <p className="mt-1">
                        {isId
                          ? 'Skor pertandingan sebelumnya tetap tersimpan apa adanya. Mengubah aturan skor setelah ronde selesai dapat memengaruhi keadilan poin & peringkat leaderboard (terutama jika diurutkan berdasarkan Points atau memakai +M).'
                          : 'Existing match scores will remain unchanged. Changing the scoring rule after completed matches may affect leaderboard point fairness across rounds (especially when sorting by Points or using +M).'}
                      </p>
                    </div>
                  ) : compensationChanged && hasAnyFinishedMatch ? (
                    <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      {isId
                        ? 'Poin kompensasi (+M) dan klasemen leaderboard akan langsung dihitung ulang.'
                        : 'Compensation points (+M) and the leaderboard standings will recalculate immediately.'}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEditConfirm(false)}
                      className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
                    >
                      {isId ? 'Kembali' : 'Back'}
                    </button>
                    <button
                      type="button"
                      onClick={commitEditDetails}
                      className={`rounded-xl py-2.5 text-xs font-bold text-white ${
                        scoringRuleChanged && hasAnyFinishedMatch
                          ? 'bg-[var(--danger)]'
                          : 'bg-[var(--primary)]'
                      }`}
                    >
                      {isId ? 'Ya, Simpan' : 'Confirm & Save'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {/* Logs Modal */}
      {showLogs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md max-h-[80dvh] overflow-y-auto rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 animate-mc-pop">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {isId ? 'Riwayat Turnamen' : 'Tournament Logs'}
              </h3>
              <button
                type="button"
                onClick={() => setShowLogs(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {tournament.logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 text-xs"
                >
                  <p className="font-semibold">{log.message}</p>
                  <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                    {new Date(log.timestamp).toLocaleString(isId ? 'id-ID' : 'en-US')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 text-center animate-mc-pop">
            <img
              src="/logo.jpeg"
              alt="MC Padel"
              className="mx-auto h-14 w-14 rounded-full object-cover ring-2 ring-[var(--gold)]"
            />
            <h3 className="font-display text-lg font-bold">
              {isId ? 'Bantuan MC Padel' : 'MC Padel Support'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {isId
                ? 'Ketuk kartu pertandingan untuk memasukkan skor di Papan Skor Digital. Pertandingan yang selesai otomatis memperbarui klasemen serta rotasi Mexicano/KOTH.'
                : 'Tap any match card to enter scores in the Digital Scoreboard. Finished matches automatically update standings & Mexicano/KOTH rotations.'}
            </p>
            <a
              href="https://www.instagram.com/mcpadelbandung"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs font-bold text-[var(--primary)] underline decoration-[var(--gold)] underline-offset-2 hover:opacity-80"
            >
              @mcpadelbandung
            </a>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="w-full rounded-xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
          </div>
        </div>
      )}

      {/* Finish Confirmation Modal + Photo Documentation Upload */}
      {showFinishConfirm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <h3 className="font-display text-lg font-bold">
              {isId ? 'Selesaikan Turnamen?' : 'Finish Tournament?'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {isId
                ? 'Turnamen akan ditandai selesai dan klasemen akhir akan ditampilkan. Anda juga bisa mengunggah foto dokumentasi sekarang.'
                : 'The tournament will be marked as finished and the final standings will be displayed. You can also upload documentation photos now.'}
            </p>

            {canUploadDocs ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] p-3.5 space-y-2.5">
              <label
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--gold-soft)] py-2.5 text-xs font-bold text-[var(--primary)] ${
                  uploadingPhotos ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                {uploadingPhotos ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--primary)]" />
                    {isId
                      ? `Mengunggah ${uploadProgress ? `${uploadProgress.overallPercent}%` : '...'}`
                      : `Uploading ${uploadProgress ? `${uploadProgress.overallPercent}%` : '...'}`}
                  </span>
                ) : (
                  <>
                    <Camera className="h-4 w-4 text-[var(--primary)]" />
                    {isId ? 'Unggah Foto Dokumentasi' : 'Upload Documentation Photos'}
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploadingPhotos}
                  onChange={(e) => handleUploadFinishPhotos(e, false)}
                  className="hidden"
                />
              </label>

              {uploadingPhotos && uploadProgress && (
                <div className="rounded-xl border border-[var(--gold)]/50 bg-[var(--bg-surface)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--primary)]">
                    <span className="flex items-center gap-1.5 truncate">
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                      {isId
                        ? `Foto ${uploadProgress.current}/${uploadProgress.total}: ${uploadProgress.fileName}`
                        : `Photo ${uploadProgress.current}/${uploadProgress.total}: ${uploadProgress.fileName}`}
                    </span>
                    <span className="shrink-0 font-extrabold">{uploadProgress.overallPercent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] via-[var(--gold)] to-[var(--primary)] animate-pulse transition-all duration-200"
                      style={{ width: `${Math.max(5, uploadProgress.overallPercent)}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-[11px] font-semibold text-[var(--danger)]">
                  {uploadError}
                </p>
              )}

              {pendingPhotos.length > 0 && (
                <div className="grid grid-cols-3 gap-1.5">
                  {pendingPhotos.map((src, i) => (
                    <div key={i} className="relative rounded-xl overflow-hidden">
                      <DocPhotoThumb
                        src={src}
                        alt={`${isId ? 'Unggahan' : 'Upload'} ${i + 1}`}
                        heightClass="h-16"
                        sizes="110px"
                        hoverZoom={false}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          deleteRemoteBlobIfUrl(src);
                          setPendingPhotos(pendingPhotos.filter((_, idx) => idx !== i));
                        }}
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] px-3.5 py-3 text-xs text-[var(--text-secondary)]">
                <Lock className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                <span>
                  {isId
                    ? 'Upload foto dokumentasi terkunci pada akun Demo (fitur Pro).'
                    : 'Documentation photo upload is locked on Demo accounts (Pro feature).'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  pendingPhotos.forEach(deleteRemoteBlobIfUrl);
                  setPendingPhotos([]);
                  setUploadError('');
                  setShowFinishConfirm(false);
                }}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={uploadingPhotos}
                onClick={handleFinishTournament}
                className="rounded-xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7] disabled:opacity-50"
              >
                {isId ? 'Selesai' : 'Finish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Scores Confirmation Pop-up */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reset-confirm-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="reset-confirm-title"
                className="font-display text-lg font-extrabold text-[var(--primary)]"
              >
                {isId ? 'Reset Semua Skor?' : 'Reset All Scores?'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {isId ? (
                  <>
                    Seluruh skor pertandingan pada turnamen <strong>{tournament.name}</strong> akan
                    dikembalikan ke <strong>0 - 0</strong> dan status kembali aktif. Tindakan ini
                    tidak dapat dibatalkan.
                  </>
                ) : (
                  <>
                    All match scores in <strong>{tournament.name}</strong> will be reset to{' '}
                    <strong>0 - 0</strong> and status set back to active. This action cannot be
                    undone.
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleResetTournament();
                  setShowResetConfirm(false);
                }}
                className="rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
              >
                {isId ? 'Ya, Reset Skor' : 'Yes, Reset Scores'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Tournament Confirmation Pop-up */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-confirm-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="delete-confirm-title"
                className="font-display text-lg font-extrabold text-[var(--danger)]"
              >
                {isId ? 'Hapus Turnamen?' : 'Delete Tournament?'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {isId ? (
                  <>
                    Turnamen <strong>{tournament.name}</strong> beserta seluruh ronde, skor, dan
                    dokumentasi akan dihapus permanen. Yakin ingin melanjutkan?
                  </>
                ) : (
                  <>
                    Tournament <strong>{tournament.name}</strong> along with all rounds, scores,
                    and documentation will be permanently deleted. Are you sure?
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  setShowDeleteConfirm(false);
                  deleteTournament(tournament.id);
                  router.push('/');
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
      {showDuplicateConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-duplicate-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
                <Copy className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="detail-duplicate-title"
                  className="font-display text-base font-extrabold text-[var(--primary)]"
                >
                  {isId ? 'Duplikat Turnamen?' : 'Duplicate Tournament?'}
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {isId
                    ? 'Skor akan direset 0-0 dengan daftar pemain & aturan yang sama.'
                    : 'Scores will reset to 0-0 with the same player list & rules.'}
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
                placeholder={`${tournament.name} (${isId ? 'Salinan' : 'Copy'})`}
                className="mt-1.5 w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowDuplicateConfirm(false)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  setShowDuplicateConfirm(false);
                  const copy = duplicateTournament(tournament.id, duplicateName);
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

      {/* Unfinish / Reopen Confirmation Pop-up */}
      {showUnfinishConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="unfinish-confirm-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
              <Unlock className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="unfinish-confirm-title"
                className="font-display text-lg font-extrabold text-[var(--primary)]"
              >
                {isId ? 'Buka Kunci Turnamen (Unfinish)?' : 'Reopen Tournament (Unfinish)?'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {isId ? (
                  <>
                    Status turnamen akan kembali <strong>Aktif</strong> sehingga Anda bisa mengubah
                    skor, mengedit pemain/lapangan, atau menambah ronde berikutnya lagi.
                  </>
                ) : (
                  <>
                    Tournament status will return to <strong>Active</strong> so you can edit
                    scores, update players/courts, or generate additional rounds again.
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowUnfinishConfirm(false)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleUnfinishTournament}
                className="rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
              >
                {isId ? 'Ya, Buka Kunci' : 'Yes, Unfinish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox Preview & Download Modal */}
      {lightboxPhotoIdx !== null && tournament.photos && tournament.photos.length > 0 && (
        <PhotoLightboxModal
          photos={tournament.photos}
          activeIndex={lightboxPhotoIdx}
          tournamentName={tournament.name}
          onChangeIndex={setLightboxPhotoIdx}
          onClose={() => setLightboxPhotoIdx(null)}
          onRequestDelete={(src, idx) => setDeletePhotoTarget({ src, idx })}
        />
      )}

      {/* Delete Documentation Photo Confirmation Pop-up */}
      {deletePhotoTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-photo-confirm-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="mx-auto h-24 w-32 overflow-hidden rounded-2xl border border-[var(--border-warm)]">
              <img
                src={deletePhotoTarget.src}
                alt={isId ? 'Pratinjau foto akan dihapus' : 'Preview photo to delete'}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-1.5">
              <h3
                id="delete-photo-confirm-title"
                className="font-display text-lg font-extrabold text-[var(--danger)]"
              >
                {isId ? 'Hapus Foto Dokumentasi?' : 'Delete Documentation Photo?'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {isId
                  ? 'Foto ini akan dihapus permanen dari galeri turnamen dan penyimpanan. Yakin ingin menghapusnya?'
                  : 'This photo will be permanently deleted from the tournament gallery and storage. Are you sure you want to delete it?'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeletePhotoTarget(null)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  const { src, idx } = deletePhotoTarget;
                  const nextLen = (tournament.photos?.length || 1) - 1;
                  deleteRemoteBlobIfUrl(src);
                  updateTournament(tournament.id, (prev) => ({
                    ...prev,
                    photos: (prev.photos || []).filter((_, i) => i !== idx),
                  }));
                  setDeletePhotoTarget(null);
                  if (lightboxPhotoIdx !== null) {
                    if (nextLen <= 0) {
                      setLightboxPhotoIdx(null);
                    } else {
                      setLightboxPhotoIdx(Math.min(lightboxPhotoIdx, nextLen - 1));
                    }
                  }
                }}
                className="rounded-2xl bg-[var(--danger)] py-2.5 text-xs font-bold text-white"
              >
                {isId ? 'Ya, Hapus' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reshuffle Round Confirmation Pop-up */}
      {reshuffleTargetRound && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reshuffle-confirm-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
              <RefreshCw className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="reshuffle-confirm-title"
                className="font-display text-lg font-extrabold text-[var(--primary)]"
              >
                {isId ? 'Acak Ulang Turnamen?' : 'Reshuffle Tournament?'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {isId
                  ? 'Susunan pasangan, lawan, dan giliran istirahat di seluruh ronde akan diacak ulang agar tetap seimbang. Yakin ingin melanjutkan?'
                  : 'Player pairings, matchups, and rest rotation across all rounds will be reshuffled cleanly. Are you sure you want to continue?'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setReshuffleTargetRound(null)}
                className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleReshuffleRound();
                  setReshuffleTargetRound(null);
                }}
                className="rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
              >
                {isId ? 'Ya, Acak Ulang' : 'Yes, Reshuffle'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Link Players Modal (Active & Past Tournaments) */}
      {showLinkPlayers && !isDemo && (
        <LinkPlayersModal
          tournament={tournament}
          ownerId={
            currentAccount?.role === 'admin'
              ? tournament.ownerId || 'zhorif'
              : currentAccount?.username || 'zhorif'
          }
          isId={isId}
          onSaveLinks={(updatedParticipants) => {
            updateTournament(tournament.id, (prev) => ({
              ...prev,
              participants: updatedParticipants,
            }));
          }}
          onClose={() => setShowLinkPlayers(false)}
        />
      )}

      {/* Player Analysis Bottom Sheet */}
      {selectedAnalysisEntry && (
        <PlayerAnalysisModal
          tournament={tournament}
          entry={selectedAnalysisEntry}
          onClose={() => setSelectedAnalysisEntry(null)}
        />
      )}
    </AppShell>
  );
}

export default function TournamentDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] mc-net-pattern">
          <div className="h-12 w-12 rounded-full border-4 border-[var(--gold)] border-t-[var(--primary)] animate-spin" />
        </div>
      }
    >
      <TournamentDetailContent />
    </Suspense>
  );
}
