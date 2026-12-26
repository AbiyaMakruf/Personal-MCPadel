'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Loader2, Lock } from 'lucide-react';
import { useApp } from '@/context/AppContext';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const { settings } = useApp();
  const isId = settings.language === 'id';

  const [password, setPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, repeatPassword }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Failed to reset password.');
      } else {
        setDone(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] px-4 py-10 mc-net-pattern">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-xl space-y-4">
        <h1 className="font-display text-xl font-extrabold text-[var(--primary)]">
          {isId ? 'Atur Ulang Kata Sandi' : 'Reset Password'}
        </h1>

        {done ? (
          <div className="space-y-3">
            <p className="rounded-2xl bg-[var(--success-soft)] p-3.5 text-xs font-bold text-[var(--success)]">
              {isId
                ? 'Kata sandi berhasil diperbarui! Silakan login kembali.'
                : 'Your password has been updated! You can now sign in.'}
            </p>
            <Link
              href="/login"
              className="flex w-full items-center justify-center rounded-2xl bg-[var(--primary)] py-3 text-sm font-extrabold text-[#F7F2E7]"
            >
              {isId ? 'Masuk Sekarang' : 'Sign In'}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-bold text-[var(--danger)]">
                {error}
              </p>
            )}
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isId ? 'Kata sandi baru (min. 6)' : 'New password (min. 6)'}
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-4 py-3 text-sm outline-none"
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="password"
                required
                minLength={6}
                value={repeatPassword}
                onChange={(e) => setRepeatPassword(e.target.value)}
                placeholder={isId ? 'Ulangi kata sandi baru' : 'Repeat new password'}
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-4 py-3 text-sm outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3 text-sm font-extrabold text-[#F7F2E7] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isId ? 'Simpan Kata Sandi' : 'Save Password'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}
