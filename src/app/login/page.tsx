'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, LogIn, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isPlayer, isAdmin, hydrated, settings, haptic } = useApp();
  const isId = settings.language === 'id';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!hydrated || !isAuthenticated) return;
    if (isPlayer) router.replace('/player');
    else if (isAdmin) router.replace('/admin');
  }, [hydrated, isAuthenticated, isPlayer, isAdmin, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    haptic();
    setError('');
    setSubmitting(true);
    const res = await login(identifier, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(
        res.error ||
          (isId ? 'Username/email atau password salah.' : 'Invalid username/email or password.')
      );
      return;
    }
    router.replace(
      res.account?.role === 'player'
        ? '/player'
        : res.account?.role === 'admin'
        ? '/admin'
        : '/'
    );
  };

  return (
    <main className="min-h-dvh w-full flex flex-col items-center justify-center bg-[var(--bg-page)] px-4 py-10 text-[var(--text-primary)] mc-net-pattern">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 sm:p-7 shadow-xl space-y-5 animate-mc-pop">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isId ? 'Beranda' : 'Home'}
          </Link>
        </div>

        <div className="text-center space-y-2">
          <img
            src="/logo.jpeg"
            alt="MC Padel"
            className="mx-auto h-16 w-16 rounded-full object-cover ring-2 ring-[var(--gold)] shadow-sm"
          />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[var(--primary)]">
              {isId ? 'Masuk ke MC Padel' : 'Sign In to MC Padel'}
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {isId
                ? 'Masuk menggunakan username atau email kamu.'
                : 'Sign in with your username or email.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--danger)] text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Username atau Email' : 'Username or Email'}
            </label>
            <div className="relative mt-1">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                required
                autoCapitalize="none"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={isId ? 'mis. abiyamf atau email' : 'e.g. abiyamf or email'}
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
                type={showPass ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isId ? 'Kata Sandi' : 'Password'}
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-10 py-3 text-sm font-medium outline-none focus:border-[var(--primary)]"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--primary)]"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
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

        <div className="flex flex-col items-center gap-1.5 text-center text-xs text-[var(--text-secondary)]">
          <Link href="/forgot-password" className="text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--primary)] hover:underline">
            {isId ? 'Lupa kata sandi?' : 'Forgot password?'}
          </Link>
          <p>
            {isId ? 'Belum punya akun?' : "Don't have an account?"}{' '}
            <Link href="/register" className="font-bold text-[var(--primary)] hover:underline">
              {isId ? 'Daftar sebagai Player' : 'Register as Player'}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
