import { Tournament } from '@/types/tournament';

export type AccountRole = 'admin' | 'organizer' | 'demo' | 'player';

export interface AccountInfo {
  id?: string;
  username: string;
  role: AccountRole;
  displayName: string;
  clubName: string;
  tier: 'PRO' | 'FREE';
  email: string;
  avatarUrl?: string | null;
  canUploadDocs: boolean;
  canViewStorage: boolean;
  canViewWebsiteStats: boolean;
  canViewAllAccounts: boolean;
}

export const RESERVED_USERNAMES = new Set([
  'admin',
  'zhorif',
  'demo',
  'demo1',
  'demo2',
  'demo3',
  'host',
  'player',
  'support',
  'system',
  'mcpadel',
  'api',
  'login',
  'register',
  'terms',
  'privacy',
  'live',
  'profile',
  'stats',
  'discover',
  'create',
  'settings',
  'root',
  'null',
  'undefined',
]);

export function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAMES.has(username.trim().toLowerCase());
}

export function buildPlayerAccountInfo(user: {
  id: string;
  username: string;
  name: string;
  email: string;
  avatar_url?: string | null;
}): AccountInfo {
  return {
    id: user.id,
    username: user.username,
    role: 'player',
    displayName: user.name,
    clubName: 'MC Padel Community',
    tier: 'FREE',
    email: user.email,
    avatarUrl: user.avatar_url || null,
    canUploadDocs: false,
    canViewStorage: false,
    canViewWebsiteStats: false,
    canViewAllAccounts: false,
  };
}

interface AccountRecord extends AccountInfo {
  password: string;
}

export const ALL_OWNER_ACCOUNTS = ['zhorif', 'demo1', 'demo2', 'demo3'] as const;
export type OwnerAccountId = (typeof ALL_OWNER_ACCOUNTS)[number];

const ACCOUNT_RECORDS: AccountRecord[] = [
  {
    username: 'admin',
    password: 'admin',
    role: 'admin',
    displayName: 'Admin (MC Padel)',
    clubName: 'MC Padel Community',
    tier: 'PRO',
    email: 'admin@mcpadel.my.id',
    canUploadDocs: true,
    canViewStorage: true,
    canViewWebsiteStats: true,
    canViewAllAccounts: true,
  },
  {
    username: 'zhorif',
    password: 'zhorif',
    role: 'organizer',
    displayName: 'Zhorif (MC Padel)',
    clubName: 'MC Padel Community',
    tier: 'PRO',
    email: 'organizer@mcpadel.com',
    canUploadDocs: true,
    canViewStorage: true,
    canViewWebsiteStats: true,
    canViewAllAccounts: false,
  },
  {
    username: 'demo1',
    password: 'mcpadel1',
    role: 'demo',
    displayName: 'Demo Host 1',
    clubName: 'Padel Demo Club 1',
    tier: 'FREE',
    email: 'demo1@mcpadel.my.id',
    canUploadDocs: false,
    canViewStorage: false,
    canViewWebsiteStats: false,
    canViewAllAccounts: false,
  },
  {
    username: 'demo2',
    password: 'mcpadel2',
    role: 'demo',
    displayName: 'Demo Host 2',
    clubName: 'Padel Demo Club 2',
    tier: 'FREE',
    email: 'demo2@mcpadel.my.id',
    canUploadDocs: false,
    canViewStorage: false,
    canViewWebsiteStats: false,
    canViewAllAccounts: false,
  },
  {
    username: 'demo3',
    password: 'mcpadel3',
    role: 'demo',
    displayName: 'Demo Host 3',
    clubName: 'Padel Demo Club 3',
    tier: 'FREE',
    email: 'demo3@mcpadel.my.id',
    canUploadDocs: false,
    canViewStorage: false,
    canViewWebsiteStats: false,
    canViewAllAccounts: false,
  },
];

function stripPassword(record: AccountRecord): AccountInfo {
  const { password: _unused, ...info } = record;
  void _unused;
  return info;
}

export function getAccountByUsername(username?: string | null): AccountInfo | null {
  if (!username) return null;
  const key = username.trim().toLowerCase();
  const found = ACCOUNT_RECORDS.find((a) => a.username === key);
  return found ? stripPassword(found) : null;
}

export function authenticateAccount(username: string, password: string): AccountInfo | null {
  const key = username.trim().toLowerCase();
  const found = ACCOUNT_RECORDS.find((a) => a.username === key && a.password === password);
  return found ? stripPassword(found) : null;
}

/** Resolve tournament owner ID, defaulting legacy rows without ownerId to 'zhorif'. */
export function getTournamentOwner(tournament: Pick<Tournament, 'ownerId'>): string {
  const raw = String(tournament.ownerId || '').trim().toLowerCase();
  return raw || 'zhorif';
}
