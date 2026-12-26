export type TournamentFormatId =
  | 'americano'
  | 'team_americano'
  | 'mix_americano'
  | 'mexicano'
  | 'team_mexicano'
  | 'mixicano'
  | 'koth'
  | 'team_koth'
  | 'single_americano'
  | 'single_mexicano'
  | 'play_with_guest'
  | 'beat_the_team_guest'
  | 'club_team_americano'
  | 'club_americano'
  | 'club_mexicano'
  | 'club_custom'
  | 'knockout'
  | 'group_stage'
  | 'custom';

export type ScoringType = 'points' | 'normal' | 'games_sets';

export type SortLeaderboardBy = 'points' | 'wins';

export type TiebreakingRule = 'allow_tied' | 'skip_after_tied' | 'no_tied';

export type InitialPlayerOrder = 'randomize' | 'keep';

export type MexicanoPairingMode = 'smart' | 'strict';

export type AmericanoRoundsMode = 'full' | 'by_rounds' | 'by_duration';

export type AmericanoCourtUsage = 'fill_all' | 'allow_fewer';

export type KnockoutMode = 'single' | 'double';

export type AttendanceStatus = 'active' | 'inactive' | 'late' | 'left';

export interface NormalScoringRule {
  mode: 'first_to' | 'total_of';
  target: number;
}

export type WinnerHighlightStyle = 'none' | 'gold_border' | 'burgundy_badge' | 'emerald_glow';

export interface FormatDefinition {
  id: TournamentFormatId;
  name: string;
  shortDesc: string;
  shortDescId: string;
  category: 'americano' | 'mexicano' | 'koth' | 'club' | 'bracket' | 'custom';
  isTeam: boolean;
  isSingle: boolean;
  isClub: boolean;
  isMix: boolean;
  hasCourts: boolean;
  minParticipants: number;
  supportsGuest?: boolean;
}

