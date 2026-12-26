import { NextRequest, NextResponse } from 'next/server';
import { authenticateAccount, buildPlayerAccountInfo } from '@/lib/accounts';
import { dbFindUserByLogin, isDbConfigured } from '@/lib/db';
import { signSessionToken, verifyPassword } from '@/lib/password';
import {
  AUTH_COOKIE_NAME,
  getRequestAccountAsync,
  SESSION_COOKIE_NAME,
} from '@/lib/serverAuth';

export async function GET(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  return NextResponse.json(
    { account },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(req: NextRequest) {
  let body: { username?: string; password?: string } | null = null;
  try {
    body = (await req.json()) as { username?: string; password?: string };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const loginInput = String(body?.username || '').trim();
  const password = String(body?.password || '');

  // 1. Check built-in organizer/admin/demo accounts first
  const builtIn = authenticateAccount(loginInput, password);
  if (builtIn) {
    const token = signSessionToken({
      uid: `builtin:${builtIn.username}`,
      username: builtIn.username,
      role: builtIn.role,
    });
    const res = NextResponse.json({ ok: true, account: builtIn });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    res.cookies.set(AUTH_COOKIE_NAME, builtIn.username, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  }

  // 2. Check registered DB player accounts (username OR email)
  if (isDbConfigured() && loginInput && password) {
    try {
      const user = await dbFindUserByLogin(loginInput);
      if (user && verifyPassword(password, user.password_hash)) {
        const account = buildPlayerAccountInfo(user);
        const token = signSessionToken({
          uid: user.id,
          username: user.username,
          role: user.role || 'player',
        });
        const res = NextResponse.json({ ok: true, account });
        res.cookies.set(SESSION_COOKIE_NAME, token, {
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24 * 30,
        });
        res.cookies.set(AUTH_COOKIE_NAME, '', {
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
          maxAge: 0,
        });
        return res;
      }
    } catch (err) {
      console.error('POST /api/auth DB lookup error:', err);
      return NextResponse.json(
        { ok: false, error: 'Authentication service error' },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { ok: false, error: 'Invalid username/email or password' },
    { status: 401 }
  );
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  res.cookies.set(AUTH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
