'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Sparkles, Trophy, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function PlayerHomePage() {
  const router = useRouter();
  const { currentAccount, isAuthenticated, isPlayer, hydrated, logout, settings, haptic } = useApp();
  const isId = settings.language === 'id';

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (!isPlayer) {
      router.replace('/');
    }
  }, [hydrated, isAuthenticated, isPlayer, router]);

  if (!hydrated || !currentAccount || !isPlayer) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] mc-net-pattern">
        <div className="h-12 w-12 rounded-full border-4 border-[var(--gold)] border-t-[var(--primary)] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full bg-[var(--bg-page)] text-[var(--text-primary)] mc-net-pattern px-4 py-8">
      <div className="mx-auto max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpeg"
              alt="MC Padel"
              className="h-9 w-9 rounded-full object-cover ring-2 ring-[var(--gold)]"
            />
            <span className="font-display text-lg font-extrabold text-[var(--primary)]">
              MC Padel
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              haptic();
              logout();
              router.replace('/');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold text-[var(--danger)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            {isId ? 'Keluar' : 'Logout'}
          </button>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-[#6B1D26] via-[#4E1219] to-[#2A1215] p-5 text-[#F7F2E7] shadow-lg border border-[var(--gold)]/50 space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#D8B87E]/25 ring-2 ring-[#D8B87E]">
              <User className="h-7 w-7 text-[#F3E8D2]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-extrabold truncate">
                {currentAccount.displayName}
              </h1>
              <p className="text-xs text-[#D8B87E] truncate">@{currentAccount.username}</p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[#E5D5C0]">
            {isId
              ? 'Akun player kamu sudah aktif! Sebutkan username kamu ke host MC Padel agar riwayat pertandingan dan statistik otomatis masuk ke sini.'
              : 'Your player account is active! Share your username with MC Padel hosts so your matches and stats appear here.'}
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 text-center space-y-2.5 shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
            <Trophy className="h-6 w-6" />
          </div>
          <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
            {isId ? 'Belum Ada Match Terhubung' : 'No Linked Matches Yet'}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {isId
              ? 'Fitur Riwayat Match, Statistik Pribadi, Pengaturan Profil & Link Profil Publik siap diaktifkan di Fase 2 berikutnya.'
              : 'Match History, Personal Stats, Profile Settings & Public Profile Link will activate in Phase 2.'}
          </p>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-[10px] font-extrabold uppercase text-[var(--primary)]">
            <Sparkles className="h-3 w-3 text-[var(--gold)]" />
            Fase 1 Ready
          </span>
        </div>
      </div>
    </div>
  );
}