export const FORMAT_DEFINITIONS: FormatDefinition[] = [
  {
    id: 'americano',
    name: 'Americano',
    shortDesc: 'Play with & against everyone. Individual score.',
    shortDescId: 'Main berpasangan & melawan semua pemain secara bergantian. Skor individu.',
    category: 'americano',
    isTeam: false,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 4,
  },
  {
    id: 'team_americano',
    name: 'Team Americano',
    shortDesc: 'Fixed teams. Play against all teams.',
    shortDescId: 'Pasangan tim tetap. Bertanding melawan seluruh tim lain.',
    category: 'americano',
    isTeam: true,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 2,
  },
  {
    id: 'mix_americano',
    name: 'Mix Americano',
    shortDesc: 'Mixed teams (♂♀). Play with & against everyone.',
    shortDescId: 'Pasangan campuran (♂♀). Bermain dengan dan melawan semua peserta.',
    category: 'americano',
    isTeam: false,
    isSingle: false,
    isClub: false,
    isMix: true,
    hasCourts: true,
    minParticipants: 4,
  },
  {
    id: 'mexicano',
    name: 'Mexicano',
    shortDesc: 'Balanced matches each round based on ranking.',
    shortDescId: 'Pertandingan seimbang di tiap ronde berdasarkan peringkat klasemen.',
    category: 'mexicano',
    isTeam: false,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 4,
  },
  {
    id: 'team_mexicano',
    name: 'Team Mexicano',
    shortDesc: 'Fixed teams. Balanced matchups each round.',
    shortDescId: 'Pasangan tim tetap. Lawan seimbang di tiap ronde sesuai peringkat.',
    category: 'mexicano',
    isTeam: true,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 2,
  },
  {
    id: 'mixicano',
    name: 'Mixicano',
    shortDesc: 'Mixed teams (♂♀). Balanced matches each round.',
    shortDescId: 'Pasangan campuran (♂♀). Pertandingan seimbang di tiap ronde.',
    category: 'mexicano',
    isTeam: false,
    isSingle: false,
    isClub: false,
    isMix: true,
    hasCourts: true,
    minParticipants: 4,
  },
  {
    id: 'koth',
    name: 'KOTH',
    shortDesc: 'Winners move up courts, losers move down. Higher courts earn more points.',
    shortDescId: 'Pemenang naik lapangan, yang kalah turun. Lapangan lebih tinggi berpoin lebih besar.',
    category: 'koth',
    isTeam: false,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 4,
  },
  {
    id: 'team_koth',
    name: 'Team KOTH',
    shortDesc: 'Fixed teams. Winners move up courts, losers move down.',
    shortDescId: 'Pasangan tim tetap. Pemenang naik lapangan, yang kalah turun lapangan.',
    category: 'koth',
    isTeam: true,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 2,
  },
  {
    id: 'single_americano',
    name: 'Single Americano',
    shortDesc: '1v1 Americano. Every player faces every other player once.',
    shortDescId: 'Americano 1v1. Setiap pemain bertemu seluruh pemain lainnya sekali.',
    category: 'americano',
    isTeam: false,
    isSingle: true,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 2,
  },
  {
    id: 'single_mexicano',
    name: 'Single Mexicano',
    shortDesc: '1v1 Mexicano. Balanced 1v1 matches each round based on ranking.',
    shortDescId: 'Mexicano 1v1. Pertandingan 1v1 seimbang tiap ronde sesuai peringkat.',
    category: 'mexicano',
    isTeam: false,
    isSingle: true,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 2,
  },
  {
    id: 'play_with_guest',
    name: 'Play with the Guest',
    shortDesc: 'Americano — play with & against everyone, with one player marked as Guest.',
    shortDescId: 'Americano — bermain bergantian dengan semua orang, dengan satu pemain bertanda Tamu.',
    category: 'americano',
    isTeam: false,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 4,
    supportsGuest: true,
  },
  {
    id: 'beat_the_team_guest',
    name: 'Beat the Team Guest',
    shortDesc: 'Team Americano — fixed teams, with one team marked as Guest.',
    shortDescId: 'Team Americano — pasangan tim tetap, dengan satu tim bertanda Tamu.',
    category: 'americano',
    isTeam: true,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 2,
    supportsGuest: true,
  },
  {
    id: 'club_team_americano',
    name: 'Club Team Americano',
    shortDesc: 'Two clubs. Fixed pairs. Each pair plays all opposing pairs.',
    shortDescId: 'Dua klub. Pasangan tetap. Tiap pasangan melawan semua pasangan klub lawan.',
    category: 'club',
    isTeam: true,
    isSingle: false,
    isClub: true,
    isMix: false,
    hasCourts: true,
    minParticipants: 2,
  },
  {
    id: 'club_americano',
    name: 'Club Americano',
    shortDesc: 'Two clubs. Pair only within club. Partner everyone once vs other club.',
    shortDescId: 'Dua klub. Berpasangan hanya dengan rekan seklub melawan klub lain.',
    category: 'club',
    isTeam: false,
    isSingle: false,
    isClub: true,
    isMix: false,
    hasCourts: true,
    minParticipants: 4,
  },
  {
    id: 'club_mexicano',
    name: 'Club Mexicano',
    shortDesc: 'Two clubs. Dynamic pairing each round based on rankings.',
    shortDescId: 'Dua klub. Pasangan dinamis di tiap ronde berdasarkan peringkat.',
    category: 'club',
    isTeam: false,
    isSingle: false,
    isClub: true,
    isMix: false,
    hasCourts: true,
    minParticipants: 4,
  },
  {
    id: 'club_custom',
    name: 'Club Custom',
    shortDesc: 'Two clubs. Build your own rounds and matches manually.',
    shortDescId: 'Dua klub. Susun ronde dan pertandingan Anda sendiri secara manual.',
    category: 'club',
    isTeam: false,
    isSingle: false,
    isClub: true,
    isMix: false,
    hasCourts: true,
    minParticipants: 4,
  },
  {
    id: 'knockout',
    name: 'Knockout',
    shortDesc: 'Elimination format. Teams compete, losers are out.',
    shortDescId: 'Format gugur. Tim bertanding, tim yang kalah langsung tersingkir.',
    category: 'bracket',
    isTeam: true,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: false,
    minParticipants: 2,
  },
  {
    id: 'group_stage',
    name: 'Group Stage',
    shortDesc: 'Round-robin in groups. Top teams advance to knockout.',
    shortDescId: 'Penyisihan dalam grup. Tim teratas melaju ke babak gugur.',
    category: 'bracket',
    isTeam: true,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: false,
    minParticipants: 4,
  },
  {
    id: 'custom',
    name: 'Custom',
    shortDesc: 'Create your own tournament with flexible rules and settings.',
    shortDescId: 'Buat turnamen Anda sendiri dengan aturan dan pengaturan fleksibel.',
    category: 'custom',
    isTeam: false,
    isSingle: false,
    isClub: false,
    isMix: false,
    hasCourts: true,
    minParticipants: 2,
  },
];

