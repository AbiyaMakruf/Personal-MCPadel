'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  MapPin,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import PlayerShell from '@/components/PlayerShell';
import { useApp } from '@/context/AppContext';
import type { PersonalPlayerSummary } from '@/lib/playerProfileStats';

function Accordion({
  title,
  icon: Icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 p-4 text-left"
      >
        <span className="flex items-center gap-2 font-display text-sm font-bold text-[var(--text-primary)]">
          <Icon className="h-4 w-4 text-[var(--primary)]" />
          {title}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && (
        <div className="border-t border-[var(--border-warm)] p-4 space-y-2.5">{children}</div>
      )}
    </section>
  );
}

export default function PlayerStatsPage() {
  const { settings } = useApp();
  const isId = settings.language === 'id';
  const [summary, setSummary] = useState<PersonalPlayerSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/player/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.summary) setSummary(d.summary);
      })
      .finally(() => setLoading(false));
  }, []);

  const totals = summary?.totals;

  return (
    <PlayerShell title={isId ? 'Statistik Saya' : 'My Statistics'}>
      <div className="space-y-3.5">
        {/* Compact Overview Card */}
        <div className="grid grid-cols-2 gap-2.5 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs text-center">
          <div className="rounded-2xl bg-[var(--bg-surface-soft)] p-3">
            <p className="font-display text-2xl font-extrabold text-[var(--primary)]">
              {totals?.winRate ?? 0}%
            </p>
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">Win Rate</p>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface-soft)] p-3">
            <p className="font-display text-2xl font-extrabold text-[var(--gold)]">
              {totals?.bestRank ? `#${totals.bestRank}` : '-'}
            </p>
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">
              {isId ? 'Peringkat Terbaik' : 'Best Rank'}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface-soft)] p-3">
            <p className="font-display text-xl font-extrabold text-[var(--primary)]">
              {totals?.wins ?? 0}-{totals?.losses ?? 0}-{totals?.ties ?? 0}
            </p>
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">W - L - T</p>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface-soft)] p-3">
            <p className="font-display text-xl font-extrabold text-[var(--primary)]">
              {totals?.totalPoints ?? 0}
            </p>
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">
              {isId ? 'Total Poin' : 'Total Points'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="h-28 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse" />
        ) : (
          <>
            <Accordion
              title={isId ? 'Tren 5 Sesi Terakhir' : '5-Session Form Trend'}
              icon={Activity}
            >
              {summary && summary.formTrend.length > 0 ? (
                <div className="space-y-2">
                  {summary.formTrend.map((f) => (
                    <div key={f.tournamentId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{f.label}</span>
                        <span className="text-[var(--primary)]">
                          {f.winRate}% ({f.wins}W-{f.losses}L)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--gold)]"
                          style={{ width: `${Math.max(4, f.winRate)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Belum ada data tren sesi.' : 'No session trend data yet.'}
                </p>
              )}
            </Accordion>

            <Accordion title={isId ? 'Partner Terbaik' : 'Best Partners'} icon={Users}>
              {summary && summary.partners.length > 0 ? (
                <div className="space-y-2">
                  {summary.partners.map((p) => (
                    <div
                      key={p.name}
                      className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-soft)] px-3 py-2 text-xs"
                    >
                      <span className="font-bold truncate">{p.name}</span>
                      <span className="text-[var(--primary)] font-semibold shrink-0">
                        {p.winRate}% · {p.wins}W/{p.matches}M
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Belum ada data partner.' : 'No partner data yet.'}
                </p>
              )}
            </Accordion>

            <Accordion title={isId ? 'Lawan Terberat' : 'Toughest Rivals'} icon={Swords}>
              {summary && summary.rivals.length > 0 ? (
                <div className="space-y-2">
                  {summary.rivals.map((r) => (
                    <div
                      key={r.name}
                      className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-soft)] px-3 py-2 text-xs"
                    >
                      <span className="font-bold truncate">{r.name}</span>
                      <span className="text-[var(--text-secondary)] font-semibold shrink-0">
                        {r.wins}W - {r.losses}L
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Belum ada data lawan.' : 'No rival data yet.'}
                </p>
              )}
            </Accordion>

            <Accordion title={isId ? 'Format Turnamen' : 'Formats Played'} icon={Trophy}>
              {summary && summary.formats.length > 0 ? (
                <div className="space-y-2">
                  {summary.formats.map((f) => (
                    <div
                      key={f.formatName}
                      className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-soft)] px-3 py-2 text-xs"
                    >
                      <span className="font-bold">{f.formatName}</span>
                      <span className="font-extrabold text-[var(--primary)]">
                        {f.count} {isId ? 'sesi' : 'sessions'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Belum ada format dimainkan.' : 'No formats played yet.'}
                </p>
              )}
            </Accordion>

            <Accordion title={isId ? 'Venue Favorit' : 'Favorite Venues'} icon={MapPin}>
              {summary && summary.venues.length > 0 ? (
                <div className="space-y-2">
                  {summary.venues.map((v) => (
                    <div
                      key={v.venue}
                      className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-soft)] px-3 py-2 text-xs"
                    >
                      <span className="font-bold truncate">{v.venue}</span>
                      <span className="font-extrabold text-[var(--primary)] shrink-0">
                        {v.count}x
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Belum ada data venue.' : 'No venue data yet.'}
                </p>
              )}
            </Accordion>
          </>
        )}
      </div>
    </PlayerShell>
  );
}
