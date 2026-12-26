import { NextRequest, NextResponse } from 'next/server';
import {
  dbListAllPlayers,
  dbListTournamentsLinkedToPlayer,
  isDbConfigured,
} from '@/lib/db';
import { isMailtrapConfigured, sendMailtrapEmail } from '@/lib/mail';
import { computePersonalPlayerSummary } from '@/lib/playerProfileStats';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const auth = req.headers.get('authorization');
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  if (!isDbConfigured() || !isMailtrapConfigured()) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: !isDbConfigured() ? 'no_db' : 'mailtrap_not_configured',
    });
  }

  try {
    const players = await dbListAllPlayers();
    let sent = 0;

    for (const p of players) {
      const tournaments = await dbListTournamentsLinkedToPlayer(p.id, p.username);
      if (tournaments.length === 0) continue;
      const summary = computePersonalPlayerSummary(tournaments, p.id, p.username);
      const { sessions, matches, winRate, totalPoints } = summary.totals;

      const res = await sendMailtrapEmail({
        to: p.email,
        toName: p.name,
        subject: `Your MC Padel Weekly Stats — ${winRate}% Win Rate`,
        text: `Hi ${p.name} (@${p.username}),\n\nHere is your MC Padel recap:\n- Sessions: ${sessions}\n- Matches: ${matches}\n- Win Rate: ${winRate}%\n- Total Points: ${totalPoints}\n\nView full stats: https://mcpadel.my.id/player/stats`,
        html: `<p>Hi <strong>${p.name}</strong> (@${p.username}),</p><p>Here is your latest MC Padel summary:</p><ul><li>Sessions: <strong>${sessions}</strong></li><li>Matches: <strong>${matches}</strong></li><li>Win Rate: <strong>${winRate}%</strong></li><li>Total Points: <strong>${totalPoints}</strong></li></ul><p><a href="https://mcpadel.my.id/player/stats" style="display:inline-block;padding:10px 20px;background:#6B1D26;color:#F7F2E7;border-radius:10px;text-decoration:none;font-weight:bold;">Open My Stats</a></p>`,
      });
      if (res.sent) sent += 1;
    }

    return NextResponse.json({ ok: true, totalPlayers: players.length, sent });
  } catch (err) {
    console.error('Cron player-digest error:', err);
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 500 });
  }
}
