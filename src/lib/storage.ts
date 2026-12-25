import { AccountInfo, getAccountByUsername } from '@/lib/accounts';
import {
  AppSettings,
  AttendanceStatus,
  ScoringType,
  TiebreakingRule,
  Tournament,
  TournamentFormatId,
  UserProfile,
} from '@/types/tournament';

const TOURNAMENTS_KEY = 'mcpadel_tournaments_v1';
const PENDING_DELETES_KEY = 'mcpadel_pending_deletes_v1';
const SETTINGS_KEY = 'mcpadel_settings_v1';
const PROFILE_KEY = 'mcpadel_profile_v1';
const AUTH_KEY = 'mcpadel_auth_v1';

function scopedKey(base: string, username?: string | null): string {
  const key = (username || 'zhorif').trim().toLowerCase();
  return key === 'zhorif' ? base : `${base}__${key}`;
}

export function getDefaultProfileForAccount(account: AccountInfo): UserProfile {
  return {
    name: account.displayName,
    username: account.username,
    clubName: account.clubName,
    tier: account.tier,
    email: account.email,
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  theme: 'light',
  haptics: true,
  winnerHighlight: 'gold_border',
};

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Zhorif (MC Padel)',
  username: 'zhorif',
  clubName: 'MC Padel Community',
  tier: 'PRO',
  email: 'organizer@mcpadel.com',
};

const SHORT_CODE_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Generate a short, unambiguous alphanumeric code for shareable tournament URLs. */
export function generateShortCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += SHORT_CODE_CHARS[Math.floor(Math.random() * SHORT_CODE_CHARS.length)];
  }
  return code;
}

export function loadAuthAccount(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    if (raw === 'zhorif_ok') return 'zhorif';
    const acc = getAccountByUsername(raw);
    return acc ? acc.username : null;
  } catch {
    return null;
  }
}

export function saveAuthAccount(username: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (username) localStorage.setItem(AUTH_KEY, username.trim().toLowerCase());
    else localStorage.removeItem(AUTH_KEY);
  } catch {
    // ignore
  }
}

export function loadAuth(): boolean {
  return Boolean(loadAuthAccount());
}

export function saveAuth(authenticated: boolean): void {
  saveAuthAccount(authenticated ? 'zhorif' : null);
}

export function loadTournaments(username?: string | null): Tournament[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(scopedKey(TOURNAMENTS_KEY, username));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTournaments(tournaments: Tournament[], username?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(scopedKey(TOURNAMENTS_KEY, username), JSON.stringify(tournaments));
  } catch (err) {
    console.error('Failed to save tournaments:', err);
  }
}

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadProfile(account?: AccountInfo | null): UserProfile {
  const fallback = account ? getDefaultProfileForAccount(account) : DEFAULT_PROFILE;
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(scopedKey(PROFILE_KEY, account?.username));
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw), tier: fallback.tier };
  } catch {
    return fallback;
  }
}

export function saveProfile(profile: UserProfile, account?: AccountInfo | null): void {
  if (typeof window === 'undefined') return;
  try {
    const tier = account ? account.tier : 'PRO';
    localStorage.setItem(
      scopedKey(PROFILE_KEY, account?.username),
      JSON.stringify({ ...profile, tier })
    );
  } catch {
    // ignore
  }
}

export function triggerHaptic(enabled: boolean, pattern: number | number[] = 12): void {
  if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
  // Avoid Chrome Intervention console warning before user interaction
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore
  }
}

const ATT_TO_NUM: Record<AttendanceStatus, number> = {
  active: 0,
  inactive: 1,
  late: 2,
  left: 3,
};
const NUM_TO_ATT: AttendanceStatus[] = ['active', 'inactive', 'late', 'left'];

/**
 * Ultra-compact tuple encoder for portable live links (?d=...).
 * Strips photos/logs/spinWheels and maps participant IDs to integer indices
 * so live URLs are ~65-75% shorter than raw JSON.
 */
