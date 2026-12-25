import {
  AmericanoCourtUsage,
  FORMAT_DEFINITIONS,
  LeaderboardEntry,
  Match,
  Participant,
  Round,
  Tournament,
  TournamentFormatId,
} from '@/types/tournament';

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getFormatDef(format: TournamentFormatId) {
  return FORMAT_DEFINITIONS.find((f) => f.id === format) || FORMAT_DEFINITIONS[0];
}

export function isTeamBasedFormat(tournament: Pick<Tournament, 'format' | 'settings'>): boolean {
  if (tournament.format === 'custom' || tournament.format === 'club_custom') {
    return tournament.settings.customParticipantType === 'teams';
  }
  return getFormatDef(tournament.format).isTeam;
}

export function isSingleFormat(format: TournamentFormatId): boolean {
  return getFormatDef(format).isSingle;
}

export function isAmericanoFamilyFormat(format: TournamentFormatId): boolean {
  return (
    getFormatDef(format).category === 'americano' ||
    format === 'club_americano' ||
    format === 'club_team_americano'
  );
}

/**
 * Extract individual player names from a participant (preferring stored full Reclub `members`
 * for fixed-partner teams, with `&`/`+`/`/` split fallback for legacy team entries).
 */
export function extractIndividualPlayerNames(
  p: Pick<Participant, 'name' | 'members'>,
  isTeamFormat: boolean
): string[] {
  if (p.members && p.members.length > 0) {
    const cleaned = p.members.map((m) => m.trim()).filter(Boolean);
    if (cleaned.length > 0) return cleaned;
  }
  const raw = p.name.trim();
  if (!raw) return [];
  if (isTeamFormat) {
    const parts = raw
      .split(/\s*(?:&|\+|\/)\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 2) return parts;
  }
  return [raw];
}

export interface AmericanoPlanEstimate {
  totalRounds: number;
  totalMatches: number;
  exactUniqueMatches: number;
  matchesPerRound: number;
  lastRoundMatches: number;
  hasPartialFinalRound: boolean;
  usesFewerCourtsOnLastRound: boolean;
}

export function estimateAmericanoFullPlan(
  format: TournamentFormatId,
  participantCount: number,
  courtCount: number,
  courtUsage: AmericanoCourtUsage = 'fill_all',
  extra?: {
    clubACount?: number;
    clubBCount?: number;
    maleCount?: number;
    femaleCount?: number;
  }
): AmericanoPlanEstimate {
  const def = getFormatDef(format);
  const playersPerMatch = def.isTeam || def.isSingle ? 2 : 4;
  const maxMatchesPerRound = Math.max(
    1,
    Math.min(Math.max(1, courtCount), Math.floor(participantCount / playersPerMatch))
  );

  let exactUniqueMatches = 1;
  if (participantCount >= playersPerMatch) {
    if (format === 'club_team_americano') {
      const a = extra?.clubACount ?? Math.floor(participantCount / 2);
      const b = extra?.clubBCount ?? Math.ceil(participantCount / 2);
      exactUniqueMatches = Math.max(1, a * b);
    } else if (def.isTeam || def.isSingle) {
      exactUniqueMatches = Math.max(1, Math.floor((participantCount * (participantCount - 1)) / 2));
    } else if (format === 'mix_americano') {
      const m = extra?.maleCount ?? Math.floor(participantCount / 2);
      const f = extra?.femaleCount ?? Math.ceil(participantCount / 2);
      exactUniqueMatches = Math.max(1, Math.ceil((m * f) / 2));
    } else if (format === 'club_americano') {
      const a = extra?.clubACount ?? Math.floor(participantCount / 2);
      const b = extra?.clubBCount ?? Math.ceil(participantCount / 2);
      exactUniqueMatches = Math.max(
        1,
        Math.ceil((a * Math.max(0, a - 1)) / 2),
        Math.ceil((b * Math.max(0, b - 1)) / 2)
      );
    } else {
      const rawTotal = (participantCount * (participantCount - 1)) / 4;
      exactUniqueMatches = Math.max(
        1,
        courtUsage === 'fill_all' ? Math.floor(rawTotal) : Math.ceil(rawTotal)
      );
    }
  }

  const remainder = exactUniqueMatches % maxMatchesPerRound;
  const hasPartialFinalRound = remainder > 0;

  if (courtUsage === 'allow_fewer' && hasPartialFinalRound) {
    const totalRounds = Math.max(
      1,
      Math.min(30, Math.ceil(exactUniqueMatches / maxMatchesPerRound))
    );
    return {
      totalRounds,
      totalMatches: exactUniqueMatches,
      exactUniqueMatches,
      matchesPerRound: maxMatchesPerRound,
      lastRoundMatches: remainder,
      hasPartialFinalRound,
      usesFewerCourtsOnLastRound: true,
    };
  }

  // Fill All Courts: match PDLUP Math.floor(exactUniqueMatches / maxMatchesPerRound)
  const totalRounds = Math.max(
    1,
    Math.min(30, Math.floor(exactUniqueMatches / maxMatchesPerRound))
  );
  return {
    totalRounds,
    totalMatches: totalRounds * maxMatchesPerRound,
    exactUniqueMatches,
    matchesPerRound: maxMatchesPerRound,
    lastRoundMatches: maxMatchesPerRound,
    hasPartialFinalRound,
    usesFewerCourtsOnLastRound: false,
  };
}

export function isDynamicRankingFormat(format: TournamentFormatId): boolean {
  return (
    format === 'mexicano' ||
    format === 'team_mexicano' ||
    format === 'mixicano' ||
    format === 'single_mexicano' ||
    format === 'club_mexicano' ||
    format === 'koth' ||
    format === 'team_koth'
  );
}

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Compute live leaderboard from finished matches.
 */
export function computeLeaderboard(tournament: Tournament): LeaderboardEntry[] {
  const statsMap = new Map<string, LeaderboardEntry>();

  for (const p of tournament.participants) {
    statsMap.set(p.id, {
      participantId: p.id,
      name: p.name,
      rank: 1,
      gamesPlayed: 0,
      gamesMissed: 0,
      wins: 0,
      losses: 0,
      ties: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      diff: 0,
      compensationPoints: 0,
      totalPoints: 0,
      winRate: 0,
      setsWon: 0,
      setsLost: 0,
      isGuest: p.isGuest,
      club: p.club,
      gender: p.gender,
      groupId: p.groupId,
      attendance: p.attendance,
      joinedAtRound: p.joinedAtRound,
      leftAtRound: p.leftAtRound,
    });
  }

  let completedRoundsCount = 0;

  for (const round of tournament.rounds) {
    const roundFinishedMatches = round.matches.filter((m) => m.finished);
    if (roundFinishedMatches.length > 0) {
      completedRoundsCount++;
    }

    const playedInRound = new Set<string>();

    for (const match of round.matches) {
      if (!match.finished) continue;

      const sA = match.scoreA;
      const sB = match.scoreB;
      const aWon = sA > sB;
      const bWon = sB > sA;
      const isTie = sA === sB;

      // Calculate sets won if games_sets mode
      let setsA = 0;
      let setsB = 0;
      if (tournament.scoringType === 'games_sets' && match.sets && match.sets.length > 0) {
        for (const set of match.sets) {
          if (set.teamA > set.teamB) setsA++;
          else if (set.teamB > set.teamA) setsB++;
        }
      }

      // Points awarded for standings
      let ptsA = sA;
      let ptsB = sB;

      if (tournament.scoringType === 'games_sets') {
        const mrp = tournament.settings.matchResultPoints;
        ptsA = aWon ? mrp.win : isTie ? mrp.draw : mrp.loss;
        ptsB = bWon ? mrp.win : isTie ? mrp.draw : mrp.loss;
      } else if (
        (tournament.format === 'koth' || tournament.format === 'team_koth') &&
        round.number >= tournament.settings.kothStartRoundForCourtPoints
      ) {
        const courtBonus =
          tournament.settings.kothWinningPointsPerCourt[match.courtIndex] ?? 1;
        ptsA = aWon ? sA + courtBonus : sA;
        ptsB = bWon ? sB + courtBonus : sB;
      }

      for (const pid of match.sideA) {
        const entry = statsMap.get(pid);
        if (!entry) continue;
        playedInRound.add(pid);
        entry.gamesPlayed += 1;
        entry.pointsFor += sA;
        entry.pointsAgainst += sB;
        entry.totalPoints += ptsA;
        entry.setsWon += setsA;
        entry.setsLost += setsB;
        if (aWon) entry.wins += 1;
        else if (bWon) entry.losses += 1;
        else entry.ties += 1;
      }

      for (const pid of match.sideB) {
        const entry = statsMap.get(pid);
        if (!entry) continue;
        playedInRound.add(pid);
        entry.gamesPlayed += 1;
        entry.pointsFor += sB;
        entry.pointsAgainst += sA;
        entry.totalPoints += ptsB;
        entry.setsWon += setsB;
        entry.setsLost += setsA;
        if (bWon) entry.wins += 1;
        else if (aWon) entry.losses += 1;
        else entry.ties += 1;
      }
    }

    if (roundFinishedMatches.length > 0) {
      for (const restId of round.restingIds) {
        const entry = statsMap.get(restId);
        if (entry && !playedInRound.has(restId)) {
          entry.gamesMissed += 1;
        }
      }
    }
  }

  // Compute max games played & average points per game for +M compensation points
  // Keep all participants on the leaderboard (including Not Arrived and Left players)
  const entries = Array.from(statsMap.values());
  const maxGames = entries.reduce((max, e) => Math.max(max, e.gamesPlayed), 0);
  const totalSlots = entries.reduce((sum, e) => sum + e.gamesPlayed, 0);
  const totalRawPoints = entries.reduce((sum, e) => sum + e.totalPoints, 0);
  const globalAvgPerGame = totalSlots > 0 ? totalRawPoints / totalSlots : 0;

  for (const e of entries) {
    e.diff = e.pointsFor - e.pointsAgainst;
    e.winRate = e.gamesPlayed > 0 ? Math.round((e.wins / e.gamesPlayed) * 100) : 0;

    if (
      !tournament.settings.disableCompensationPoints &&
      maxGames > 0 &&
      e.gamesPlayed > 0 &&
      e.gamesPlayed < maxGames &&
      completedRoundsCount > 0
    ) {
      const missedDiff = Math.min(maxGames - e.gamesPlayed, e.gamesMissed);
      if (missedDiff > 0) {
        const comp = Math.floor(globalAvgPerGame * missedDiff);
        e.compensationPoints = comp;
        e.totalPoints += comp;
      }
    }
  }

  // Head-to-head lookup for tiebreaking
  const h2hWins = new Map<string, number>();
  for (const r of tournament.rounds) {
    for (const m of r.matches) {
      if (!m.finished || m.scoreA === m.scoreB) continue;
      const winners = m.scoreA > m.scoreB ? m.sideA : m.sideB;
      const losers = m.scoreA > m.scoreB ? m.sideB : m.sideA;
      for (const w of winners) {
        for (const l of losers) {
          h2hWins.set(`${w}->${l}`, (h2hWins.get(`${w}->${l}`) || 0) + 1);
        }
      }
    }
  }

  const exactWinRate = (e: LeaderboardEntry) => (e.gamesPlayed > 0 ? e.wins / e.gamesPlayed : 0);

  const sortBy = tournament.settings.sortLeaderboardBy;
  entries.sort((a, b) => {
    if (sortBy === 'wins') {
      if (b.wins !== a.wins) return b.wins - a.wins;
      const wrDiff = exactWinRate(b) - exactWinRate(a);
      if (Math.abs(wrDiff) > 1e-9) return wrDiff;
      if (b.diff !== a.diff) return b.diff - a.diff;
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    } else {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.diff !== a.diff) return b.diff - a.diff;
      if (b.wins !== a.wins) return b.wins - a.wins;
      const wrDiff = exactWinRate(b) - exactWinRate(a);
      if (Math.abs(wrDiff) > 1e-9) return wrDiff;
    }
    const h2hA = h2hWins.get(`${a.participantId}->${b.participantId}`) || 0;
    const h2hB = h2hWins.get(`${b.participantId}->${a.participantId}`) || 0;
    if (h2hB !== h2hA) return h2hB - h2hA;
    return a.name.localeCompare(b.name);
  });

  // Apply tiebreaking rule for ranks
  const rule = tournament.settings.tiebreakingRule;
  for (let i = 0; i < entries.length; i++) {
    if (i === 0 || rule === 'no_tied') {
      entries[i].rank = i + 1;
      continue;
    }
    const prev = entries[i - 1];
    const curr = entries[i];
    const h2hPrev = h2hWins.get(`${prev.participantId}->${curr.participantId}`) || 0;
    const h2hCurr = h2hWins.get(`${curr.participantId}->${prev.participantId}`) || 0;
    const sameH2h = h2hPrev === h2hCurr;
    const sameWr = Math.abs(exactWinRate(prev) - exactWinRate(curr)) < 1e-9;

    const isTied =
      sortBy === 'wins'
        ? prev.wins === curr.wins &&
          sameWr &&
          prev.diff === curr.diff &&
          prev.totalPoints === curr.totalPoints &&
          sameH2h
        : prev.totalPoints === curr.totalPoints &&
          prev.diff === curr.diff &&
          prev.wins === curr.wins &&
          sameWr &&
          sameH2h;

    if (isTied) {
      curr.rank = prev.rank;
    } else if (rule === 'allow_tied') {
      curr.rank = prev.rank + 1;
    } else {
      // skip_after_tied
      curr.rank = i + 1;
    }
  }

  return entries;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Helper to track partner & opponent frequencies across existing rounds
 */
