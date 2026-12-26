import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { buildPlayerAccountInfo, isReservedUsername } from '@/lib/accounts';
import {
  dbCreateUser,
  dbIsEmailTaken,
  dbIsUsernameTaken,
  isDbConfigured,
} from '@/lib/db';
import { hashPassword, signSessionToken } from '@/lib/password';
import { SESSION_COOKIE_NAME } from '@/lib/serverAuth';

const USERNAME_REGEX = /^[a-z0-9._]{3,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Database is not configured on this server.' },
      { status: 503 }
    );
  }

  let body: {
    name?: string;
    email?: string;
    username?: string;
    password?: string;
    repeatPassword?: string;
    role?: string;
    tosAccepted?: boolean;
  } | null = null;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const username = String(body?.username || '').trim().toLowerCase();
  const password = String(body?.password || '');
  const repeatPassword = String(body?.repeatPassword || '');
  const role = String(body?.role || 'player').trim().toLowerCase();
  const tosAccepted = Boolean(body?.tosAccepted);

  if (role !== 'player') {
    return NextResponse.json(
      { ok: false, error: 'Host registration is currently disabled (Coming Soon).' },
      { status: 400 }
    );
  }
  if (name.length < 2 || name.length > 60) {
    return NextResponse.json(
      { ok: false, error: 'Name must be between 2 and 60 characters.' },
      { status: 400 }
    );
  }
  if (!EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { ok: false, error: 'Please enter a valid email address.' },
      { status: 400 }
    );
  }
  if (!USERNAME_REGEX.test(username)) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Username must be 3–24 chars (lowercase letters, numbers, dot, underscore).',
      },
      { status: 400 }
    );
  }
  if (isReservedUsername(username)) {
    return NextResponse.json(
      { ok: false, error: 'That username is reserved. Please choose another one.' },
      { status: 409 }
    );
  }
  if (password.length < 6) {
    return NextResponse.json(
      { ok: false, error: 'Password must be at least 6 characters.' },
      { status: 400 }
    );
  }
  if (password !== repeatPassword) {
    return NextResponse.json(
      { ok: false, error: 'Passwords do not match.' },
      { status: 400 }
    );
  }
  if (!tosAccepted) {
    return NextResponse.json(
      { ok: false, error: 'You must accept the Terms of Service to register.' },
      { status: 400 }
    );
  }

  try {
    const [usernameTaken, emailTaken] = await Promise.all([
      dbIsUsernameTaken(username),
      dbIsEmailTaken(email),
    ]);

    if (usernameTaken) {
      return NextResponse.json(
        { ok: false, error: 'Username is already taken.' },
        { status: 409 }
      );
    }
    if (emailTaken) {
      return NextResponse.json(
        { ok: false, error: 'Email is already registered.' },
        { status: 409 }
      );
    }

    const user = await dbCreateUser({
      id: randomUUID(),
      name,
      email,
      username,
      passwordHash: hashPassword(password),
      role: 'player',
    });

    const account = buildPlayerAccountInfo(user);
    const token = signSessionToken({
      uid: user.id,
      username: user.username,
      role: 'player',
    });

    const res = NextResponse.json({ ok: true, account }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    console.error('POST /api/auth/register error:', err);
    return NextResponse.json(
      { ok: false, error: 'Registration failed. Please try again.' },
      { status: 500 }
    );
  }
}
