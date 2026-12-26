import { NextRequest, NextResponse } from 'next/server';
import { dbListRegisteredPlayers, isDbConfigured } from '@/lib/db';
import { getRequestAccountAsync } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || (account.role !== 'organizer' && account.role !== 'admin')) {
    return NextResponse.json(
      { error: 'Only authorized hosts and admins can search registered players.' },
      { status: 403 }
    );
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ players: [] });
  }
  try {
    const q = req.nextUrl.searchParams.get('q') || '';
    const players = await dbListRegisteredPlayers(q, 8);
    return NextResponse.json(
      { players },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/players/search error:', err);
    return NextResponse.json({ players: [], error: 'Failed to search players' }, { status: 500 });
  }
}
