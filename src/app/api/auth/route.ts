import { NextRequest, NextResponse } from 'next/server';
import { authenticateAccount } from '@/lib/accounts';
import { AUTH_COOKIE_NAME, getRequestAccount } from '@/lib/serverAuth';

export async function GET(req: NextRequest) {
  const account = getRequestAccount(req);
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

  const account = authenticateAccount(
    String(body?.username || ''),
    String(body?.password || '')
  );
  if (!account) {
    return NextResponse.json(
      { ok: false, error: 'Invalid username or password' },
      { status: 401 }
    );
  }

  const res = NextResponse.json({ ok: true, account });
  res.cookies.set(AUTH_COOKIE_NAME, account.username, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
