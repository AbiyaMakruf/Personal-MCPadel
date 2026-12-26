import { NextRequest, NextResponse } from 'next/server';
import { isReservedUsername } from '@/lib/accounts';
import { dbIsUsernameTaken, isDbConfigured } from '@/lib/db';

const USERNAME_REGEX = /^[a-z0-9._]{3,24}$/;

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('username') || '';
  const username = raw.trim().toLowerCase();

  if (!username) {
    return NextResponse.json({ available: false, reason: 'empty' });
  }
  if (!USERNAME_REGEX.test(username)) {
    return NextResponse.json({
      available: false,
      reason: 'format',
    });
  }
  if (isReservedUsername(username)) {
    return NextResponse.json({
      available: false,
      reason: 'reserved',
    });
  }

  if (!isDbConfigured()) {
    return NextResponse.json({ available: true });
  }

  try {
    const taken = await dbIsUsernameTaken(username);
    return NextResponse.json(
      { available: !taken, reason: taken ? 'taken' : undefined },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/auth/check-username error:', err);
    return NextResponse.json(
      { available: false, reason: 'error' },
      { status: 500 }
    );
  }
}
