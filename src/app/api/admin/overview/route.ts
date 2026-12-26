import { NextRequest, NextResponse } from 'next/server';
import { ALL_OWNER_ACCOUNTS, getTournamentOwner } from '@/lib/accounts';
import { dbListAllPlayers, dbListTournaments, isDbConfigured } from '@/lib/db';
import { getRequestAccountAsync } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || account.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({
      players: [],
      owners: Array.from(ALL_OWNER_ACCOUNTS),
      totalPlayers: 0,
      totalTournaments: 0,
      ownerCounts: {},
    });
  }
  try {
    const [players, tournaments] = await Promise.all([
      dbListAllPlayers(),
      dbListTournaments(),
    ]);
    const ownerSet = new Set<string>(ALL_OWNER_ACCOUNTS);
    const ownerCounts: Record<string, number> = {};
    for (const acc of ALL_OWNER_ACCOUNTS) ownerCounts[acc] = 0;
    for (const t of tournaments) {
      const o = getTournamentOwner(t);
      ownerSet.add(o);
      ownerCounts[o] = (ownerCounts[o] || 0) + 1;
    }
    const owners = Array.from(ownerSet).sort((a, b) => (ownerCounts[b] || 0) - (ownerCounts[a] || 0));
    return NextResponse.json(
      {
        players,
        owners,
        totalPlayers: players.length,
        totalTournaments: tournaments.length,
        ownerCounts,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/admin/overview error:', err);
    return NextResponse.json({ error: 'Failed to load admin overview' }, { status: 500 });
  }
}
