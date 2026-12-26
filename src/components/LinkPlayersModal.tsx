'use client';

import React, { useEffect, useState } from 'react';
import { Link2, Loader2, Search, Sparkles, UserCheck, X } from 'lucide-react';
import { Participant, Tournament } from '@/types/tournament';

interface PlayerSearchHit {
  id: string;
  username: string;
  name: string;
  avatar_url: string | null;
}

interface LinkPlayersModalProps {
  tournament: Tournament;
  ownerId: string;
  isId: boolean;
  onSaveLinks: (updatedParticipants: Participant[]) => void;
  onClose: () => void;
}

export default function LinkPlayersModal({
  tournament,
  ownerId,
  isId,
  onSaveLinks,
  onClose,
}: LinkPlayersModalProps) {
  const [draft, setDraft] = useState<Participant[]>(() =>
    tournament.participants.map((p) => ({ ...p }))
  );
  const [savedMap, setSavedMap] = useState<
    Record<string, { linkedUsername: string; linkedUserId: string }>
  >({});
  const [loadingMap, setLoadingMap] = useState(true);
  const [activeSearchId, setActiveSearchId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<PlayerSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoMsg, setAutoMsg] = useState('');

  useEffect(() => {
    fetch(`/api/host/player-links?owner=${encodeURIComponent(ownerId)}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.links) setSavedMap(d.links);
      })
      .catch(() => {})
      .finally(() => setLoadingMap(false));
  }, [ownerId]);

  useEffect(() => {
    if (!activeSearchId) {
      setResults([]);
      return;
    }
    const q = searchQuery.trim();
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/players/search?q=${encodeURIComponent(q)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          setResults(Array.isArray(data?.players) ? data.players : []);
        }
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [activeSearchId, searchQuery]);

  const handleLink = (participantId: string, hit: PlayerSearchHit) => {
    setDraft((prev) =>
      prev.map((p) =>
        p.id === participantId
          ? { ...p, linkedUsername: hit.username, linkedUserId: hit.id }
          : p
      )
    );
    setActiveSearchId(null);
    setSearchQuery('');
    setResults([]);
  };

  const handleUnlink = (participantId: string) => {
    setDraft((prev) =>
      prev.map((p) => {
        if (p.id !== participantId) return p;
        const copy = { ...p };
        delete copy.linkedUsername;
        delete copy.linkedUserId;
        return copy;
      })
    );
  };

  const handleAutoMatch = () => {
    let matchedCount = 0;
    const next = draft.map((p) => {
      if (p.linkedUsername && p.linkedUserId) return p;
      const saved = savedMap[p.name.trim().toLowerCase()];
      if (!saved) return p;
      matchedCount += 1;
      return {
        ...p,
        linkedUsername: saved.linkedUsername,
        linkedUserId: saved.linkedUserId,
      };
    });
    setDraft(next);
    setAutoMsg(
      matchedCount > 0
        ? isId
          ? `${matchedCount} peserta otomatis dicocokkan dari riwayat link.`
          : `Auto-matched ${matchedCount} participant(s) from saved links.`
        : isId
        ? 'Tidak ada kecocokan baru dari riwayat link.'
        : 'No new saved matches found.'
    );
    window.setTimeout(() => setAutoMsg(''), 3000);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Save newly linked mappings to host_player_links for future Reclub auto-link
      const linksToRemember = draft
        .filter((p) => p.linkedUsername && p.linkedUserId)
        .map((p) => ({
          name: p.name,
          linkedUsername: p.linkedUsername!,
          linkedUserId: p.linkedUserId!,
        }));

      if (linksToRemember.length > 0) {
        await fetch('/api/host/player-links', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ownerId, links: linksToRemember }),
        }).catch(() => {});
      }

      // Auto-notify newly linked players
      const prevLinked = new Set(
        tournament.participants
          .filter((p) => p.linkedUserId)
          .map((p) => `${p.id}:${p.linkedUserId}`)
      );
      const newlyLinked = draft
        .filter((p) => p.linkedUserId && p.linkedUsername && !prevLinked.has(`${p.id}:${p.linkedUserId}`))
        .map((p) => ({ userId: p.linkedUserId!, username: p.linkedUsername! }));

      if (newlyLinked.length > 0) {
        fetch('/api/notifications/match-linked', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            recipients: newlyLinked,
          }),
        }).catch(() => {});
      }

      onSaveLinks(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const linkedCount = draft.filter((p) => Boolean(p.linkedUsername)).length;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
      <div className="flex w-full max-w-md max-h-[88dvh] flex-col rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl animate-mc-pop overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-warm)] px-5 py-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--primary)]">
              <Link2 className="h-4.5 w-4.5 text-[var(--gold)]" />
              {isId ? 'Hubungkan Akun Player' : 'Link Player Accounts'}
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              {linkedCount}/{draft.length}{' '}
              {isId ? 'peserta terhubung · berlaku untuk turnamen aktif & selesai' : 'linked · works on active & past tournaments'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Auto-Match Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-5 py-2.5">
          <span className="text-[11px] text-[var(--text-secondary)]">
            {isId
              ? 'Ketik 1–2 huruf untuk cari @username player.'
              : 'Type to search registered @usernames.'}
          </span>
          <button
            type="button"
            disabled={loadingMap}
            onClick={handleAutoMatch}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--gold-soft)] border border-[var(--gold)]/60 px-2.5 py-1 text-[11px] font-bold text-[var(--primary)] hover:brightness-95 disabled:opacity-60"
          >
            <Sparkles className="h-3 w-3 text-[var(--gold)]" />
            Auto-Match
          </button>
        </div>

        {autoMsg && (
          <div className="bg-[var(--success-soft)] px-5 py-2 text-[11px] font-semibold text-[var(--success)]">
            {autoMsg}
          </div>
        )}

        {/* Participant List */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2.5">
          {draft.map((p) => {
            const isSearchingThis = activeSearchId === p.id;
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                      {p.name}
                    </p>
                  </div>

                  {p.linkedUsername ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--success)]">
                        <UserCheck className="h-3 w-3" />@{p.linkedUsername}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUnlink(p.id)}
                        aria-label={`Unlink ${p.name}`}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] transition"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (isSearchingThis) {
                          setActiveSearchId(null);
                          setSearchQuery('');
                        } else {
                          setActiveSearchId(p.id);
                          setSearchQuery(p.name.split(' ')[0] || '');
                        }
                      }}
                      className="shrink-0 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      {isSearchingThis
                        ? isId
                          ? 'Tutup'
                          : 'Close'
                        : isId
                        ? '+ Hubungkan'
                        : '+ Link'}
                    </button>
                  )}
                </div>

                {isSearchingThis && !p.linkedUsername && (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        autoFocus
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={isId ? 'Cari nama atau @username...' : 'Search name or @username...'}
                        className="w-full rounded-xl border border-[var(--primary)]/50 bg-[var(--bg-surface)] pl-8 pr-8 py-2 text-xs font-medium outline-none"
                      />
                      {searching && (
                        <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-[var(--text-muted)]" />
                      )}
                    </div>

                    {results.length > 0 ? (
                      <div className="max-h-40 overflow-y-auto rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] divide-y divide-[var(--border-warm)]/60">
                        {results.map((hit) => (
                          <button
                            key={hit.id}
                            type="button"
                            onClick={() => handleLink(p.id, hit)}
                            className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--gold-soft)]/50 transition"
                          >
                            {hit.avatar_url ? (
                              <img
                                src={hit.avatar_url}
                                alt={hit.name}
                                className="h-7 w-7 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[11px] font-extrabold text-[var(--primary)]">
                                {hit.name.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-bold text-[var(--text-primary)] truncate">
                                {hit.name}
                              </span>
                              <span className="block text-[10px] font-semibold text-[var(--primary)] truncate">
                                @{hit.username}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : !searching ? (
                      <p className="px-1 text-[11px] text-[var(--text-muted)]">
                        {isId
                          ? 'Tidak ada akun player yang cocok.'
                          : 'No matching registered players.'}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border-warm)] bg-[var(--bg-surface)] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-[var(--border-warm)] py-2.5 text-xs font-bold text-[var(--text-secondary)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-extrabold text-[#F7F2E7] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isId ? 'Simpan Tautan' : 'Save Links'}
          </button>
        </div>
      </div>
    </div>
  );
}