function buildHistoryMatrices(rounds: Round[]) {
  const partnerCount = new Map<string, number>();
  const opponentCount = new Map<string, number>();
  const gamesPlayed = new Map<string, number>();
  const lastPartnerPairs = new Set<string>();
  const lastRestRound = new Map<string, number>();
  const restPairCount = new Map<string, number>();

  const inc = (map: Map<string, number>, a: string, b: string) => {
    const key = pairKey(a, b);
    map.set(key, (map.get(key) || 0) + 1);
  };

  rounds.forEach((r, rIdx) => {
    const isLastRound = rIdx === rounds.length - 1;
    for (const m of r.matches) {
      for (const id of [...m.sideA, ...m.sideB]) {
        gamesPlayed.set(id, (gamesPlayed.get(id) || 0) + 1);
      }
      if (m.sideA.length === 2) {
        inc(partnerCount, m.sideA[0], m.sideA[1]);
        if (isLastRound) lastPartnerPairs.add(pairKey(m.sideA[0], m.sideA[1]));
      }
      if (m.sideB.length === 2) {
        inc(partnerCount, m.sideB[0], m.sideB[1]);
        if (isLastRound) lastPartnerPairs.add(pairKey(m.sideB[0], m.sideB[1]));
      }
      for (const a of m.sideA) {
        for (const b of m.sideB) {
          inc(opponentCount, a, b);
        }
      }
    }

    for (let i = 0; i < r.restingIds.length; i++) {
      const rid = r.restingIds[i];
      lastRestRound.set(rid, r.number);
      for (let j = i + 1; j < r.restingIds.length; j++) {
        inc(restPairCount, rid, r.restingIds[j]);
      }
    }
  });

  return {
    partnerCount,
    opponentCount,
    gamesPlayed,
    lastPartnerPairs,
    lastRestRound,
    restPairCount,
  };
}

function binomialCount(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const r = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= r; i++) {
    res = (res * (n - r + i)) / i;
  }
  return Math.round(res);
}

/**
 * Globally select who plays vs who rests in a round to eliminate repeated rest pairs,
 * prevent consecutive rests, balance play streaks, and (when provided) minimize partner repeats.
 */
function selectOptimalPlayingPool(
  baseIds: string[],
  targetPlayingCount: number,
  roundNumber: number,
  effectiveGamesPlayed: (id: string) => number,
  lastRestRound: Map<string, number>,
  restPairCount: Map<string, number>,
  evaluatePoolPairingCost?: (playingPool: string[]) => number
): string[] {
  if (baseIds.length <= targetPlayingCount) {
    return [...baseIds];
  }

  // Randomize base tie order so we never lock onto participants[] index order
  const shuffled = shuffleArray(baseIds);
  shuffled.sort((a, b) => effectiveGamesPlayed(a) - effectiveGamesPlayed(b));

  const cutoffGames = effectiveGamesPlayed(shuffled[targetPlayingCount - 1]);
  const mandatory = shuffled.filter((id) => effectiveGamesPlayed(id) < cutoffGames);
  const tieTier = shuffled.filter((id) => effectiveGamesPlayed(id) === cutoffGames);
  const aboveTier = shuffled.filter((id) => effectiveGamesPlayed(id) > cutoffGames);
  const needFromTier = targetPlayingCount - mandatory.length;

  if (needFromTier <= 0) {
    return mandatory.slice(0, targetPlayingCount);
  }
  if (needFromTier >= tieTier.length) {
    return [...mandatory, ...tieTier].slice(0, targetPlayingCount);
  }

  const calcRestPenalty = (restIds: string[]): number => {
    let penalty = 0;
    for (let i = 0; i < restIds.length; i++) {
      const id = restIds[i];
      const lr = lastRestRound.get(id) || 0;
      if (lr === roundNumber - 1) {
        penalty += 1000; // strongly avoid consecutive rests
      }
      // Prefer resting players who rested longest ago (or never rested: lr === 0)
      penalty += lr * 15;
      for (let j = i + 1; j < restIds.length; j++) {
        penalty += getPairCount(restPairCount, id, restIds[j]) * 80;
      }
    }
    return penalty;
  };

  if (binomialCount(tieTier.length, needFromTier) <= 252) {
    const candidates: { pool: string[]; restPenalty: number }[] = [];
    const current: number[] = [];

    const walk = (start: number) => {
      if (current.length === needFromTier) {
        const chosenSet = new Set(current);
        const picked = current.map((idx) => tieTier[idx]);
        const restFromTier = tieTier.filter((_, idx) => !chosenSet.has(idx));
        const pool = [...mandatory, ...picked];
        const restAll = [...restFromTier, ...aboveTier];
        let penalty = calcRestPenalty(restAll);
        // 1-round lookahead: if picked players in tieTier equal the rest size, avoid leaving a previously-paired rest group for next round
        if (picked.length === restAll.length && picked.length >= 2) {
          for (let a = 0; a < picked.length; a++) {
            for (let b = a + 1; b < picked.length; b++) {
              penalty += getPairCount(restPairCount, picked[a], picked[b]) * 60;
            }
          }
        }
        candidates.push({
          pool,
          restPenalty: penalty,
        });
        return;
      }
      for (let i = start; i <= tieTier.length - (needFromTier - current.length); i++) {
        current.push(i);
        walk(i + 1);
        current.pop();
      }
    };
    walk(0);

    candidates.sort((a, b) => a.restPenalty - b.restPenalty);
    const topSlice = candidates.slice(0, evaluatePoolPairingCost ? 24 : 8);

    let bestPool = topSlice[0].pool;
    let bestTotal = Infinity;
    for (const cand of topSlice) {
      const pairCost = evaluatePoolPairingCost ? evaluatePoolPairingCost(cand.pool) : 0;
      const total = cand.restPenalty + pairCost + Math.random() * 0.5;
      if (total < bestTotal) {
        bestTotal = total;
        bestPool = cand.pool;
      }
    }
    return bestPool;
  }

  // Fallback for large pools: sort tieTier by most recently rested first (longest streak rests)
  const sortedTier = [...tieTier].sort((a, b) => {
    const la = lastRestRound.get(a) || 0;
    const lb = lastRestRound.get(b) || 0;
    if (la !== lb) return lb - la;
    return Math.random() - 0.5;
  });
  return [...mandatory, ...sortedTier.slice(0, needFromTier)];
}

function getPairCount(map: Map<string, number>, a: string, b: string): number {
  return map.get(pairKey(a, b)) || 0;
}

/**
 * Pick best 4 players into 2v2 teams minimizing repeat partners & opponents
 */
