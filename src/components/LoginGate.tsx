'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2, Lock, LogIn, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function LoginGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, hydrated, login, settings, haptic } = useApp();
  const isId = settings.language === 'id';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!hydrated) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] mc-net-pattern">
        <div className="h-14 w-14 rounded-full border-4 border-[var(--gold)] border-t-[var(--primary)] animate-spin" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <>{children}</>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    haptic();
    setSubmitting(true);
    setError('');
    const result = await login(username, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(
        result.error ||
          (isId ? 'Username/email atau password salah.' : 'Invalid username/email or password.')
      );
    }
  };

  return (
    <div className="min-h-dvh w-full flex flex-col items-center justify-center bg-[var(--bg-page)] px-4 py-8 text-[var(--text-primary)] mc-net-pattern">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 sm:p-7 shadow-xl space-y-5 animate-mc-pop">
        <div className="text-center space-y-2">
          <img
            src="/logo.jpeg"
            alt="MC Padel"
            className="mx-auto h-20 w-20 rounded-full object-cover ring-2 ring-[var(--gold)] shadow-md"
          />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[var(--primary)]">
              MC Padel
            </h1>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {isId
              ? 'Masuk sebagai organizer untuk membuat & mengelola turnamen.'
              : 'Sign in as organizer to create & manage tournaments.'}
          </p>
        </div>

        {error && (
          <div className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--danger)] text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Username
            </label>
            <div className="relative mt-1">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                required
                autoCapitalize="none"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-4 py-3 text-sm font-medium outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Kata Sandi' : 'Password'}
            </label>
            <div className="relative mt-1">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isId ? 'Kata Sandi' : 'Password'}
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-4 py-3 text-sm font-medium outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3.5 text-sm font-extrabold text-[#F7F2E7] shadow-md hover:bg-[var(--primary-hover)] disabled:opacity-60 transition"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin text-[var(--gold)]" />
            ) : (
              <LogIn className="h-4 w-4 text-[var(--gold)]" />
            )}
            {isId ? 'Masuk' : 'Sign In'}
          </button>
        </form>

        <div className="flex flex-col items-center gap-1.5 pt-1 text-xs text-[var(--text-secondary)]">
          <p>
            {isId ? 'Belum punya akun player?' : 'New player here?'}{' '}
            <Link href="/register" className="font-bold text-[var(--primary)] hover:underline">
              {isId ? 'Daftar sekarang' : 'Register now'}
            </Link>
          </p>
          <Link href="/" className="text-[11px] font-medium text-[var(--text-muted)] hover:underline">
            {isId ? 'Kembali ke Beranda' : 'Back to Landing Page'}
          </Link>
        </div>
      </div>
    </div>
  );
}
