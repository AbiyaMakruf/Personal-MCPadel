import { NextRequest, NextResponse } from 'next/server';
import {
  dbFindUserByUsername,
  dbListTournamentsLinkedToPlayer,
  isDbConfigured,
} from '@/lib/db';
import { computePersonalPlayerSummary } from '@/lib/playerProfileStats';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  try {
    const user = await dbFindUserByUsername(username);
    if (!user) {
      return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    }

    const tournaments = await dbListTournamentsLinkedToPlayer(user.id, user.username);
    const summary = computePersonalPlayerSummary(tournaments, user.id, user.username);

    // Instagram-style Private profile: show avatar, name, @username, bio & total sessions ONLY
    if (!user.is_public) {
      return NextResponse.json(
        {
          isPublic: false,
          profile: {
            name: user.name,
            username: user.username,
            avatarUrl: user.avatar_url,
            bio: user.bio || null,
          },
          sessionsCount: summary.totals.sessions,
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    // Strictly exclude email, phone, and date_of_birth from public response
    return NextResponse.json(
      {
        isPublic: true,
        profile: {
          name: user.name,
          username: user.username,
          avatarUrl: user.avatar_url,
          gender: user.gender || null,
          bio: user.bio || null,
          joinedAt: user.created_at,
        },
        summary,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/players/[username] error:', err);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}