function doublesPairingPenalty(
  tA: [string, string],
  tB: [string, string],
  partnerCount: Map<string, number>,
  opponentCount: Map<string, number>,
  isMix = false,
  participantsMap?: Map<string, Participant>
): number {
  let penalty =
    getPairCount(partnerCount, tA[0], tA[1]) * 10 +
    getPairCount(partnerCount, tB[0], tB[1]) * 10 +
    getPairCount(opponentCount, tA[0], tB[0]) * 2 +
    getPairCount(opponentCount, tA[0], tB[1]) * 2 +
    getPairCount(opponentCount, tA[1], tB[0]) * 2 +
    getPairCount(opponentCount, tA[1], tB[1]) * 2;

  if (isMix && participantsMap) {
    const gA0 = participantsMap.get(tA[0])?.gender;
    const gA1 = participantsMap.get(tA[1])?.gender;
    const gB0 = participantsMap.get(tB[0])?.gender;
    const gB1 = participantsMap.get(tB[1])?.gender;
    if (gA0 && gA1 && gA0 === gA1) penalty += 50;
    if (gB0 && gB1 && gB0 === gB1) penalty += 50;
  }

  return penalty;
}

function formBalancedDoublesMatch(
  pool: string[],
  partnerCount: Map<string, number>,
  opponentCount: Map<string, number>,
  isMix = false,
  participantsMap?: Map<string, Participant>
): [[string, string], [string, string]] {
  const [p0, p1, p2, p3] = pool;
  const pairings: [[string, string], [string, string]][] = [
    [
      [p0, p1],
      [p2, p3],
    ],
    [
      [p0, p2],
      [p1, p3],
    ],
    [
      [p0, p3],
      [p1, p2],
    ],
  ];

  let bestScore = Infinity;
  let bestPair = pairings[0];

  for (const [tA, tB] of pairings) {
    const penalty = doublesPairingPenalty(tA, tB, partnerCount, opponentCount, isMix, participantsMap);
    if (penalty < bestScore) {
      bestScore = penalty;
      bestPair = [tA, tB];
    }
  }

  return bestPair;
}

/**
 * Smart Mexicano doubles pairing within a 4-player ranked pod [r1, r2, r3, r4]:
 * evaluates both partners, consecutive-round repeats, and opponent repeats.
 */
function formSmartMexicanoMatch(
  chunk: string[],
  smart: boolean,
  partnerCount: Map<string, number>,
  opponentCount: Map<string, number>,
  lastPartnerPairs: Set<string>
): [[string, string], [string, string]] {
  const [r1, r2, r3, r4] = chunk;
  const standard: [[string, string], [string, string]] = [
    [r1, r3],
    [r2, r4],
  ];
  if (!smart) return standard;

  const candidates: { pair: [[string, string], [string, string]]; bias: number }[] = [
    { pair: [[r1, r3], [r2, r4]], bias: 0 },
    { pair: [[r1, r4], [r2, r3]], bias: 1 },
    { pair: [[r1, r2], [r3, r4]], bias: 12 },
  ];

  let bestScore = Infinity;
  let bestPair = standard;

  for (const { pair, bias } of candidates) {
    const [tA, tB] = pair;
    const pRepeat =
      getPairCount(partnerCount, tA[0], tA[1]) + getPairCount(partnerCount, tB[0], tB[1]);
    const lastRepeat =
      (lastPartnerPairs.has(pairKey(tA[0], tA[1])) ? 1 : 0) +
      (lastPartnerPairs.has(pairKey(tB[0], tB[1])) ? 1 : 0);
    const oppRepeat =
      getPairCount(opponentCount, tA[0], tB[0]) +
      getPairCount(opponentCount, tA[0], tB[1]) +
      getPairCount(opponentCount, tA[1], tB[0]) +
      getPairCount(opponentCount, tA[1], tB[1]);

    const score = pRepeat * 20 + lastRepeat * 15 + oppRepeat * 2 + bias;
    if (score < bestScore) {
      bestScore = score;
      bestPair = pair;
    }
  }

  return bestPair;
}

/**
 * Pair 2 males [m1, m2] and 2 females [f1, f2] into M+F vs M+F mixed doubles.
 */
function formMixedPodMatch(
  males: [string, string],
  females: [string, string],
  smart: boolean,
  partnerCount: Map<string, number>,
  opponentCount: Map<string, number>,
  lastPartnerPairs: Set<string>
): [[string, string], [string, string]] {
  const [m1, m2] = males;
  const [f1, f2] = females;
  const cross: [[string, string], [string, string]] = [
    [m1, f2],
    [m2, f1],
  ];
  if (!smart) return cross;

  const candidates: { pair: [[string, string], [string, string]]; bias: number }[] = [
    { pair: [[m1, f2], [m2, f1]], bias: 0 },
    { pair: [[m1, f1], [m2, f2]], bias: 1 },
  ];

  let bestScore = Infinity;
  let bestPair = cross;
  for (const { pair, bias } of candidates) {
    const [tA, tB] = pair;
    const pRepeat =
      getPairCount(partnerCount, tA[0], tA[1]) + getPairCount(partnerCount, tB[0], tB[1]);
    const lastRepeat =
      (lastPartnerPairs.has(pairKey(tA[0], tA[1])) ? 1 : 0) +
      (lastPartnerPairs.has(pairKey(tB[0], tB[1])) ? 1 : 0);
    const oppRepeat =
      getPairCount(opponentCount, tA[0], tB[0]) +
      getPairCount(opponentCount, tA[0], tB[1]) +
      getPairCount(opponentCount, tA[1], tB[0]) +
      getPairCount(opponentCount, tA[1], tB[1]);

    const score = pRepeat * 20 + lastRepeat * 15 + oppRepeat * 2 + bias;
    if (score < bestScore) {
      bestScore = score;
      bestPair = pair;
    }
  }
  return bestPair;
}

/**
 * Pair players within a single list into 2-player pairs minimizing partner repetition.
 */
