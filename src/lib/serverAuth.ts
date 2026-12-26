import { NextRequest } from 'next/server';
import {
  AccountInfo,
  buildPlayerAccountInfo,
  getAccountByUsername,
} from '@/lib/accounts';
import { dbFindUserById, isDbConfigured } from '@/lib/db';
import { verifySessionToken } from '@/lib/password';

export const SESSION_COOKIE_NAME = 'mcpadel_session';
export const AUTH_COOKIE_NAME = 'mcpadel_account';
export const AUTH_HEADER_NAME = 'x-mcpadel-account';

/** Synchronous lookup for built-in host/admin/demo accounts (backwards-compatible). */
export function getRequestAccount(req: NextRequest): AccountInfo | null {
  const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (sessionToken) {
    const payload = verifySessionToken(sessionToken);
    if (payload) {
      const builtIn = getAccountByUsername(payload.username);
      if (builtIn) return builtIn;
    }
  }
  const headerVal = req.headers.get(AUTH_HEADER_NAME);
  if (headerVal) {
    const acc = getAccountByUsername(headerVal);
    if (acc) return acc;
  }
  const cookieVal = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (cookieVal) {
    const acc = getAccountByUsername(cookieVal);
    if (acc) return acc;
  }
  return null;
}

/** Async lookup supporting both built-in accounts and Neon DB registered player accounts. */
export async function getRequestAccountAsync(req: NextRequest): Promise<AccountInfo | null> {
  const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (sessionToken) {
    const payload = verifySessionToken(sessionToken);
    if (payload) {
      const builtIn = getAccountByUsername(payload.username);
      if (builtIn) return builtIn;
      if (isDbConfigured()) {
        try {
          const user = await dbFindUserById(payload.uid);
          if (user) return buildPlayerAccountInfo(user);
        } catch {
          // fall through
        }
      }
    }
  }
  return getRequestAccount(req);
}
