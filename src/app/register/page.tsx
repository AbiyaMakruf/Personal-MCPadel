'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { AccountInfo } from '@/lib/accounts';

type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'reserved' | 'format' | 'error';

export default function RegisterPage() {
  const router = useRouter();
  const { setSessionAccount, isAuthenticated, isPlayer, hydrated, settings, haptic } = useApp();
  const isId = settings.language === 'id';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [tosAccepted, setTosAccepted] = useState(false);
  const [showTosModal, setShowTosModal] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!hydrated || !isAuthenticated) return;
    router.replace(isPlayer ? '/player' : '/');
  }, [hydrated, isAuthenticated, isPlayer, router]);

  useEffect(() => {
    const clean = username.trim().toLowerCase();
    if (!clean) {
      setUsernameStatus('idle');
      return;
    }
    if (!/^[a-z0-9._]{3,24}$/.test(clean)) {
      setUsernameStatus('format');
      return;
    }

    setUsernameStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/auth/check-username?username=${encodeURIComponent(clean)}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (data.available) setUsernameStatus('available');
        else if (data.reason === 'reserved') setUsernameStatus('reserved');
        else if (data.reason === 'format') setUsernameStatus('format');
        else if (data.reason === 'taken') setUsernameStatus('taken');
        else setUsernameStatus('error');
      } catch {
        setUsernameStatus('error');
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    haptic();
    setError('');

    if (usernameStatus !== 'available') {
      setError(
        isId
          ? 'Pastikan username tersedia dan sesuai format.'
          : 'Please choose an available, valid username.'
      );
      return;
    }
    if (password.length < 6) {
      setError(isId ? 'Kata sandi minimal 6 karakter.' : 'Password must be at least 6 characters.');
      return;
    }
    if (password !== repeatPassword) {
      setError(isId ? 'Konfirmasi kata sandi tidak cocok.' : 'Passwords do not match.');
      return;
    }
    if (!tosAccepted) {
      setError(
        isId
          ? 'Silakan setujui Syarat & Ketentuan terlebih dahulu.'
          : 'Please accept the Terms of Service first.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          username,
          password,
          repeatPassword,
          role: 'player',
          tosAccepted,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.account) {
        setError(data?.error || (isId ? 'Registrasi gagal.' : 'Registration failed.'));
        setSubmitting(false);
        return;
      }
      setSessionAccount(data.account as AccountInfo);
      router.replace('/player');
    } catch {
      setError(isId ? 'Gagal terhubung ke server.' : 'Failed to reach server.');
      setSubmitting(false);
    }
  };

  const statusText: Record<UsernameStatus, { text: string; cls: string } | null> = {
    idle: null,
    checking: {
      text: isId ? 'Mengecek username...' : 'Checking availability...',
      cls: 'text-[var(--text-muted)]',
    },
    available: {
      text: isId ? 'Username tersedia!' : 'Username is available!',
      cls: 'text-[var(--success)]',
    },
    taken: {
      text: isId ? 'Username sudah digunakan.' : 'Username is already taken.',
      cls: 'text-[var(--danger)]',
    },
    reserved: {
      text: isId ? 'Username ini tidak bisa dipakai.' : 'This username is reserved.',
      cls: 'text-[var(--danger)]',
    },
    format: {
      text: isId
        ? '3–24 karakter: huruf kecil, angka, titik, atau underscore.'
        : '3–24 chars: lowercase letters, numbers, dot, or underscore.',
      cls: 'text-[var(--warning)]',
    },
    error: {
      text: isId ? 'Gagal mengecek username.' : 'Could not verify username.',
      cls: 'text-[var(--danger)]',
    },
  };

  const activeStatus = statusText[usernameStatus];

  return (
    <main className="min-h-dvh w-full flex flex-col items-center justify-center bg-[var(--bg-page)] px-4 py-8 text-[var(--text-primary)] mc-net-pattern">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 sm:p-7 shadow-xl space-y-5 animate-mc-pop">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isId ? 'Beranda' : 'Home'}
          </Link>
          <span className="font-script text-sm text-[var(--text-secondary)]">MC Padel</span>
        </div>

        <div className="text-center space-y-1.5">
          <img
            src="/logo.jpeg"
            alt="MC Padel"
            className="mx-auto h-14 w-14 rounded-full object-cover ring-2 ring-[var(--gold)]"
          />
          <h1 className="font-display text-2xl font-extrabold text-[var(--primary)]">
            {isId ? 'Daftar Akun' : 'Create Account'}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {isId
              ? 'Simpan riwayat pertandingan & statistik padelmu.'
              : 'Save your match history & personal padel stats.'}
          </p>
        </div>

        {/* Role Selector: Player active, Host disabled */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col items-center gap-1 rounded-2xl border-2 border-[var(--primary)] bg-[var(--primary-soft)]/55 p-3 text-center">
            <UserCheck className="h-5 w-5 text-[var(--primary)]" />
            <span className="text-xs font-extrabold text-[var(--primary)]">Player</span>
            <span className="text-[10px] font-medium text-[var(--text-secondary)]">
              {isId ? 'Aktif · Gratis' : 'Active · Free'}
            </span>
          </div>

          <button
            type="button"
            disabled
            aria-disabled="true"
            className="relative flex flex-col items-center gap-1 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] p-3 text-center opacity-60 cursor-not-allowed"
          >
            <span className="absolute -top-2 right-2 rounded-full bg-[var(--gold-soft)] border border-[var(--gold)]/60 px-2 py-0.5 text-[9px] font-extrabold uppercase text-[var(--primary)]">
              Soon
            </span>
            <Lock className="h-5 w-5 text-[var(--text-muted)]" />
            <span className="text-xs font-extrabold text-[var(--text-muted)]">Host</span>
            <span className="text-[10px] font-medium text-[var(--text-muted)]">
              {isId ? 'Segera hadir' : 'Coming soon'}
            </span>
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--danger)] text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Nama Lengkap' : 'Full Name'}
            </label>
            <div className="relative mt-1">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isId ? 'mis. Abiya Makruf' : 'e.g. Abiya Makruf'}
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-4 py-2.5 text-sm font-medium outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Email
            </label>
            <div className="relative mt-1">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="email"
                required
                autoCapitalize="none"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-4 py-2.5 text-sm font-medium outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Username
            </label>
            <div className="relative mt-1">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--text-muted)]">
                @
              </span>
              <input
                type="text"
                required
                autoCapitalize="none"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                placeholder="abiyamf"
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-8 pr-10 py-2.5 text-sm font-medium outline-none focus:border-[var(--primary)]"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {usernameStatus === 'checking' && (
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--text-muted)]" />
                )}
                {usernameStatus === 'available' && (
                  <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                )}
                {(usernameStatus === 'taken' ||
                  usernameStatus === 'reserved' ||
                  usernameStatus === 'format') && (
                  <XCircle className="h-4 w-4 text-[var(--danger)]" />
                )}
              </span>
            </div>
            {activeStatus && (
              <p className={`mt-1 text-[11px] font-semibold ${activeStatus.cls}`}>
                {activeStatus.text}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Password
              </label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 char"
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-9 pr-9 py-2.5 text-sm font-medium outline-none focus:border-[var(--primary)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label="Toggle password"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Ulangi Password' : 'Repeat Password'}
              </label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={repeatPassword}
                  onChange={(e) => setRepeatPassword(e.target.value)}
                  placeholder={isId ? 'Ulangi' : 'Repeat'}
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-9 pr-3 py-2.5 text-sm font-medium outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>
          </div>

          {/* Terms of Service */}
          <label className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={tosAccepted}
              onChange={(e) => setTosAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[var(--primary)]"
            />
            <span className="leading-relaxed">
              {isId ? 'Saya menyetujui ' : 'I agree to the '}
              <button
                type="button"
                onClick={() => setShowTosModal(true)}
                className="font-bold text-[var(--primary)] underline"
              >
                {isId ? 'Syarat & Ketentuan (ToS)' : 'Terms of Service (ToS)'}
              </button>
              {isId
                ? ' MC Padel termasuk pengelolaan data profil & riwayat pertandingan.'
                : ' of MC Padel including profile and match history storage.'}
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3.5 text-sm font-extrabold text-[#F7F2E7] shadow-md hover:bg-[var(--primary-hover)] disabled:opacity-60 transition"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin text-[var(--gold)]" />}
            {isId ? 'Daftar Sekarang' : 'Create Player Account'}
          </button>
        </form>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          {isId ? 'Sudah punya akun?' : 'Already have an account?'}{' '}
          <Link href="/login" className="font-bold text-[var(--primary)] hover:underline">
            {isId ? 'Masuk' : 'Login'}
          </Link>
        </p>
      </div>

      {/* Inline ToS Modal */}
      {showTosModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3 animate-mc-pop">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[var(--primary)]">
                {isId ? 'Syarat & Ketentuan' : 'Terms of Service'}
              </h2>
              <button
                type="button"
                onClick={() => setShowTosModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <p>
                {isId
                  ? '1. Data Akun: Nama, email, dan username digunakan untuk identifikasi akun player serta penghubungan riwayat pertandingan oleh host komunitas.'
                  : '1. Account Data: Your name, email, and username are used to identify your player account and link tournament match history.'}
              </p>
              <p>
                {isId
                  ? '2. Privasi & Akses Admin: Anda dapat mengatur profil sebagai Public atau Private (di mode Private hanya foto, nama, bio & total sesi yang tampil). Email, nomor handphone, gender, dan tanggal lahir tidak pernah ditampilkan ke publik, namun dapat diakses oleh Administrator MC Padel untuk statistik komunitas & operasional.'
                  : '2. Privacy & Admin Access: You can set Public or Private visibility (Private shows avatar, name, bio & total sessions only). Email, phone, gender, and date of birth are never public, but may be viewed by MC Padel Administrators for community statistics & operations.'}
              </p>
              <p>
                {isId
                  ? '3. Riwayat Match: Anda berhak menghapus atau menolak tautan pertandingan yang salah dikaitkan ke akun Anda.'
                  : '3. Match Links: You may reject or remove any tournament match mistakenly linked to your account.'}
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <Link
                href="/terms"
                target="_blank"
                className="flex-1 rounded-2xl border border-[var(--border-warm)] py-2.5 text-center text-xs font-bold text-[var(--text-primary)]"
              >
                {isId ? 'Buka Halaman Penuh' : 'Full Page'}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setTosAccepted(true);
                  setShowTosModal(false);
                }}
                className="flex-1 rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-extrabold text-[#F7F2E7]"
              >
                {isId ? 'Saya Setuju' : 'I Agree'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