function pairWithinGroupMinimizingRepeat(
  ids: string[],
  partnerCount: Map<string, number>,
  lastPartnerPairs: Set<string>
): [string, string][] {
  const avail = [...ids];
  const pairs: [string, string][] = [];
  while (avail.length >= 2) {
    const first = avail.shift()!;
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < avail.length; i++) {
      const cand = avail[i];
      const score =
        getPairCount(partnerCount, first, cand) * 20 +
        (lastPartnerPairs.has(pairKey(first, cand)) ? 15 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const partner = avail.splice(bestIdx, 1)[0];
    pairs.push([first, partner]);
  }
  return pairs;
}

/**
 * Match sidesA against sidesB with greedy + 2-opt swap minimization on opponent repetition.
 */
function matchSidesMinimizingOpponents(
  sidesA: string[][],
  sidesB: string[][],
  opponentCount: Map<string, number>
): { sideA: string[]; sideB: string[] }[] {
  const count = Math.min(sidesA.length, sidesB.length);
  const availB = sidesB.slice(0, count);
  const oppCost = (a: string[], b: string[]) => {
    let cost = 0;
    for (const pa of a) {
      for (const pb of b) cost += getPairCount(opponentCount, pa, pb);
    }
    return cost;
  };

  const paired: { sideA: string[]; sideB: string[] }[] = [];
  for (let i = 0; i < count; i++) {
    const sA = sidesA[i];
    let bestIdx = 0;
    let minCost = Infinity;
    for (let j = 0; j < availB.length; j++) {
      const c = oppCost(sA, availB[j]);
      if (c < minCost) {
        minCost = c;
        bestIdx = j;
      }
    }
    const sB = availB.splice(bestIdx, 1)[0];
    paired.push({ sideA: sA, sideB: sB });
  }

  // 2-opt swap pass across courts to resolve any final-court repeat collision
  for (let pass = 0; pass < 3; pass++) {
    let improved = false;
    for (let i = 0; i < paired.length; i++) {
      for (let j = i + 1; j < paired.length; j++) {
        const before =
          oppCost(paired[i].sideA, paired[i].sideB) +
          oppCost(paired[j].sideA, paired[j].sideB);
        const after =
          oppCost(paired[i].sideA, paired[j].sideB) +
          oppCost(paired[j].sideA, paired[i].sideB);
        if (after < before) {
          const tmp = paired[i].sideB;
          paired[i].sideB = paired[j].sideB;
          paired[j].sideB = tmp;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }

  return paired;
}

/**
 * Generate N rounds for a tournament (initial or additional).
 */
export function generateRounds(
  tournament: Tournament,
  count: number,
  existingRounds: Round[] = []
): Round[] {
  const format = tournament.format;
  const activeParticipants = tournament.participants.filter(
    (p) => p.attendance !== 'left' && p.attendance !== 'inactive'
  );
  const pMap = new Map(activeParticipants.map((p) => [p.id, p]));

  if (format === 'knockout') {
    if (existingRounds.length === 0) {
      return generateKnockoutBracket(tournament);
    }
    return [];
  }

  if (format === 'group_stage') {
    if (existingRounds.length === 0) {
      return generateGroupStageRounds(tournament);
    }
    return [];
  }

  if (format === 'custom' || format === 'club_custom') {
    // Manual builder starts with empty or single template round
    const nextNum = existingRounds.length + 1;
    return Array.from({ length: count }, (_, idx) => ({
      id: uid('rnd'),
      number: nextNum + idx,
      matches: [
        {
          id: uid('m'),
          courtIndex: 0,
          courtName: tournament.courts[0] || 'Court 1',
          sideA: activeParticipants.slice(0, isTeamBasedFormat(tournament) ? 1 : 2).map((p) => p.id),
          sideB: activeParticipants
            .slice(
              isTeamBasedFormat(tournament) ? 1 : 2,
              isTeamBasedFormat(tournament) ? 2 : 4
            )
            .map((p) => p.id),
          scoreA: 0,
          scoreB: 0,
          finished: false,
        },
      ],
      restingIds: [],
    }));
  }

  const startRoundNum = existingRounds.length + 1;
  const allRounds = [...existingRounds];
  const newRounds: Round[] = [];

  const teamBased = isTeamBasedFormat(tournament);
  const singleBased = isSingleFormat(format);
  const perMatchSideSize = teamBased || singleBased ? 1 : 2;
  const playersPerMatch = perMatchSideSize * 2;
  const maxCourts = Math.max(1, tournament.courts.length);

  // Initial order
  let baseIds = activeParticipants.map((p) => p.id);
  if (existingRounds.length === 0 && tournament.settings.initialPlayerOrder === 'randomize') {
    baseIds = shuffleArray(baseIds);
  }

  const isMexicano =
    format === 'mexicano' ||
    format === 'team_mexicano' ||
    format === 'mixicano' ||
    format === 'single_mexicano' ||
    format === 'club_mexicano';

  const isKoth = format === 'koth' || format === 'team_koth';
  const isClub = getFormatDef(format).isClub;
  const isMix = getFormatDef(format).isMix;

  for (let rIdx = 0; rIdx < count; rIdx++) {
    const roundNumber = startRoundNum + rIdx;
    const {
      partnerCount,
      opponentCount,
      gamesPlayed,
      lastPartnerPairs,
      lastRestRound,
      restPairCount,
    } = buildHistoryMatrices(allRounds);

    // Determine how many courts can actually be filled
    const possibleMatches = Math.min(
      maxCourts,
      Math.floor(baseIds.length / playersPerMatch)
    );
    const playingCount = possibleMatches * playersPerMatch;

    // Effective games played:
    // - 'active' (including late arrivals set to Catch-Up): actual games played (0 initially -> prioritized until equal).
    // - 'late' (Normal Rotation / Fewer Matches): actual + baseline games played before joinedAtRound.
    const effectiveGamesPlayed = (id: string): number => {
      const actual = gamesPlayed.get(id) || 0;
      const p = pMap.get(id);
      if (p?.attendance === 'late' && (p.joinedAtRound ?? 1) > 1) {
        const preJoinRounds = allRounds.filter((r) => r.number < p.joinedAtRound!);
        if (preJoinRounds.length === 0) return actual;
        const preParticipants = new Set<string>();
        let slotSum = 0;
        for (const r of preJoinRounds) {
          for (const m of r.matches) {
            for (const pid of [...m.sideA, ...m.sideB]) {
              preParticipants.add(pid);
              slotSum += 1;
            }
          }
          for (const rid of r.restingIds) {
            preParticipants.add(rid);
          }
        }
        const baseline =
          preParticipants.size > 0
            ? Math.max(1, Math.round(slotSum / preParticipants.size))
            : p.joinedAtRound! - 1;
        return actual + baseline;
      }
      return actual;
    };

    // Order participants & compute rank lookup for dynamic ranking formats
    let orderedIds = [...baseIds];
    const rankIndex = new Map<string, number>();
    const totalPtsMap = new Map<string, number>();

    if ((isMexicano || isKoth) && allRounds.length > 0) {
      const tempTournament = { ...tournament, rounds: allRounds };
      const lb = computeLeaderboard(tempTournament);
      lb.forEach((e, idx) => {
        rankIndex.set(e.participantId, idx);
        totalPtsMap.set(e.participantId, e.totalPoints);
      });

      if (isMexicano) {
        const selectionOrder = [...baseIds].sort((a, b) => {
          const ga = effectiveGamesPlayed(a);
          const gb = effectiveGamesPlayed(b);
          if (ga !== gb) return ga - gb;
          return (rankIndex.get(a) ?? 9999) - (rankIndex.get(b) ?? 9999);
        });
        const playingPool = selectionOrder
          .slice(0, playingCount)
          .sort((a, b) => (rankIndex.get(a) ?? 9999) - (rankIndex.get(b) ?? 9999));
        orderedIds = [...playingPool, ...selectionOrder.slice(playingCount)];
      } else {
        const lbIds = lb.map((e) => e.participantId).filter((id) => pMap.has(id));
        const missing = orderedIds.filter((id) => !lbIds.includes(id));
        orderedIds = [...lbIds, ...missing];
      }
    } else {
      // Prioritize fewest effective games played, then most recently rested, with random tie-breaker
      orderedIds = shuffleArray(orderedIds).sort((a, b) => {
        const ga = effectiveGamesPlayed(a);
        const gb = effectiveGamesPlayed(b);
        if (ga !== gb) return ga - gb;
        return (lastRestRound.get(b) || 0) - (lastRestRound.get(a) || 0);
      });
    }

    const matches: Match[] = [];
    const usedInRound = new Set<string>();

    if (isClub) {
      const smart = tournament.settings.mexicanoPairing === 'smart';
      const sortFairClub = (ids: string[]) =>
        [...ids].sort((a, b) => {
          const ga = effectiveGamesPlayed(a);
          const gb = effectiveGamesPlayed(b);
          if (ga !== gb) return ga - gb;
          if (isMexicano && allRounds.length > 0) {
            return (rankIndex.get(a) ?? 9999) - (rankIndex.get(b) ?? 9999);
          }
          return 0;
        });

      const clubAAll = sortFairClub(orderedIds.filter((id) => pMap.get(id)?.club === 'A'));
      const clubBAll = sortFairClub(orderedIds.filter((id) => pMap.get(id)?.club === 'B'));
      const sideCount = teamBased || singleBased ? 1 : 2;
      let clubMatches = Math.min(
        possibleMatches,
        Math.floor(clubAAll.length / sideCount),
        Math.floor(clubBAll.length / sideCount)
      );
      if (!isMexicano && (tournament.settings.americanoCourtUsage || 'fill_all') === 'allow_fewer') {
        const clubPlan = estimateAmericanoFullPlan(
          tournament.format,
          activeParticipants.length,
          tournament.courts.length,
          'allow_fewer',
          { clubACount: clubAAll.length, clubBCount: clubBAll.length }
        );
        const existingClubMatches = allRounds.reduce((s, r) => s + r.matches.length, 0);
        if (existingClubMatches < clubPlan.exactUniqueMatches) {
          clubMatches = Math.min(clubMatches, clubPlan.exactUniqueMatches - existingClubMatches);
        }
      }

      let selA = clubAAll.slice(0, clubMatches * sideCount);
      let selB = clubBAll.slice(0, clubMatches * sideCount);

      if (isMexicano && allRounds.length > 0) {
        selA = [...selA].sort((a, b) => (rankIndex.get(a) ?? 9999) - (rankIndex.get(b) ?? 9999));
        selB = [...selB].sort((a, b) => (rankIndex.get(a) ?? 9999) - (rankIndex.get(b) ?? 9999));

        if (sideCount === 1) {
          for (let c = 0; c < clubMatches; c++) {
            const sideA = [selA[c]];
            const sideB = [selB[c]];
            usedInRound.add(selA[c]);
            usedInRound.add(selB[c]);
            matches.push({
              id: uid('m'),
              courtIndex: c,
              courtName: tournament.courts[c] || `Court ${c + 1}`,
              sideA,
              sideB,
              scoreA: 0,
              scoreB: 0,
              finished: false,
            });
          }
        } else {
          // Ranked Club Mexicano: group adjacent 2-pair tiers on higher courts; in Smart mode alternate partners within top 4 if recently paired
          const buildClubMexSides = (list: string[]): string[][] => {
            const pairs: string[][] = [];
            let i = 0;
            while (i + 3 < list.length && smart) {
              const pDirect =
                getPairCount(partnerCount, list[i], list[i + 1]) +
                getPairCount(partnerCount, list[i + 2], list[i + 3]) +
                (lastPartnerPairs.has(pairKey(list[i], list[i + 1])) ? 1 : 0);
              const pCross =
                getPairCount(partnerCount, list[i], list[i + 2]) +
                getPairCount(partnerCount, list[i + 1], list[i + 3]) +
                (lastPartnerPairs.has(pairKey(list[i], list[i + 2])) ? 1 : 0);
              if (pDirect > pCross) {
                pairs.push([list[i], list[i + 2]], [list[i + 1], list[i + 3]]);
              } else {
                pairs.push([list[i], list[i + 1]], [list[i + 2], list[i + 3]]);
              }
              i += 4;
            }
            while (i + 1 < list.length) {
              pairs.push([list[i], list[i + 1]]);
              i += 2;
            }
            return pairs;
          };

          const sidesA = buildClubMexSides(selA);
          const sidesB = buildClubMexSides(selB);
          for (let c = 0; c < clubMatches; c++) {
            const sideA = sidesA[c];
            const sideB = sidesB[c];
            sideA.forEach((id) => usedInRound.add(id));
            sideB.forEach((id) => usedInRound.add(id));
            matches.push({
              id: uid('m'),
              courtIndex: c,
              courtName: tournament.courts[c] || `Court ${c + 1}`,
              sideA,
              sideB,
              scoreA: 0,
              scoreB: 0,
              finished: false,
            });
          }
        }
      } else {
        // Club Americano / Club Team Americano: minimize partner repeats inside each club and opponent repeats across clubs
        const sidesA =
          sideCount === 1
            ? selA.map((id) => [id])
            : pairWithinGroupMinimizingRepeat(selA, partnerCount, lastPartnerPairs);
        const sidesB =
          sideCount === 1
            ? selB.map((id) => [id])
            : pairWithinGroupMinimizingRepeat(selB, partnerCount, lastPartnerPairs);

        const paired = matchSidesMinimizingOpponents(sidesA, sidesB, opponentCount);
        paired.forEach((p, c) => {
          p.sideA.forEach((id) => usedInRound.add(id));
          p.sideB.forEach((id) => usedInRound.add(id));
          matches.push({
            id: uid('m'),
            courtIndex: c,
            courtName: tournament.courts[c] || `Court ${c + 1}`,
            sideA: p.sideA,
            sideB: p.sideB,
            scoreA: 0,
            scoreB: 0,
            finished: false,
          });
        });
      }
    } else if (isKoth && allRounds.length > 0) {
      // KOTH court promotion/relegation from previous round
      const prevRound = allRounds[allRounds.length - 1];
      const courtSlots: string[][] = Array.from({ length: possibleMatches }, () => []);
      const prevWinners: string[][] = [];
      const prevLosers: string[][] = [];

      for (const m of prevRound.matches) {
        let aWon: boolean;
        if (m.scoreA !== m.scoreB) {
          aWon = m.scoreA > m.scoreB;
        } else {
          // Tie-breaker: higher combined leaderboard points, then deterministic alternating fallback
          const ptsA = m.sideA.reduce((s, id) => s + (totalPtsMap.get(id) || 0), 0);
          const ptsB = m.sideB.reduce((s, id) => s + (totalPtsMap.get(id) || 0), 0);
          aWon = ptsA !== ptsB ? ptsA > ptsB : (roundNumber + m.courtIndex) % 2 === 0;
        }
        prevWinners.push(aWon ? m.sideA : m.sideB);
        prevLosers.push(aWon ? m.sideB : m.sideA);
      }

      // Court 0 winners stay Court 0; winners on court c move to c-1; losers on c move to c+1
      for (let c = 0; c < possibleMatches; c++) {
        const pool: string[] = [];
        if (c === 0 && prevWinners[0]) pool.push(...prevWinners[0]);
        if (c + 1 < prevWinners.length && prevWinners[c + 1]) {
          pool.push(...prevWinners[c + 1]);
        }
        if (c > 0 && prevLosers[c - 1]) {
          pool.push(...prevLosers[c - 1]);
        }
        if (c === possibleMatches - 1 && prevLosers[c]) {
          pool.push(...prevLosers[c]);
        }
        courtSlots[c] = pool;
      }

      const assignedPool = Array.from(
        new Set(courtSlots.flat().filter((id) => pMap.has(id)))
      ).slice(0, possibleMatches * playersPerMatch);
      const assignedSet = new Set(assignedPool);
      const remaining = orderedIds
        .filter((id) => !assignedSet.has(id))
        .sort((a, b) => effectiveGamesPlayed(a) - effectiveGamesPlayed(b));

      // Rotate resting players in from elimination court(s) first, then highest effective games played
      const elimCount = Math.max(0, tournament.settings.kothEliminationCourtCount || 0);
      const elimStartIdx = Math.max(0, assignedPool.length - elimCount * playersPerMatch);
      const alreadySwappedIn = new Set<string>();

      while (remaining.length > 0 && assignedPool.length > 0) {
        const candidateIn = remaining[0];
        if (alreadySwappedIn.has(candidateIn)) break;
        const candidateEff = effectiveGamesPlayed(candidateIn);
        let replaceIdx = -1;
        let maxEff = candidateEff;

        // Pass 1: if elimination courts are configured, allow equal-or-more played players on bottom courts to rotate out first
        if (elimCount > 0) {
          let bestElimEff = candidateEff - 1;
          for (let idx = assignedPool.length - 1; idx >= elimStartIdx; idx--) {
            const eff = effectiveGamesPlayed(assignedPool[idx]);
            if (eff >= candidateEff && eff > bestElimEff) {
              bestElimEff = eff;
              replaceIdx = idx;
            }
          }
        }

        // Pass 2: general fairness swap (strictly more effective games played)
        if (replaceIdx === -1) {
          for (let idx = assignedPool.length - 1; idx >= 0; idx--) {
            const eff = effectiveGamesPlayed(assignedPool[idx]);
            if (eff > maxEff) {
              maxEff = eff;
              replaceIdx = idx;
            }
          }
        }

        if (replaceIdx === -1) break;
        const bumped = assignedPool[replaceIdx];
        assignedPool[replaceIdx] = candidateIn;
        alreadySwappedIn.add(candidateIn);
        remaining.shift();
        remaining.push(bumped);
      }

      const fullList = [...assignedPool, ...remaining];

      for (let c = 0; c < possibleMatches; c++) {
        const chunk = fullList.slice(c * playersPerMatch, (c + 1) * playersPerMatch);
        if (chunk.length < playersPerMatch) break;
        chunk.forEach((id) => usedInRound.add(id));
        if (teamBased || singleBased) {
          matches.push({
            id: uid('m'),
            courtIndex: c,
            courtName: tournament.courts[c] || `Court ${c + 1}`,
            sideA: [chunk[0]],
            sideB: [chunk[1]],
            scoreA: 0,
            scoreB: 0,
            finished: false,
          });
        } else {
          const [sideA, sideB] = formBalancedDoublesMatch(
            chunk,
            partnerCount,
            opponentCount
          );
          matches.push({
            id: uid('m'),
            courtIndex: c,
            courtName: tournament.courts[c] || `Court ${c + 1}`,
            sideA,
            sideB,
            scoreA: 0,
            scoreB: 0,
            finished: false,
          });
        }
      }
    } else if (isMexicano) {
      const smart = tournament.settings.mexicanoPairing === 'smart';

      if (isMix && !teamBased && !singleBased) {
        // Mixicano: select balanced Males (2 per court) + Females (2 per court) with 2-step fairness -> sort by rank -> strict M+F vs M+F
        const fairAndRankSort = (ids: string[]) =>
          [...ids].sort((a, b) => {
            const ga = effectiveGamesPlayed(a);
            const gb = effectiveGamesPlayed(b);
            if (ga !== gb) return ga - gb;
            return (rankIndex.get(a) ?? 9999) - (rankIndex.get(b) ?? 9999);
          });
        const rankOnlySort = (a: string, b: string) =>
          (rankIndex.get(a) ?? 9999) - (rankIndex.get(b) ?? 9999);

        const males = fairAndRankSort(baseIds.filter((id) => pMap.get(id)?.gender === 'M'));
        const females = fairAndRankSort(baseIds.filter((id) => pMap.get(id)?.gender === 'F'));
        const mixedCourts = Math.min(
          possibleMatches,
          Math.floor(males.length / 2),
          Math.floor(females.length / 2)
        );

        const selMales = males.slice(0, mixedCourts * 2).sort(rankOnlySort);
        const selFemales = females.slice(0, mixedCourts * 2).sort(rankOnlySort);

        for (let c = 0; c < mixedCourts; c++) {
          const mPair: [string, string] = [selMales[c * 2], selMales[c * 2 + 1]];
          const fPair: [string, string] = [selFemales[c * 2], selFemales[c * 2 + 1]];
          const [sideA, sideB] = formMixedPodMatch(
            mPair,
            fPair,
            smart || allRounds.length === 0,
            partnerCount,
            opponentCount,
            lastPartnerPairs
          );
          [...sideA, ...sideB].forEach((id) => usedInRound.add(id));
          matches.push({
            id: uid('m'),
            courtIndex: c,
            courtName: tournament.courts[c] || `Court ${c + 1}`,
            sideA,
            sideB,
            scoreA: 0,
            scoreB: 0,
            finished: false,
          });
        }

        // Fill any remaining courts from leftover participants if genders are skewed
        if (mixedCourts < possibleMatches) {
          const leftovers = fairAndRankSort(baseIds.filter((id) => !usedInRound.has(id)));
          const extraNeed = (possibleMatches - mixedCourts) * 4;
          const extraPool = leftovers.slice(0, extraNeed).sort(rankOnlySort);
          for (let e = 0; e < possibleMatches - mixedCourts; e++) {
            const chunk = extraPool.slice(e * 4, (e + 1) * 4);
            if (chunk.length < 4) break;
            chunk.forEach((id) => usedInRound.add(id));
            const [sideA, sideB] = formBalancedDoublesMatch(
              chunk,
              partnerCount,
              opponentCount,
              true,
              pMap
            );
            matches.push({
              id: uid('m'),
              courtIndex: mixedCourts + e,
              courtName: tournament.courts[mixedCourts + e] || `Court ${mixedCourts + e + 1}`,
              sideA,
              sideB,
              scoreA: 0,
              scoreB: 0,
              finished: false,
            });
          }
        }
      } else {
        // Non-mix Mexicano: rank-based pods of 4 (or 2 for single/team)
        for (let c = 0; c < possibleMatches; c++) {
          const chunk = orderedIds.slice(c * playersPerMatch, (c + 1) * playersPerMatch);
          if (chunk.length < playersPerMatch) break;
          chunk.forEach((id) => usedInRound.add(id));

          if (teamBased || singleBased) {
            matches.push({
              id: uid('m'),
              courtIndex: c,
              courtName: tournament.courts[c] || `Court ${c + 1}`,
              sideA: [chunk[0]],
              sideB: [chunk[1]],
              scoreA: 0,
              scoreB: 0,
              finished: false,
            });
          } else {
            const [sideA, sideB] = formSmartMexicanoMatch(
              chunk,
              smart,
              partnerCount,
              opponentCount,
              lastPartnerPairs
            );
            matches.push({
              id: uid('m'),
              courtIndex: c,
              courtName: tournament.courts[c] || `Court ${c + 1}`,
              sideA,
              sideB,
              scoreA: 0,
              scoreB: 0,
              finished: false,
            });
          }
        }
      }
    } else {
      // Americano / Team Americano / Mix Americano / Single Americano / Play with Guest
      const courtUsage: AmericanoCourtUsage =
        tournament.settings.americanoCourtUsage || 'fill_all';
      const americanoPlan = estimateAmericanoFullPlan(
        tournament.format,
        activeParticipants.length,
        tournament.courts.length,
        courtUsage,
        {
          maleCount: activeParticipants.filter((p) => p.gender === 'M').length,
          femaleCount: activeParticipants.filter((p) => p.gender === 'F').length,
        }
      );

      if (teamBased || singleBased) {
        // Degree-aware unplayed Round Robin matching respecting Court Usage
        const unplayedDeg = new Map<string, number>();
        for (const id of orderedIds) unplayedDeg.set(id, 0);
        for (let i = 0; i < orderedIds.length; i++) {
          for (let j = i + 1; j < orderedIds.length; j++) {
            if (getPairCount(opponentCount, orderedIds[i], orderedIds[j]) === 0) {
              unplayedDeg.set(orderedIds[i], (unplayedDeg.get(orderedIds[i]) || 0) + 1);
              unplayedDeg.set(orderedIds[j], (unplayedDeg.get(orderedIds[j]) || 0) + 1);
            }
          }
        }

        const totalUnplayedPairs =
          Array.from(unplayedDeg.values()).reduce((s, v) => s + v, 0) / 2;

        // Collect candidate unplayed edges sorted by fairness (lowest games, highest unplayed degree)
        const unplayedEdges: { a: string; b: string; score: number }[] = [];
        for (let i = 0; i < orderedIds.length; i++) {
          for (let j = i + 1; j < orderedIds.length; j++) {
            const a = orderedIds[i];
            const b = orderedIds[j];
            if (getPairCount(opponentCount, a, b) === 0) {
              const gScore = (effectiveGamesPlayed(a) + effectiveGamesPlayed(b)) * 100;
              const degBonus = (unplayedDeg.get(a) || 0) + (unplayedDeg.get(b) || 0);
              unplayedEdges.push({ a, b, score: gScore - degBonus });
            }
          }
        }
        unplayedEdges.sort((x, y) => x.score - y.score);

        // Find maximum disjoint matching among unplayed edges up to possibleMatches
        let bestMatching: [string, string][] = [];
        const findMatching = (
          idx: number,
          used: Set<string>,
          chosen: [string, string][]
        ) => {
          if (chosen.length > bestMatching.length) {
            bestMatching = [...chosen];
          }
          if (bestMatching.length >= possibleMatches) return;
          if (chosen.length + (unplayedEdges.length - idx) <= bestMatching.length) return;
          for (let k = idx; k < unplayedEdges.length; k++) {
            const e = unplayedEdges[k];
            if (used.has(e.a) || used.has(e.b)) continue;
            used.add(e.a);
            used.add(e.b);
            chosen.push([e.a, e.b]);
            findMatching(k + 1, used, chosen);
            chosen.pop();
            used.delete(e.a);
            used.delete(e.b);
            if (bestMatching.length >= possibleMatches) return;
          }
        };

        if (unplayedEdges.length > 0) {
          findMatching(0, new Set<string>(), []);
        }

        const sidePairs: { sideA: string[]; sideB: string[] }[] = bestMatching.map(([a, b]) => ({
          sideA: [a],
          sideB: [b],
        }));

        // In 'fill_all' mode (or after full Round Robin is complete), fill remaining courts
        const shouldFillRemainingCourts =
          courtUsage === 'fill_all' || totalUnplayedPairs === 0;

        if (shouldFillRemainingCourts && sidePairs.length < possibleMatches) {
          const picked = new Set<string>();
          sidePairs.forEach((sp) => {
            picked.add(sp.sideA[0]);
            picked.add(sp.sideB[0]);
          });
          const remainingAvail = orderedIds.filter((id) => !picked.has(id));
          while (sidePairs.length < possibleMatches && remainingAvail.length >= 2) {
            const first = remainingAvail.shift()!;
            let bestIdx = 0;
            let minOpp = Infinity;
            for (let j = 0; j < remainingAvail.length; j++) {
              const cnt = getPairCount(opponentCount, first, remainingAvail[j]);
              if (cnt < minOpp) {
                minOpp = cnt;
                bestIdx = j;
              }
            }
            const second = remainingAvail.splice(bestIdx, 1)[0];
            sidePairs.push({ sideA: [first], sideB: [second] });
          }
        }

        sidePairs.forEach((sp, c) => {
          usedInRound.add(sp.sideA[0]);
          usedInRound.add(sp.sideB[0]);
          matches.push({
            id: uid('m'),
            courtIndex: c,
            courtName: tournament.courts[c] || `Court ${c + 1}`,
            sideA: sp.sideA,
            sideB: sp.sideB,
            scoreA: 0,
            scoreB: 0,
            finished: false,
          });
        });
      } else {
        const existingMatchesCount = allRounds.reduce((s, r) => s + r.matches.length, 0);
        const targetMatchesThisRound =
          courtUsage === 'allow_fewer' && existingMatchesCount < americanoPlan.exactUniqueMatches
            ? Math.min(possibleMatches, americanoPlan.exactUniqueMatches - existingMatchesCount)
            : possibleMatches;

        const build2v2PodsForPool = (poolInput: string[]) => {
          const avail = [...poolInput];
          const pods: string[][] = [];

          for (let c = 0; c < targetMatchesThisRound; c++) {
            if (avail.length < 4) break;
            const anchor = avail.shift()!;
            const pod = [anchor];

            while (pod.length < 4 && avail.length > 0) {
              const needM = isMix
                ? Math.max(0, 2 - pod.filter((id) => pMap.get(id)?.gender === 'M').length)
                : 0;
              const needF = isMix
                ? Math.max(0, 2 - pod.filter((id) => pMap.get(id)?.gender === 'F').length)
                : 0;

              let bestIdx = 0;
              let bestCost = Infinity;

              for (let i = 0; i < avail.length; i++) {
                const cand = avail[i];
                let cost = 0;
                for (const member of pod) {
                  cost +=
                    getPairCount(partnerCount, member, cand) * 4 +
                    getPairCount(opponentCount, member, cand) +
                    (lastPartnerPairs.has(pairKey(member, cand)) ? 3 : 0);
                }
                if (isMix) {
                  const g = pMap.get(cand)?.gender;
                  if (g === 'M' && needM === 0) cost += 60;
                  if (g === 'F' && needF === 0) cost += 60;
                }
                if (cost < bestCost) {
                  bestCost = cost;
                  bestIdx = i;
                }
              }

              const chosen = avail.splice(bestIdx, 1)[0];
              pod.push(chosen);
            }

            pods.push(pod);
          }

          const podBestPenalty = (p: string[]) => {
            const [tA, tB] = formBalancedDoublesMatch(p, partnerCount, opponentCount, isMix, pMap);
            return doublesPairingPenalty(tA, tB, partnerCount, opponentCount, isMix, pMap);
          };

          for (let pass = 0; pass < 3; pass++) {
            let improved = false;
            for (let i = 0; i < pods.length; i++) {
              for (let j = i + 1; j < pods.length; j++) {
                const baseScore = podBestPenalty(pods[i]) + podBestPenalty(pods[j]);
                let swapped = false;
                for (let ai = 0; ai < 4 && !swapped; ai++) {
                  for (let bj = 0; bj < 4 && !swapped; bj++) {
                    const candI = [...pods[i]];
                    const candJ = [...pods[j]];
                    const tmp = candI[ai];
                    candI[ai] = candJ[bj];
                    candJ[bj] = tmp;
                    const nextScore = podBestPenalty(candI) + podBestPenalty(candJ);
                    if (nextScore < baseScore) {
                      pods[i] = candI;
                      pods[j] = candJ;
                      improved = true;
                      swapped = true;
                    }
                  }
                }
              }
            }
            if (!improved) break;
          }

          return pods;
        };

        const evaluate2v2PoolCost = (candPool: string[]): number => {
          const candPods = build2v2PodsForPool(candPool);
          let totalCost = 0;
          for (const pod of candPods) {
            const [tA, tB] = formBalancedDoublesMatch(
              pod,
              partnerCount,
              opponentCount,
              isMix,
              pMap
            );
            totalCost +=
              getPairCount(partnerCount, tA[0], tA[1]) * 50 +
              getPairCount(partnerCount, tB[0], tB[1]) * 50 +
              (lastPartnerPairs.has(pairKey(tA[0], tA[1])) ? 25 : 0) +
              (lastPartnerPairs.has(pairKey(tB[0], tB[1])) ? 25 : 0) +
              doublesPairingPenalty(tA, tB, partnerCount, opponentCount, isMix, pMap);
          }
          return totalCost;
        };

        let playingPool: string[];
        if (isMix && !teamBased && !singleBased) {
          const maxPerGender = targetMatchesThisRound * 2;
          const males = selectOptimalPlayingPool(
            baseIds.filter((id) => pMap.get(id)?.gender === 'M'),
            maxPerGender,
            roundNumber,
            effectiveGamesPlayed,
            lastRestRound,
            restPairCount
          );
          const females = selectOptimalPlayingPool(
            baseIds.filter((id) => pMap.get(id)?.gender === 'F'),
            maxPerGender,
            roundNumber,
            effectiveGamesPlayed,
            lastRestRound,
            restPairCount
          );
          playingPool = [...males, ...females].slice(0, targetMatchesThisRound * 4);
        } else {
          playingPool = selectOptimalPlayingPool(
            baseIds,
            targetMatchesThisRound * 4,
            roundNumber,
            effectiveGamesPlayed,
            lastRestRound,
            restPairCount,
            evaluate2v2PoolCost
          );
        }

        const pods = build2v2PodsForPool(playingPool);

        pods.forEach((pod, c) => {
          const [sideA, sideB] = formBalancedDoublesMatch(
            pod,
            partnerCount,
            opponentCount,
            isMix,
            pMap
          );
          pod.forEach((id) => usedInRound.add(id));
          matches.push({
            id: uid('m'),
            courtIndex: c,
            courtName: tournament.courts[c] || `Court ${c + 1}`,
            sideA,
            sideB,
            scoreA: 0,
            scoreB: 0,
            finished: false,
          });
        });
      }
    }

    const restingIds = activeParticipants
      .map((p) => p.id)
      .filter((id) => !usedInRound.has(id));

    const roundObj: Round = {
      id: uid('rnd'),
      number: roundNumber,
      matches,
      restingIds,
    };

    allRounds.push(roundObj);
    newRounds.push(roundObj);
  }

  return newRounds;
}

/**
 * Default recommended round count based on format & participant count
 */
export function getRecommendedRoundCount(
  format: TournamentFormatId,
  participantCount: number,
  courtCount: number,
  courtUsage: AmericanoCourtUsage = 'fill_all'
): number {
  const def = getFormatDef(format);
  // Mexicano and KOTH are dynamic ranking-based formats: only Round #1 can be known upfront!
  if (isDynamicRankingFormat(format)) return 1;
  if (format === 'knockout' || format === 'group_stage') return 1;
  if (format === 'custom' || format === 'club_custom') return 3;
  if (isAmericanoFamilyFormat(format)) {
    const minNeeded = def.isTeam || def.isSingle ? 2 : 4;
    if (participantCount >= minNeeded) {
      return estimateAmericanoFullPlan(format, participantCount, courtCount, courtUsage).totalRounds;
    }
    return 3;
  }
  if (def.isTeam || def.isSingle) {
    return Math.max(3, Math.min(11, participantCount % 2 === 0 ? participantCount - 1 : participantCount));
  }
  if (participantCount === 5) return 5;
  const ideal = participantCount >= 4 ? participantCount - 1 : 3;
  if (courtCount >= 1 && participantCount >= 4) {
    return Math.max(3, Math.min(15, ideal));
  }
  return 3;
}

/**
 * Shared builder for single-elimination knockout rounds given seeded teams (supports clean byes with 0 TBD vs TBD).
 */
function buildKnockoutRoundsFromTeams(
  teams: Participant[],
  courts: string[],
  startRoundNumber = 1
): Round[] {
  let size = 2;
  while (size < Math.max(2, teams.length)) size *= 2;

  const totalRounds = Math.log2(size);
  const roundLabels = (rIdx: number, total: number): string => {
    const remaining = Math.pow(2, total - rIdx);
    if (remaining === 2) return 'Final';
    if (remaining === 4) return 'Semi-Finals';
    if (remaining === 8) return 'Quarter-Finals';
    return `Round of ${remaining}`;
  };

  const half = size / 2;
  const numByes = Math.max(0, size - teams.length);

  // Spread bye slots evenly from ends inward so both bracket halves stay balanced and ZERO matches are TBD vs TBD
  const byeMatchIndices = new Set<number>();
  let lo = 0;
  let hi = half - 1;
  while (byeMatchIndices.size < numByes && lo <= hi) {
    byeMatchIndices.add(lo);
    if (byeMatchIndices.size < numByes && hi !== lo) {
      byeMatchIndices.add(hi);
    }
    lo++;
    hi--;
  }

  let teamCursor = 0;
  const firstRoundMatches: Match[] = [];

  for (let i = 0; i < half; i++) {
    const isByeSlot = byeMatchIndices.has(i);
    const teamA = teams[teamCursor++];
    const teamB = isByeSlot ? undefined : teams[teamCursor++];
    const isBye = Boolean(teamA && !teamB);

    firstRoundMatches.push({
      id: uid('m'),
      courtIndex: i,
      courtName: courts[i % Math.max(1, courts.length)] || `Court ${i + 1}`,
      sideA: teamA ? [teamA.id] : [],
      sideB: teamB ? [teamB.id] : [],
      scoreA: isBye ? 1 : 0,
      scoreB: 0,
      finished: isBye,
      bracketStage: totalRounds === 1 ? 'final' : 'winners',
      roundLabel: roundLabels(0, totalRounds),
    });
  }

  const rounds: Round[] = [
    {
      id: uid('rnd'),
      number: startRoundNumber,
      label: roundLabels(0, totalRounds),
      matches: firstRoundMatches,
      restingIds: [],
      isKnockoutStage: true,
    },
  ];

  for (let r = 1; r < totalRounds; r++) {
    const matchCount = Math.pow(2, totalRounds - 1 - r);
    const matches: Match[] = Array.from({ length: matchCount }, (_, idx) => ({
      id: uid('m'),
      courtIndex: idx,
      courtName: courts[idx % Math.max(1, courts.length)] || `Court ${idx + 1}`,
      sideA: [],
      sideB: [],
      scoreA: 0,
      scoreB: 0,
      finished: false,
      bracketStage: r === totalRounds - 1 ? 'final' : 'winners',
      roundLabel: roundLabels(r, totalRounds),
    }));

    rounds.push({
      id: uid('rnd'),
      number: startRoundNumber + r,
      label: roundLabels(r, totalRounds),
      matches,
      restingIds: [],
      isKnockoutStage: true,
    });
  }

  return advanceKnockoutWinners(rounds);
}

/**
 * Generate Knockout Bracket Rounds (Round 1 populated; subsequent rounds created or updated as winners advance)
 */
export function generateKnockoutBracket(tournament: Tournament): Round[] {
  let teams = tournament.participants.filter(
    (p) => p.attendance !== 'left' && p.attendance !== 'inactive'
  );
  if (tournament.settings.initialPlayerOrder === 'randomize') {
    teams = shuffleArray(teams);
  }
  return buildKnockoutRoundsFromTeams(teams, tournament.courts, 1);
}

/**
 * Generate Knockout phase from finished Group Stage standings.
 */
export function generateGroupKnockoutPhase(tournament: Tournament): Round[] {
  const groups = tournament.groups || [
    { id: 'grp_a', name: 'Group A', qualifiersCount: 2 },
    { id: 'grp_b', name: 'Group B', qualifiersCount: 2 },
  ];
  const activeMap = new Map(
    tournament.participants
      .filter((p) => p.attendance !== 'left' && p.attendance !== 'inactive')
      .map((p) => [p.id, p])
  );

  // Tally standings strictly from non-knockout group matches
  const stats = new Map<
    string,
    { id: string; groupId: string; wins: number; draws: number; ptsFor: number; ptsAgainst: number }
  >();
  activeMap.forEach((p, id) => {
    stats.set(id, {
      id,
      groupId: p.groupId || groups[0]?.id || 'grp_a',
      wins: 0,
      draws: 0,
      ptsFor: 0,
      ptsAgainst: 0,
    });
  });

  for (const r of tournament.rounds) {
    if (r.isKnockoutStage) continue;
    for (const m of r.matches) {
      if (!m.finished) continue;
      for (const a of m.sideA) {
        const st = stats.get(a);
        if (!st) continue;
        st.ptsFor += m.scoreA;
        st.ptsAgainst += m.scoreB;
        if (m.scoreA > m.scoreB) st.wins += 1;
        else if (m.scoreA === m.scoreB) st.draws += 1;
      }
      for (const b of m.sideB) {
        const st = stats.get(b);
        if (!st) continue;
        st.ptsFor += m.scoreB;
        st.ptsAgainst += m.scoreA;
        if (m.scoreB > m.scoreA) st.wins += 1;
        else if (m.scoreA === m.scoreB) st.draws += 1;
      }
    }
  }

  const compareStats = (
    a: { wins: number; draws: number; ptsFor: number; ptsAgainst: number; id: string },
    b: { wins: number; draws: number; ptsFor: number; ptsAgainst: number; id: string }
  ) => {
    const ptsA = a.wins * 3 + a.draws;
    const ptsB = b.wins * 3 + b.draws;
    if (ptsB !== ptsA) return ptsB - ptsA;
    const diffA = a.ptsFor - a.ptsAgainst;
    const diffB = b.ptsFor - b.ptsAgainst;
    if (diffB !== diffA) return diffB - diffA;
    if (b.ptsFor !== a.ptsFor) return b.ptsFor - a.ptsFor;
    return (activeMap.get(a.id)?.name || '').localeCompare(activeMap.get(b.id)?.name || '');
  };

  const perGroupSorted = groups.map((grp) => {
    const members = Array.from(stats.values())
      .filter((s) => s.groupId === grp.id)
      .sort(compareStats);
    const qCount = Math.max(1, grp.qualifiersCount || tournament.settings.qualifiersPerGroup || 2);
    return {
      grp,
      qualified: members.slice(0, qCount),
      runnersUp: members.slice(qCount),
    };
  });

  // Wildcards from non-qualified teams across all groups
  const wildcardsCount = Math.max(0, tournament.settings.wildcardsCount || 0);
  const wildcards = perGroupSorted
    .flatMap((g) => g.runnersUp)
    .sort(compareStats)
    .slice(0, wildcardsCount);

  // Cross-seed: e.g. 1A vs 2B, 1B vs 2A for 2 groups; generalized across G groups
  const seededIds: string[] = [];
  if (perGroupSorted.length === 2 && perGroupSorted[0].qualified.length >= 2 && perGroupSorted[1].qualified.length >= 2) {
    const gA = perGroupSorted[0].qualified;
    const gB = perGroupSorted[1].qualified;
    const pairs = Math.max(gA.length, gB.length);
    for (let i = 0; i < pairs; i++) {
      const oppIdx = pairs - 1 - i;
      if (i < gA.length) seededIds.push(gA[i].id);
      if (oppIdx >= 0 && oppIdx < gB.length) seededIds.push(gB[oppIdx].id);
    }
  } else {
    const maxQ = Math.max(0, ...perGroupSorted.map((g) => g.qualified.length));
    for (let rank = 0; rank < maxQ; rank++) {
      for (let gIdx = 0; gIdx < perGroupSorted.length; gIdx++) {
        const entry = perGroupSorted[gIdx].qualified[rank];
        if (entry) seededIds.push(entry.id);
      }
    }
  }
  for (const wc of wildcards) {
    if (!seededIds.includes(wc.id)) seededIds.push(wc.id);
  }

  const seededTeams = seededIds
    .map((id) => activeMap.get(id))
    .filter((p): p is Participant => Boolean(p));
  if (seededTeams.length < 2) return [];

  const existingKnockoutStart = tournament.rounds.length + 1;
  return buildKnockoutRoundsFromTeams(seededTeams, tournament.courts, existingKnockoutStart);
}

/**
 * Reshuffle all tournament rounds together (only allowed before any match score is entered).
 * Re-randomizes participants and regenerates all rounds from scratch so rest rotation
 * (e.g. every player resting once in 5-player Americano) and pairing balance stay intact.
 */
export function reshuffleTournamentRounds(tournament: Tournament): Round[] {
  const hasStarted = tournament.rounds.some((r) =>
    r.matches.some((m) => m.finished || m.scoreA > 0 || m.scoreB > 0)
  );
  if (hasStarted) return tournament.rounds;

  const roundSig = (r: Round | undefined): string => {
    if (!r) return '';
    const matchPart = r.matches
      .map((m) => [[...m.sideA].sort().join('+'), [...m.sideB].sort().join('+')].sort().join('vs'))
      .sort()
      .join('|');
    const restPart = [...r.restingIds].sort().join(',');
    return `${matchPart}#${restPart}`;
  };

  const origSig = roundSig(tournament.rounds[0]);
  const totalRounds = Math.max(1, tournament.rounds.length);
  let lastGenerated = tournament.rounds;

  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate: Tournament = {
      ...tournament,
      participants: shuffleArray(tournament.participants),
      settings: {
        ...tournament.settings,
        initialPlayerOrder: 'randomize',
      },
    };
    const nextRounds = generateRounds(candidate, totalRounds, []);
    if (nextRounds.length > 0) {
      lastGenerated = nextRounds;
      if (roundSig(nextRounds[0]) !== origSig) {
        return nextRounds;
      }
    }
  }

  return lastGenerated;
}

/**
 * Fairly & constraint-safely reshuffle an unscored round in-place (preserving Late/Catch-Up fairness, Club & Mix rules).
 */
export function reshuffleRoundSmart(tournament: Tournament, targetRound: Round): Round {
  const prevRounds = tournament.rounds.filter((r) => r.number < targetRound.number);
  const { partnerCount, opponentCount, gamesPlayed, lastPartnerPairs } =
    buildHistoryMatrices(prevRounds);

  const activeParticipants = tournament.participants.filter(
    (p) => p.attendance !== 'inactive' && p.attendance !== 'left'
  );
  const activeIds = activeParticipants.map((p) => p.id);
  const pMap = new Map(activeParticipants.map((p) => [p.id, p]));
  const totalSlots = targetRound.matches.reduce(
    (sum, m) => sum + m.sideA.length + m.sideB.length,
    0
  );

  const isClub = getFormatDef(tournament.format).isClub;
  const isMix = getFormatDef(tournament.format).isMix;
  const sideSize = targetRound.matches[0]?.sideA.length || 2;
  const matchCount = targetRound.matches.length;

  const effectiveGames = (id: string) => {
    const actual = gamesPlayed.get(id) || 0;
    const p = pMap.get(id);
    if (p?.attendance === 'late' && (p.joinedAtRound ?? 1) > 1) {
      const pre = prevRounds.filter((r) => r.number < p.joinedAtRound!);
      if (pre.length === 0) return actual;
      const preSet = new Set<string>();
      let slots = 0;
      for (const r of pre) {
        for (const m of r.matches) {
          for (const pid of [...m.sideA, ...m.sideB]) {
            preSet.add(pid);
            slots += 1;
          }
        }
        r.restingIds.forEach((rid) => preSet.add(rid));
      }
      const baseline = preSet.size > 0 ? Math.max(1, Math.round(slots / preSet.size)) : p.joinedAtRound! - 1;
      return actual + baseline;
    }
    return actual;
  };

  // Group players by effectiveGames asc, randomizing within equal buckets to vary outcomes cleanly
  const shuffleFairPool = (ids: string[]) => {
    const groups = new Map<number, string[]>();
    for (const id of ids) {
      const g = effectiveGames(id);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g)!.push(id);
    }
    return Array.from(groups.keys())
      .sort((a, b) => a - b)
      .flatMap((g) => shuffleArray(groups.get(g)!));
  };

  const sig = (matches: Match[]) =>
    matches
      .map((m) => [[...m.sideA].sort().join('+'), [...m.sideB].sort().join('+')].sort().join('vs'))
      .sort()
      .join('|');
  const origSig = sig(targetRound.matches);
  let bestMatches = targetRound.matches;

  for (let attempt = 0; attempt < 25; attempt++) {
    let candidateMatches: Match[] = [];
    if (isClub) {
      const clubA = shuffleFairPool(activeIds.filter((id) => pMap.get(id)?.club === 'A'));
      const clubB = shuffleFairPool(activeIds.filter((id) => pMap.get(id)?.club === 'B'));
      const canPlay = Math.min(
        matchCount,
        Math.floor(clubA.length / sideSize),
        Math.floor(clubB.length / sideSize)
      );
      for (let c = 0; c < canPlay; c++) {
        const mOrig = targetRound.matches[c];
        candidateMatches.push({
          ...mOrig,
          sideA: clubA.slice(c * sideSize, (c + 1) * sideSize),
          sideB: clubB.slice(c * sideSize, (c + 1) * sideSize),
        });
      }
    } else if (isMix && sideSize === 2) {
      const males = shuffleFairPool(activeIds.filter((id) => pMap.get(id)?.gender === 'M'));
      const females = shuffleFairPool(activeIds.filter((id) => pMap.get(id)?.gender === 'F'));
      const mixed = Math.min(matchCount, Math.floor(males.length / 2), Math.floor(females.length / 2));
      const used = new Set<string>();
      for (let c = 0; c < mixed; c++) {
        const mOrig = targetRound.matches[c];
        const mPair: [string, string] = [males[c * 2], males[c * 2 + 1]];
        const fPair: [string, string] = [females[c * 2], females[c * 2 + 1]];
        const [sideA, sideB] = formMixedPodMatch(mPair, fPair, true, partnerCount, opponentCount, lastPartnerPairs);
        [...sideA, ...sideB].forEach((id) => used.add(id));
        candidateMatches.push({ ...mOrig, sideA, sideB });
      }
      if (mixed < matchCount) {
        const rem = shuffleFairPool(activeIds.filter((id) => !used.has(id)));
        for (let c = mixed; c < matchCount; c++) {
          const mOrig = targetRound.matches[c];
          const slice = rem.splice(0, sideSize * 2);
          if (slice.length < sideSize * 2) break;
          candidateMatches.push({
            ...mOrig,
            sideA: slice.slice(0, sideSize),
            sideB: slice.slice(sideSize, sideSize * 2),
          });
        }
      }
    } else {
      const fairPool = shuffleFairPool(activeIds);
      const pool = fairPool.length >= totalSlots ? fairPool.slice(0, totalSlots) : fairPool;
      let cursor = 0;
      candidateMatches = targetRound.matches.map((m) => {
        const lenA = m.sideA.length;
        const lenB = m.sideB.length;
        const sideA = pool.slice(cursor, cursor + lenA);
        cursor += lenA;
        const sideB = pool.slice(cursor, cursor + lenB);
        cursor += lenB;
        return { ...m, sideA, sideB };
      });
    }

    if (candidateMatches.length === targetRound.matches.length) {
      bestMatches = candidateMatches;
      if (sig(candidateMatches) !== origSig) break;
    }
  }

  const assigned = new Set(bestMatches.flatMap((m) => [...m.sideA, ...m.sideB]));
  const restingIds = activeIds.filter((id) => !assigned.has(id));
  return { ...targetRound, matches: bestMatches, restingIds };
}

/**
 * Propagate winners into next knockout round slots
 */
export function advanceKnockoutWinners(rounds: Round[]): Round[] {
  const updated = rounds.map((r) => ({
    ...r,
    matches: r.matches.map((m) => ({ ...m })),
  }));

  const koRounds = updated.filter((r) => r.isKnockoutStage);
  for (let r = 0; r < koRounds.length - 1; r++) {
    const curr = koRounds[r];
    const next = koRounds[r + 1];
    for (let i = 0; i < curr.matches.length; i++) {
      const m = curr.matches[i];
      const nextMatch = next.matches[Math.floor(i / 2)];
      if (!nextMatch) continue;
      if (m.finished && (m.sideA.length > 0 || m.sideB.length > 0)) {
        const winner =
          m.sideB.length === 0
            ? m.sideA
            : m.scoreA >= m.scoreB
            ? m.sideA
            : m.sideB;
        if (i % 2 === 0) nextMatch.sideA = [...winner];
        else nextMatch.sideB = [...winner];
      }
    }
  }
  return updated;
}

/**
 * Generate round-robin group stage matches for all configured groups
 */
export function generateGroupStageRounds(tournament: Tournament): Round[] {
  const groups = tournament.groups || [
    { id: 'grp_a', name: 'Group A', qualifiersCount: 2 },
    { id: 'grp_b', name: 'Group B', qualifiersCount: 2 },
  ];

  // Collect round-robin schedule per group using circle method
  const groupSchedules: Match[][][] = [];
  let maxRounds = 0;

  for (const grp of groups) {
    const members = tournament.participants.filter(
      (p) => p.groupId === grp.id && p.attendance !== 'inactive' && p.attendance !== 'left'
    );
    const ids = members.map((m) => m.id);
    if (ids.length < 2) {
      groupSchedules.push([]);
      continue;
    }
    const list = [...ids];
    if (list.length % 2 === 1) list.push('__BYE__');
    const n = list.length;
    const roundsForGroup: Match[][] = [];

    for (let r = 0; r < n - 1; r++) {
      const roundMatches: Match[] = [];
      for (let i = 0; i < n / 2; i++) {
        const a = list[i];
        const b = list[n - 1 - i];
        if (a !== '__BYE__' && b !== '__BYE__') {
          roundMatches.push({
            id: uid('m'),
            courtIndex: roundMatches.length,
            courtName: `${grp.name} · Court ${roundMatches.length + 1}`,
            sideA: [a],
            sideB: [b],
            scoreA: 0,
            scoreB: 0,
            finished: false,
            bracketStage: 'group',
            groupId: grp.id,
            roundLabel: grp.name,
          });
        }
      }
      roundsForGroup.push(roundMatches);
      // Rotate keeping index 0 fixed
      const last = list.pop()!;
      list.splice(1, 0, last);
    }

    maxRounds = Math.max(maxRounds, roundsForGroup.length);
    groupSchedules.push(roundsForGroup);
  }

  const combinedRounds: Round[] = [];
  for (let r = 0; r < maxRounds; r++) {
    const matches: Match[] = [];
    for (const sched of groupSchedules) {
      if (sched[r]) matches.push(...sched[r]);
    }
    combinedRounds.push({
      id: uid('rnd'),
      number: r + 1,
      label: `Group Round ${r + 1}`,
      matches,
      restingIds: [],
      isKnockoutStage: false,
    });
  }

  return combinedRounds;
}

/**
 * Format round label with strict EN/ID bilingual support.
 */
export function formatRoundLabel(
  round: { number: number; label?: string },
  isId: boolean
): string {
  if (!round.label) {
    return `${isId ? 'Ronde' : 'Round'} #${round.number}`;
  }
  if (!isId) return round.label;
  if (round.label === 'Final') return 'Final';
  if (round.label === 'Semi-Finals') return 'Semifinal';
  if (round.label === 'Quarter-Finals') return 'Perempat Final';
  const roundOfMatch = round.label.match(/^Round of (\d+)$/);
  if (roundOfMatch) return `Babak ${roundOfMatch[1]} Besar`;
  const groupRoundMatch = round.label.match(/^Group Round (\d+)$/);
  if (groupRoundMatch) return `Ronde Grup ${groupRoundMatch[1]}`;
  return round.label;
}

/**
 * Simulation fairness analyzer (for Americano Simulation modal)
 */
export interface SimulationReport {
  totalRounds: number;
  fairnessLabel: 'Perfect' | 'Balanced' | 'Needs Review';
  minGames: number;
  maxGames: number;
  gameDistribution: { id: string; name: string; games: number }[];
  partnerMatrix: Record<string, Record<string, number>>;
}

export function analyzeSimulation(tournament: Tournament): SimulationReport {
  const { partnerCount, gamesPlayed } = buildHistoryMatrices(tournament.rounds);
  const simParticipants = tournament.participants.filter(
    (p) =>
      (p.attendance !== 'inactive' && p.attendance !== 'left') ||
      (gamesPlayed.get(p.id) || 0) > 0
  );
  const gameDistribution = simParticipants.map((p) => ({
    id: p.id,
    name: p.name,
    games: gamesPlayed.get(p.id) || 0,
  }));

  const counts = gameDistribution.map((g) => g.games);
  const minGames = counts.length ? Math.min(...counts) : 0;
  const maxGames = counts.length ? Math.max(...counts) : 0;
  const spread = maxGames - minGames;

  const partnerMatrix: Record<string, Record<string, number>> = {};
  for (const p1 of simParticipants) {
    partnerMatrix[p1.id] = {};
    for (const p2 of simParticipants) {
      if (p1.id === p2.id) {
        partnerMatrix[p1.id][p2.id] = -1;
      } else {
        partnerMatrix[p1.id][p2.id] = getPairCount(partnerCount, p1.id, p2.id);
      }
    }
  }

  return {
    totalRounds: tournament.rounds.length,
    fairnessLabel: spread <= 1 ? 'Perfect' : spread === 2 ? 'Balanced' : 'Needs Review',
    minGames,
    maxGames,
    gameDistribution,
    partnerMatrix,
  };
}