export interface Participant {
  id: string;
  name: string;
  gender?: 'M' | 'F';
  club?: 'A' | 'B';
  groupId?: string;
  isGuest?: boolean;
  attendance: AttendanceStatus;
  joinedAtRound?: number;
  leftAtRound?: number;
  /** For fixed teams, optional sub-player names */
  members?: [string, string];
  /** Optional linked registered MC Padel player account */
  linkedUsername?: string;
  linkedUserId?: string;
}

export interface SetScore {
  teamA: number;
  teamB: number;
}

export interface Match {
  id: string;
  courtIndex: number;
  courtName: string;
  /** Participant IDs on Side A (1 for 1v1 or fixed team, 2 for doubles individual) */
  sideA: string[];
  /** Participant IDs on Side B */
  sideB: string[];
  scoreA: number;
  scoreB: number;
  /** Used when scoringType === 'games_sets' */
  sets?: SetScore[];
  /** Used when scoringType === 'normal' */
  normalGameState?: {
    pointsA: number; // 0, 1(15), 2(30), 3(40), 4(Adv)
    pointsB: number;
    gamesA: number;
    gamesB: number;
  };
  finished: boolean;
  /** Optional bracket metadata for knockout/group stage */
  bracketStage?: 'group' | 'winners' | 'losers' | 'third_place' | 'final';
  groupId?: string;
  roundLabel?: string;
}

export interface Round {
  id: string;
  number: number;
  label?: string;
  matches: Match[];
  /** IDs of participants resting this round */
  restingIds: string[];
  isKnockoutStage?: boolean;
}

export interface GroupDefinition {
  id: string;
  name: string;
  qualifiersCount: number;
}

export interface SpinWheelItem {
  id: string;
  title: string;
  options: string[];
  lastWinner?: string;
  createdAt: string;
}

export interface TournamentLog {
  id: string;
  timestamp: string;
  message: string;
}

export interface TournamentAdmin {
  id: string;
  name: string;
  role: 'Owner' | 'Co-Admin';
  addedAt: string;
}

export interface TournamentSettings {
  pointsPerMatch: number | 'unlimited';
  normalScoringRule?: NormalScoringRule;
  // Games & Sets settings
  matchResultPoints: {
    win: number;
    draw: number;
    loss: number;
  };
  setsPerMatch: number;
  // Format specific
  mixGroupDisplay: 'gender' | 'group';
  mexicanoPairing: MexicanoPairingMode;
  americanoRoundsMode?: AmericanoRoundsMode;
  americanoCourtUsage?: AmericanoCourtUsage;
  kothWinningPointsPerCourt: number[];
  kothStartRoundForCourtPoints: number;
  kothEliminationCourtCount: number;
  knockoutMode: KnockoutMode;
  differentScoringPerRound: boolean;
  qualifiersPerGroup: number;
  differentQualifiersPerGroup: boolean;
  wildcardsCount: number;
  includeThirdPlaceMatch: boolean;
  customParticipantType: 'players' | 'teams';
  // Advanced Settings
  sortLeaderboardBy: SortLeaderboardBy;
  tiebreakingRule: TiebreakingRule;
  initialPlayerOrder: InitialPlayerOrder;
  hidePublicLeaderboard: boolean; // PRO
  disableCompensationPoints: boolean;
  reduceMatchesForLatePlayers: boolean;
}

export interface Tournament {
  id: string;
  ownerId?: string;
  name: string;
  format: TournamentFormatId;
  date: string;
  location?: string;
  status: 'active' | 'finished';
  scoringType: ScoringType;
  courts: string[];
  clubNames?: { A: string; B: string };
  groups?: GroupDefinition[];
  participants: Participant[];
  rounds: Round[];
  settings: TournamentSettings;
  adminKey?: string;
  admins: TournamentAdmin[];
  spinWheels: SpinWheelItem[];
  logs: TournamentLog[];
  photos?: string[];
  leaderboardRevealed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeaderboardEntry {
  participantId: string;
  name: string;
  rank: number;
  gamesPlayed: number;
  gamesMissed: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  diff: number;
  compensationPoints: number;
  totalPoints: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  isGuest?: boolean;
  club?: 'A' | 'B';
  gender?: 'M' | 'F';
  groupId?: string;
  attendance: AttendanceStatus;
  joinedAtRound?: number;
  leftAtRound?: number;
}

export interface AppSettings {
  language: 'en' | 'id';
  theme: 'light' | 'dark';
  haptics: boolean;
  winnerHighlight: WinnerHighlightStyle;
}

export interface UserProfile {
  name: string;
  username: string;
  clubName: string;
  tier: 'PRO' | 'FREE';
  email: string;
}
