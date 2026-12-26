'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Calendar,
  ExternalLink,
  Lock,
  MapPin,
  Trophy,
  Users,
} from 'lucide-react';
import AvatarLightbox from '@/components/AvatarLightbox';
import type { PersonalPlayerSummary } from '@/lib/playerProfileStats';

interface PublicProfileResponse {
  isPublic: boolean;
  sessionsCount?: number;
  profile: {
    name: string;
    username: string;
    avatarUrl: string | null;
    gender?: string | null;
    bio: string | null;
    joinedAt?: string;
  };
  summary?: PersonalPlayerSummary;
}

export default function PublicPlayerProfilePage() {
  const params = useParams<{ username: string }>();
  const [data, setData] = useState<PublicProfileResponse | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAvatar, setShowAvatar] = useState(false);

  useEffect(() => {
    fetch(`/api/players/${encodeURIComponent(params.username)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (res.ok) setData(await res.json());
      })
      .finally(() => setLoading(false));
  }, [params.username]);

  return (
    <main className="min-h-dvh w-full bg-[var(--bg-page)] px-4 py-8 text-[var(--text-primary)] mc-net-pattern">
      <div className="mx-auto max-w-md space-y-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <img
            src="/logo.jpeg"
            alt="MC Padel"
            className="h-9 w-9 rounded-full object-cover ring-2 ring-[var(--gold)]"
          />
          <span className="font-display text-lg font-extrabold text-[var(--primary)]">
            MC Padel
          </span>
        </Link>

        {loading ? (
          <div className="h-44 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse" />
        ) : notFound ? (
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-8 text-center space-y-2 shadow-xs">
            <h1 className="font-display text-xl font-extrabold text-[var(--primary)]">
              Player Not Found
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              We couldn&apos;t find a player profile for @{params.username}.
            </p>
          </div>
        ) : data?.profile ? (
          <>
            {/* Header Card (shown for BOTH Public and Private — Instagram style) */}
            <div className="rounded-3xl bg-gradient-to-br from-[#6B1D26] via-[#4E1219] to-[#2A1215] p-5 text-[#F7F2E7] shadow-lg border border-[var(--gold)]/50 space-y-3">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowAvatar(true)}
                  aria-label="Preview profile picture"
                  className="shrink-0 rounded-full hover:opacity-90 transition focus:outline-none"
                >
                  {data.profile.avatarUrl ? (
                    <img
                      src={data.profile.avatarUrl}
                      alt={data.profile.name}
                      className="h-16 w-16 rounded-full object-cover ring-2 ring-[#D8B87E]"
                    />
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#D8B87E]/25 font-display text-2xl font-extrabold text-[#F3E8D2] ring-2 ring-[#D8B87E]">
                      {data.profile.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </button>
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-extrabold truncate">
                    {data.profile.name}
                  </h1>
                  <p className="text-xs text-[#D8B87E] truncate">@{data.profile.username}</p>
                </div>
              </div>
              {data.profile.bio && (
                <p className="text-xs leading-relaxed text-[#E5D5C0]">{data.profile.bio}</p>
              )}

              {data.isPublic && data.summary ? (
                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-black/25 p-3 text-center">
                  <div>
                    <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                      {data.summary.totals.sessions}
                    </p>
                    <p className="text-[10px] opacity-80">Sessions</p>
                  </div>
                  <div>
                    <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                      {data.summary.totals.winRate}%
                    </p>
                    <p className="text-[10px] opacity-80">Win Rate</p>
                  </div>
                  <div>
                    <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                      {data.summary.totals.bestRank ? `#${data.summary.totals.bestRank}` : '-'}
                    </p>
                    <p className="text-[10px] opacity-80">Best Rank</p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-black/25 p-3 text-center">
                  <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                    {data.sessionsCount ?? 0}
                  </p>
                  <p className="text-[10px] opacity-80">Total Sessions</p>
                </div>
              )}
            </div>

            {!data.isPublic ? (
              <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-7 text-center space-y-2.5 shadow-xs">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--gold-soft)] text-[var(--primary)]">
                  <Lock className="h-5 w-5" />
                </div>
                <h2 className="font-display text-base font-extrabold text-[var(--primary)]">
                  This Account is Private
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Detailed statistics and match history are hidden by the player.
                </p>
              </div>
            ) : data.summary ? (
              <>
                {data.summary.partners[0] && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-4 py-3 text-xs shadow-xs">
                    <span className="inline-flex items-center gap-2 font-bold text-[var(--primary)]">
                      <Users className="h-4 w-4 text-[var(--gold)]" />
                      Top Partner: {data.summary.partners[0].name}
                    </span>
                    <span className="font-extrabold text-[var(--text-secondary)]">
                      {data.summary.partners[0].winRate}% ({data.summary.partners[0].wins}W)
                    </span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-[var(--primary)]">
                    <Trophy className="h-4 w-4 text-[var(--gold)]" />
                    Recent Match History
                  </h2>

                  {data.summary.sessions.length === 0 ? (
                    <p className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 text-center text-xs text-[var(--text-muted)]">
                      No matches linked yet.
                    </p>
                  ) : (
                    data.summary.sessions.slice(0, 10).map((s) => (
                      <div
                        key={`${s.tournamentId}-${s.participantId}`}
                        className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3.5 shadow-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold truncate">
                            {s.tournamentName}
                          </span>
                          <span className="font-display text-sm font-extrabold text-[var(--primary)] shrink-0">
                            #{s.rank}/{s.totalParticipants}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-[var(--gold)]" />
                              {new Date(s.date).toLocaleDateString('en-US', {
                                day: 'numeric',
                                month: 'short',
                              })}
                            </span>
                            {s.location && (
                              <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span className="truncate">{s.location}</span>
                              </span>
                            )}
                          </span>
                          <Link
                            href={`/live/${s.tournamentId}`}
                            className="inline-flex items-center gap-1 font-bold text-[var(--primary)]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Live
                          </Link>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : null}
          </>
        ) : null}
      </div>

      {showAvatar && data?.profile && (
        <AvatarLightbox
          src={data.profile.avatarUrl}
          name={data.profile.name}
          username={data.profile.username}
          onClose={() => setShowAvatar(false)}
        />
      )}
    </main>
  );
}
