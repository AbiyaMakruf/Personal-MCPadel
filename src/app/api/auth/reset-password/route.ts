import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  dbConsumePasswordResetToken,
  dbUpdateUserPassword,
  isDbConfigured,
} from '@/lib/db';
import { hashPassword } from '@/lib/password';

export async function POST(req: NextRequest) {
  if (!isDbConfigured()) {
    return NextResponse.json({ ok: false, error: 'Database not configured.' }, { status: 503 });
  }
  let body: { token?: string; password?: string; repeatPassword?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const token = String(body?.token || '').trim();
  const password = String(body?.password || '');
  const repeatPassword = String(body?.repeatPassword || '');

  if (!token) {
    return NextResponse.json({ ok: false, error: 'Reset token is missing.' }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json(
      { ok: false, error: 'Password must be at least 6 characters.' },
      { status: 400 }
    );
  }
  if (password !== repeatPassword) {
    return NextResponse.json({ ok: false, error: 'Passwords do not match.' }, { status: 400 });
  }

  try {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const userId = await dbConsumePasswordResetToken(tokenHash);
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: 'This reset link is invalid or has expired.' },
        { status: 400 }
      );
    }

    await dbUpdateUserPassword(userId, hashPassword(password));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/auth/reset-password error:', err);
    return NextResponse.json({ ok: false, error: 'Failed to reset password.' }, { status: 500 });
  }
}
