'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function ForgotPasswordPage() {
  const { settings } = useApp();
  const isId = settings.language === 'id';

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [mailConfigured, setMailConfigured] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Failed to send reset link.');
      } else {
        setMailConfigured(data?.mailConfigured !== false);
        setDone(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] px-4 py-10 mc-net-pattern">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-xl space-y-4">
        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isId ? 'Kembali ke Login' : 'Back to Login'}
        </Link>

        <h1 className="font-display text-xl font-extrabold text-[var(--primary)]">
          {isId ? 'Lupa Kata Sandi' : 'Forgot Password'}
        </h1>

        {done ? (
          <div className="space-y-3 rounded-2xl bg-[var(--success-soft)] p-4 text-xs text-[var(--success)] font-semibold">
            <p>
              {isId
                ? 'Jika email terdaftar, link reset kata sandi telah dikirim ke inbox Anda.'
                : 'If the email is registered, a password reset link has been sent to your inbox.'}
            </p>
            {!mailConfigured && (
              <p className="text-[11px] text-[var(--warning)]">
                {isId
                  ? 'Catatan: MAILTRAP_API_TOKEN belum dikonfigurasi di server Vercel.'
                  : 'Note: MAILTRAP_API_TOKEN is not yet configured on Vercel.'}
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-bold text-[var(--danger)]">
                {error}
              </p>
            )}
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-4 py-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3 text-sm font-extrabold text-[#F7F2E7] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isId ? 'Kirim Link Reset' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
