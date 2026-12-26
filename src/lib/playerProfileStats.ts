import { computeLeaderboard, getFormatDef } from '@/lib/matchmaker';
import { Tournament } from '@/types/tournament';

export interface PlayerSessionEntry {
  tournamentId: string;
  participantId: string;
  participantName: string;
  tournamentName: string;
  date: string;
  location: string;
  format: string;
  formatName: string;
  status: 'active' | 'finished';
  rank: number;
  totalParticipants: number;
  points: number;
  wins: number;
  losses: number;
  ties: number;
  diff: number;
  matchesPlayed: number;
}

export interface PlayerRelationStat {
  name: string;
  matches: number;
  wins: number;
  losses: number;
  winRate: number;
}

export interface PersonalPlayerSummary {
  sessions: PlayerSessionEntry[];
  totals: {
    sessions: number;
    matches: number;
    wins: number;
    losses: number;
    ties: number;
    winRate: number;
    totalPoints: number;
    bestRank: number | null;
  };
  formTrend: Array<{
    tournamentId: string;
    label: string;
    wins: number;
    losses: number;
    winRate: number;
  }>;
  partners: PlayerRelationStat[];
  rivals: PlayerRelationStat[];
  formats: Array<{ formatName: string; count: number }>;
  venues: Array<{ venue: string; count: number }>;
}

export function computePersonalPlayerSummary(
  tournaments: Tournament[],
  userId: string,
  username: string
): PersonalPlayerSummary {
  const uLower = username.trim().toLowerCase();
  const sessions: PlayerSessionEntry[] = [];

  const partnerMap = new Map<string, { name: string; matches: number; wins: number; losses: number }>();
  const rivalMap = new Map<string, { name: string; matches: number; wins: number; losses: number }>();
  const formatMap = new Map<string, number>();
  const venueMap = new Map<string, number>();

  let totalMatches = 0;
  let totalWins = 0;
  let totalLosses = 0;
  let totalTies = 0;
  let totalPoints = 0;
  let bestRank: number | null = null;

  for (const t of tournaments) {
    const matchedParticipants = t.participants.filter(
      (p) =>
        (userId && p.linkedUserId === userId) ||
        (uLower && (p.linkedUsername || '').trim().toLowerCase() === uLower)
    );
    if (matchedParticipants.length === 0) continue;

    const leaderboard = computeLeaderboard(t);
    const pMap = new Map(t.participants.map((p) => [p.id, p]));
    const formatName = getFormatDef(t.format).name;

    for (const p of matchedParticipants) {
      const lbEntry = leaderboard.find((e) => e.participantId === p.id);
      const rank = lbEntry?.rank ?? t.participants.length;
      const points = lbEntry?.totalPoints ?? 0;
      const wins = lbEntry?.wins ?? 0;
      const losses = lbEntry?.losses ?? 0;
      const ties = lbEntry?.ties ?? 0;
      const diff = lbEntry?.diff ?? 0;
      const matchesPlayed = lbEntry?.gamesPlayed ?? 0;

      sessions.push({
        tournamentId: t.id,
        participantId: p.id,
        participantName: p.name,
        tournamentName: t.name,
        date: t.date,
        location: t.location || '',
        format: t.format,
        formatName,
        status: t.status,
        rank,
        totalParticipants: t.participants.length,
        points,
        wins,
        losses,
        ties,
        diff,
        matchesPlayed,
      });

      totalMatches += matchesPlayed;
      totalWins += wins;
      totalLosses += losses;
      totalTies += ties;
      totalPoints += points;
      if (t.status === 'finished' || matchesPlayed > 0) {
        if (bestRank === null || rank < bestRank) bestRank = rank;
      }

      formatMap.set(formatName, (formatMap.get(formatName) || 0) + 1);
      const venue = (t.location || '').trim();
      if (venue) venueMap.set(venue, (venueMap.get(venue) || 0) + 1);

      // Compute partner & rival stats from finished matches
      for (const r of t.rounds) {
        for (const m of r.matches) {
          if (!m.finished) continue;
          const inA = m.sideA.includes(p.id);
          const inB = m.sideB.includes(p.id);
          if (!inA && !inB) continue;

          const myTeam = inA ? m.sideA : m.sideB;
          const oppTeam = inA ? m.sideB : m.sideA;
          const myScore = inA ? m.scoreA : m.scoreB;
          const oppScore = inA ? m.scoreB : m.scoreA;
          const won = myScore > oppScore;
          const lost = myScore < oppScore;

          for (const partnerId of myTeam) {
            if (partnerId === p.id) continue;
            const partnerName = pMap.get(partnerId)?.name || 'Unknown';
            const k = partnerName.trim().toLowerCase();
            const cur = partnerMap.get(k) || { name: partnerName, matches: 0, wins: 0, losses: 0 };
            cur.matches += 1;
            if (won) cur.wins += 1;
            if (lost) cur.losses += 1;
            partnerMap.set(k, cur);
          }

          for (const rivalId of oppTeam) {
            const rivalName = pMap.get(rivalId)?.name || 'Unknown';
            const k = rivalName.trim().toLowerCase();
            const cur = rivalMap.get(k) || { name: rivalName, matches: 0, wins: 0, losses: 0 };
            cur.matches += 1;
            if (won) cur.wins += 1;
            if (lost) cur.losses += 1;
            rivalMap.set(k, cur);
          }
        }
      }
    }
  }

  sessions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const formTrend = sessions
    .filter((s) => s.matchesPlayed > 0)
    .slice(0, 5)
    .reverse()
    .map((s) => ({
      tournamentId: s.tournamentId,
      label: new Date(s.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
      wins: s.wins,
      losses: s.losses,
      winRate: s.matchesPlayed > 0 ? Math.round((s.wins / s.matchesPlayed) * 100) : 0,
    }));

  const partners = Array.from(partnerMap.values())
    .map((x) => ({
      ...x,
      winRate: x.matches > 0 ? Math.round((x.wins / x.matches) * 100) : 0,
    }))
    .sort((a, b) => b.wins - a.wins || b.winRate - a.winRate || b.matches - a.matches)
    .slice(0, 8);

  const rivals = Array.from(rivalMap.values())
    .map((x) => ({
      ...x,
      winRate: x.matches > 0 ? Math.round((x.wins / x.matches) * 100) : 0,
    }))
    .sort((a, b) => b.losses - a.losses || b.matches - a.matches)
    .slice(0, 8);

  const formats = Array.from(formatMap.entries())
    .map(([formatName, count]) => ({ formatName, count }))
    .sort((a, b) => b.count - a.count);

  const venues = Array.from(venueMap.entries())
    .map(([venue, count]) => ({ venue, count }))
    .sort((a, b) => b.count - a.count);

  return {
    sessions,
    totals: {
      sessions: sessions.length,
      matches: totalMatches,
      wins: totalWins,
      losses: totalLosses,
      ties: totalTies,
      winRate: totalMatches > 0 ? Math.round((totalWins / totalMatches) * 100) : 0,
      totalPoints,
      bestRank,
    },
    formTrend,
    partners,
    rivals,
    formats,
    venues,
  };
}