export function encodeCompactLiveLink(t: Tournament): string {
  try {
    const pIndex = new Map<string, number>();
    t.participants.forEach((p, idx) => pIndex.set(p.id, idx));

    const payload = [
      t.id,
      t.name,
      t.format,
      t.date,
      t.status === 'finished' ? 1 : 0,
      t.scoringType,
      t.courts,
      t.participants.map((p) => [
        p.name,
        ATT_TO_NUM[p.attendance] ?? 0,
        p.isGuest ? 1 : 0,
        p.gender || '',
        p.club || '',
      ]),
      t.rounds.map((r) => [
        r.number,
        r.label || '',
        r.matches.map((m) => [
          m.courtIndex,
          m.sideA.map((id) => pIndex.get(id) ?? -1),
          m.sideB.map((id) => pIndex.get(id) ?? -1),
          m.scoreA,
          m.scoreB,
          m.finished ? 1 : 0,
        ]),
        r.restingIds.map((id) => pIndex.get(id) ?? -1),
      ]),
      t.settings.hidePublicLeaderboard ? 1 : 0,
      t.leaderboardRevealed ? 1 : 0,
      t.settings.sortLeaderboardBy === 'wins' ? 1 : 0,
      t.settings.tiebreakingRule,
      t.settings.disableCompensationPoints ? 1 : 0,
      t.settings.matchResultPoints,
      t.settings.pointsPerMatch,
      t.settings.normalScoringRule || { mode: 'first_to', target: 4 },
      t.settings.setsPerMatch,
      t.settings.kothWinningPointsPerCourt,
      t.settings.kothStartRoundForCourtPoints,
    ];

    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeCompactLiveLink(encoded: string): Tournament | null {
  try {
    const pad = encoded.length % 4 === 0 ? '' : '='.repeat(4 - (encoded.length % 4));
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = JSON.parse(json) as any;

    // Support legacy object format if someone opens an older ?data= link
    if (d && !Array.isArray(d) && d.id && d.name && Array.isArray(d.participants)) {
      return d as Tournament;
    }

    if (!Array.isArray(d) || d.length < 10) return null;

    const courts: string[] = Array.isArray(d[6]) ? d[6] : ['Court 1'];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const participants = (d[7] as any[]).map((p, idx) => ({
      id: `p_${idx}`,
      name: String(p[0] || `Player ${idx + 1}`),
      attendance: NUM_TO_ATT[Number(p[1])] || 'active',
      isGuest: Boolean(p[2]),
      gender: (p[3] === 'M' || p[3] === 'F' ? p[3] : undefined) as 'M' | 'F' | undefined,
      club: (p[4] === 'A' || p[4] === 'B' ? p[4] : undefined) as 'A' | 'B' | undefined,
    }));

    const idAt = (idx: number) => participants[idx]?.id || '';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rounds = (d[8] as any[]).map((r, rIdx) => ({
      id: `rnd_${rIdx}`,
      number: Number(r[0]) || rIdx + 1,
      label: r[1] ? String(r[1]) : undefined,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      matches: (r[2] as any[]).map((m, mIdx) => {
        const cIdx = Number(m[0]) || 0;
        return {
          id: `m_${rIdx}_${mIdx}`,
          courtIndex: cIdx,
          courtName: courts[cIdx] || `Court ${cIdx + 1}`,
          sideA: (m[1] as number[]).map(idAt).filter(Boolean),
          sideB: (m[2] as number[]).map(idAt).filter(Boolean),
          scoreA: Number(m[3]) || 0,
          scoreB: Number(m[4]) || 0,
          finished: Boolean(m[5]),
        };
      }),
      restingIds: (r[3] as number[]).map(idAt).filter(Boolean),
    }));

    return {
      id: String(d[0]),
      name: String(d[1]),
      format: d[2] as TournamentFormatId,
      date: String(d[3]),
      status: d[4] ? 'finished' : 'active',
      scoringType: (d[5] || 'points') as ScoringType,
      courts,
      participants,
      rounds,
      settings: {
        pointsPerMatch: d[15] ?? 21,
        normalScoringRule: d[16] || { mode: 'first_to', target: 4 },
        matchResultPoints: d[14] || { win: 3, draw: 1, loss: 0 },
        setsPerMatch: Number(d[17]) || 3,
        mixGroupDisplay: 'gender',
        mexicanoPairing: 'smart',
        kothWinningPointsPerCourt: Array.isArray(d[18])
          ? d[18]
          : courts.map((_, i) => Math.max(1, courts.length - i)),
        kothStartRoundForCourtPoints: Number(d[19]) || 1,
        kothEliminationCourtCount: 0,
        knockoutMode: 'single',
        differentScoringPerRound: false,
        qualifiersPerGroup: 2,
        differentQualifiersPerGroup: false,
        wildcardsCount: 0,
        includeThirdPlaceMatch: false,
        customParticipantType: 'players',
        sortLeaderboardBy: d[11] ? 'wins' : 'points',
        tiebreakingRule: (d[12] || 'allow_tied') as TiebreakingRule,
        initialPlayerOrder: 'randomize',
        hidePublicLeaderboard: Boolean(d[9]),
        disableCompensationPoints: Boolean(d[13]),
        reduceMatchesForLatePlayers: false,
      },
      admins: [],
      spinWheels: [],
      logs: [],
      leaderboardRevealed: Boolean(d[10]),
      createdAt: String(d[3]),
      updatedAt: String(d[3]),
    };
  } catch {
    return null;
  }
}

export function loadPendingDeletes(username?: string | null): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(scopedKey(PENDING_DELETES_KEY, username)) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingDeletes(ids: string[], username?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      scopedKey(PENDING_DELETES_KEY, username),
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // ignore
  }
}
