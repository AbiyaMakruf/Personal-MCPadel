'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Check, ChevronRight, LogOut, User } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/context/AppContext';

export default function ProfilePage() {
  const { profile, updateProfile, tournaments, logout, settings, hydrated, haptic } = useApp();
  const isId = settings.language === 'id';

  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [clubName, setClubName] = useState(profile.clubName);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    setName(profile.name);
    setUsername(profile.username);
    setClubName(profile.clubName);
  }, [hydrated, profile]);

  const totalMatches = tournaments.reduce(
    (sum, t) =>
      sum + t.rounds.reduce((rSum, r) => rSum + r.matches.filter((m) => m.finished).length, 0),
    0
  );

  const handleSaveProfile = () => {
    haptic();
    updateProfile({ name, username, clubName });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <AppShell title={isId ? 'MC Padel · Profil' : 'MC Padel · Profile'}>
      <div className="space-y-5">
        {/* Organizer Card */}
        <div className="rounded-3xl bg-gradient-to-br from-[#6B1D26] via-[#4E1219] to-[#2A1215] p-5 text-[#F7F2E7] shadow-lg border border-[var(--gold)]/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/logo.jpeg"
                alt="MC Padel"
                className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-[var(--gold)]"
              />
              <div className="min-w-0">
                <h1 className="font-display text-lg font-extrabold truncate">{profile.name}</h1>
                <p className="text-xs text-[#D8B87E] truncate">
                  @{profile.username} · {profile.clubName}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#D8B87E] px-3 py-1 text-xs font-extrabold text-[#2A1215] shrink-0">
              MC Padel
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-black/25 p-3 text-center">
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">
                {tournaments.length}
              </p>
              <p className="text-[11px] opacity-80">{isId ? 'Turnamen' : 'Tournaments'}</p>
            </div>
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">{totalMatches}</p>
              <p className="text-[11px] opacity-80">{isId ? 'Match Selesai' : 'Matches Played'}</p>
            </div>
            <div>
              <p className="font-display text-xl font-extrabold text-[#D8B87E]">19</p>
              <p className="text-[11px] opacity-80">Format</p>
            </div>
          </div>
        </div>

        <Link
          href="/profile/stats"
          onClick={() => haptic()}
          className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--gold)] bg-[var(--gold-soft)] p-4"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[#F7F2E7]">
              <BarChart3 className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-[var(--primary)]">
                {isId ? 'Statistik' : 'Statistics'}
              </span>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {isId ? 'Website, pemain & lapangan' : 'Website, players & courts'}
              </span>
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--primary)]" />
        </Link>

        {/* Profile Form */}
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <User className="h-4.5 w-4.5 text-[var(--primary)]" />
            {isId ? 'Profil Organizer' : 'Organizer Profile'}
          </h2>

          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                {isId ? 'Nama Tampilan' : 'Display Name'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Klub Utama' : 'Home Club'}
                </label>
                <input
                  type="text"
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveProfile}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
          >
            {savedNotice ? <Check className="h-4 w-4" /> : null}
            {savedNotice
              ? isId
                ? 'Profil Tersimpan!'
                : 'Profile Saved!'
              : isId
              ? 'Simpan Profil'
              : 'Save Profile'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            haptic();
            logout();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] py-3.5 text-xs font-bold text-[var(--danger)]"
        >
          <LogOut className="h-4 w-4" />
          {isId ? 'Keluar Akun Organizer' : 'Sign Out'}
        </button>
      </div>
    </AppShell>
  );
}
