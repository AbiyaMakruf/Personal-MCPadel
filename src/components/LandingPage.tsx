'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Globe,
  Share2,
  Sparkles,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function LandingPage() {
  const { settings, updateSettings, haptic } = useApp();
  const isId = settings.language === 'id';

  const features = [
    {
      icon: Trophy,
      title: isId ? 'Riwayat & Statistik Pribadi' : 'Personal History & Stats',
      desc: isId
        ? 'Catat setiap pertandingan yang dihubungkan host ke akunmu — lengkap dengan win rate, partner terbaik, dan tren performa.'
        : 'Track every match linked by your host — complete with win rate, best partners, and form trend.',
    },
    {
      icon: Sparkles,
      title: isId ? 'Live Scoreboard & Court Reveal' : 'Live Scoreboard & Court Reveal',
      desc: isId
        ? 'Buka link turnamen dengan animasi pembuka elegan dan pantau skor real-time dari lapangan mana pun.'
        : 'Open shared tournament links with an animated entrance and follow real-time court scores.',
    },
    {
      icon: Share2,
      title: isId ? 'Profil Player yang Bisa Dibagikan' : 'Shareable Player Profile',
      desc: isId
        ? 'Atur profil jadi publik atau privat dan bagikan link statistik padelmu ke teman atau komunitas.'
        : 'Toggle public or private visibility and share your personal padel profile link anytime.',
    },
  ];

  return (
    <div className="min-h-dvh w-full bg-[var(--bg-page)] text-[var(--text-primary)] mc-net-pattern flex flex-col">
      {/* Sticky Responsive Navbar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-warm)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.jpeg"
              alt="MC Padel"
              className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-full object-cover ring-2 ring-[var(--gold)]"
            />
            <div className="leading-tight min-w-0">
              <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight text-[var(--primary)] truncate">
                MC Padel
              </span>
              <span className="block font-script text-xs text-[var(--text-secondary)] truncate">
                {isId ? 'Komunitas Padel' : 'Padel Community'}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                haptic();
                updateSettings({ language: isId ? 'en' : 'id' });
              }}
              aria-label="Toggle language"
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--primary)]" />
              {isId ? 'ID' : 'EN'}
            </button>

            <Link
              href="/login"
              onClick={() => haptic()}
              className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 sm:px-4 py-2 text-xs font-bold text-[var(--primary)] hover:bg-[var(--bg-elevated)] transition"
            >
              {isId ? 'Masuk' : 'Login'}
            </Link>

            <Link
              href="/register"
              onClick={() => haptic()}
              className="rounded-full bg-[var(--primary)] px-3.5 sm:px-4 py-2 text-xs font-extrabold text-[#F7F2E7] shadow-xs hover:bg-[var(--primary-hover)] transition"
            >
              {isId ? 'Daftar' : 'Register'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Copy Column */}
            <div className="space-y-6 text-center lg:col-span-7 lg:text-left">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)]/50 bg-[var(--gold-soft)] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
                <UserCheck className="h-3.5 w-3.5 text-[var(--gold)]" />
                {isId ? 'Platform Komunitas Padel' : 'Padel Community Platform'}
              </span>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-extrabold leading-[1.1] tracking-tight text-[var(--primary)]">
                {isId ? (
                  <>
                    Semua Riwayat &amp; Skor{' '}
                    <span className="text-[var(--gold)]">Padelmu</span> di Satu Tempat
                  </>
                ) : (
                  <>
                    All Your <span className="text-[var(--gold)]">Padel</span> Matches &amp; Stats
                    in One Place
                  </>
                )}
              </h1>

              <p className="mx-auto max-w-xl text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] lg:mx-0">
                {isId
                  ? 'Daftar sebagai player gratis, hubungkan akunmu saat main bersama host MC Padel, lalu pantau statistik, win rate, dan riwayat pertandinganmu kapan saja.'
                  : 'Create a free player account, link your username with MC Padel hosts, and track your stats, win rate, and match history anytime.'}
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <Link
                  href="/register"
                  onClick={() => haptic()}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-6 py-3.5 text-sm font-extrabold text-[#F7F2E7] shadow-md hover:bg-[var(--primary-hover)] transition"
                >
                  {isId ? 'Daftar Gratis sebagai Player' : 'Register Free as Player'}
                  <ArrowRight className="h-4 w-4 text-[var(--gold)]" />
                </Link>
                <Link
                  href="/login"
                  onClick={() => haptic()}
                  className="inline-flex items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-3.5 text-sm font-bold text-[var(--primary)] hover:bg-[var(--bg-elevated)] transition"
                >
                  {isId ? 'Sudah Punya Akun? Masuk' : 'Already Have an Account? Login'}
                </Link>
              </div>
            </div>

            {/* Minimal Visual Preview Card */}
            <div className="mx-auto w-full max-w-sm lg:col-span-5">
              <div className="rounded-[2rem] border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-br from-[#6B1D26] via-[#4E1219] to-[#2A1215] p-4 text-[#F7F2E7]">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src="/logo.jpeg"
                      alt="MC Padel"
                      className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-[var(--gold)]"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-extrabold truncate">
                        MC Padel Player
                      </p>
                      <p className="text-[11px] text-[#D8B87E] truncate">@yourname · Public</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#45B87B]/20 px-2.5 py-0.5 text-[10px] font-extrabold text-[#7EE6AC]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#45B87B] animate-pulse" />
                    LIVE
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-3">
                    <p className="font-display text-xl font-extrabold text-[var(--primary)]">14</p>
                    <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                      {isId ? 'Sesi' : 'Sessions'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-3">
                    <p className="font-display text-xl font-extrabold text-[var(--primary)]">68%</p>
                    <p className="text-[10px] font-semibold text-[var(--text-muted)]">Win Rate</p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-3">
                    <p className="font-display text-xl font-extrabold text-[var(--gold)]">#2</p>
                    <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                      {isId ? 'Terbaik' : 'Best Rank'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-[var(--primary)]">
                      <BarChart3 className="h-3.5 w-3.5 text-[var(--gold)]" />
                      Americano · Saturday Night
                    </span>
                    <span className="text-[var(--success)]">12 - 9</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--gold)]" />
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {isId
                      ? 'Terhubung otomatis dari host turnamen ke akunmu.'
                      : 'Linked straight from your tournament host to your profile.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Minimal Feature Cards */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="grid gap-4 md:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-xs space-y-2.5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                    {f.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-warm)] bg-[var(--bg-surface)]/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-[var(--text-muted)] sm:flex-row sm:px-6 lg:px-8">
          <p>
            <strong className="text-[var(--primary)]">MC Padel</strong> &bull; Bandung Padel
            Community
          </p>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-[var(--primary)] hover:underline">
              {isId ? 'Syarat & Ketentuan' : 'Terms of Service'}
            </Link>
            <a
              href="https://www.instagram.com/mcpadelbandung"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--primary)] hover:underline"
            >
              @mcpadelbandung
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
