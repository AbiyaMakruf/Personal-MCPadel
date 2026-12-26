import { NextRequest, NextResponse } from 'next/server';
import {
  dbFindUserById,
  dbListTournamentsLinkedToPlayer,
  dbUpdateUserProfile,
  isDbConfigured,
} from '@/lib/db';
import { computePersonalPlayerSummary } from '@/lib/playerProfileStats';
import { getRequestAccountAsync } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

function sanitizeUser(user: {
  id: string;
  name: string;
  email: string;
  username: string;
  avatar_url: string | null;
  gender: string | null;
  date_of_birth: string | null;
  phone: string | null;
  bio: string | null;
  is_public: boolean;
  created_at: string;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username,
    avatarUrl: user.avatar_url,
    gender: user.gender || '',
    dateOfBirth: user.date_of_birth || '',
    phone: user.phone || '',
    bio: user.bio || '',
    isPublic: user.is_public,
    createdAt: user.created_at,
  };
}

export async function GET(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || account.role !== 'player' || !account.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }
  try {
    const user = await dbFindUserById(account.id);
    if (!user) {
      return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    }
    const tournaments = await dbListTournamentsLinkedToPlayer(user.id, user.username);
    const summary = computePersonalPlayerSummary(tournaments, user.id, user.username);
    return NextResponse.json(
      { user: sanitizeUser(user), summary },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/player/me error:', err);
    return NextResponse.json({ error: 'Failed to load player data' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || account.role !== 'player' || !account.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  let body: {
    name?: string;
    gender?: string;
    dateOfBirth?: string;
    phone?: string;
    bio?: string;
    isPublic?: boolean;
  } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (body?.name !== undefined) {
    const cleanName = body.name.trim();
    if (cleanName.length < 2 || cleanName.length > 60) {
      return NextResponse.json(
        { error: 'Display name must be between 2 and 60 characters.' },
        { status: 400 }
      );
    }
  }

  try {
    const updated = await dbUpdateUserProfile(account.id, {
      name: body?.name !== undefined ? body.name.trim() : undefined,
      gender: body?.gender !== undefined ? body.gender.trim() || null : undefined,
      dateOfBirth: body?.dateOfBirth !== undefined ? body.dateOfBirth.trim() || null : undefined,
      phone: body?.phone !== undefined ? body.phone.trim().slice(0, 30) || null : undefined,
      bio: body?.bio !== undefined ? body.bio.trim().slice(0, 200) || null : undefined,
      isPublic: body?.isPublic !== undefined ? Boolean(body.isPublic) : undefined,
    });
    if (!updated) {
      return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, user: sanitizeUser(updated) });
  } catch (err) {
    console.error('PATCH /api/player/me error:', err);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
