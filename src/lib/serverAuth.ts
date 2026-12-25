import { NextRequest } from 'next/server';
import { AccountInfo, getAccountByUsername } from '@/lib/accounts';

export const AUTH_COOKIE_NAME = 'mcpadel_account';
export const AUTH_HEADER_NAME = 'x-mcpadel-account';

export function getRequestAccount(req: NextRequest): AccountInfo | null {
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
