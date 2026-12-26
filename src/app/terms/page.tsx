'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function TermsPage() {
  const { settings } = useApp();
  const isId = settings.language === 'id';

  return (
    <main className="min-h-dvh w-full bg-[var(--bg-page)] px-4 py-10 text-[var(--text-primary)] mc-net-pattern">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isId ? 'Kembali ke Beranda' : 'Back to Home'}
        </Link>

        <div className="space-y-1">
          <h1 className="font-display text-2xl font-extrabold text-[var(--primary)]">
            {isId ? 'Syarat & Ketentuan Layanan (ToS)' : 'Terms of Service'}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            MC Padel Community &bull; mcpadel.my.id
          </p>
        </div>

        <div className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          <section className="space-y-1">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              {isId ? '1. Penggunaan Akun' : '1. Account Usage'}
            </h2>
            <p>
              {isId
                ? 'Akun player digunakan untuk menyimpan riwayat pertandingan, statistik pribadi, dan profil komunitas MC Padel. Mohon gunakan informasi yang akurat dan jaga kerahasiaan kata sandi Anda.'
                : 'Player accounts store your match history, personal statistics, and MC Padel community profile. Please provide accurate information and keep your password secure.'}
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              {isId ? '2. Privasi & Akses Data Admin' : '2. Privacy & Administrator Access'}
            </h2>
            <p>
              {isId
                ? 'Anda dapat memilih apakah profil Anda bersifat Publik atau Privat. Pada mode Privat, foto profil, nama, @username, bio, dan jumlah total sesi tetap dapat dilihat, sementara statistik detail & riwayat pertandingan disembunyikan. Data tambahan seperti email, nomor handphone, gender, dan tanggal lahir tidak pernah ditampilkan ke publik, namun dapat diakses secara terbatas oleh Administrator MC Padel untuk keperluan statistik demografi komunitas dan operasional.'
                : 'You can choose Public or Private profile visibility. On Private profiles, only your avatar, name, @username, bio, and total session count remain visible, while detailed statistics and match history are hidden. Personal details such as email, phone number, gender, and date of birth are never shown publicly, but may be accessed by MC Padel Administrators solely for community demographic statistics and operations.'}
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              {isId ? '3. Penghubungan Riwayat Pertandingan' : '3. Match History Linking'}
            </h2>
            <p>
              {isId
                ? 'Host turnamen dapat menautkan nama peserta pada turnamen ke username Anda. Anda memiliki kontrol penuh untuk menolak atau menghapus tautan pertandingan yang tidak sesuai.'
                : 'Tournament hosts may link participant names to your username. You retain full control to reject or remove any match link you do not recognize.'}
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              {isId ? '4. Pemberitahuan & Komunikasi' : '4. Notifications & Communications'}
            </h2>
            <p>
              {isId
                ? 'Email dan notifikasi dalam aplikasi dapat digunakan untuk informasi keamanan akun, tautan pertandingan baru, serta pengumuman penting dari komunitas MC Padel.'
                : 'Your email and in-app notifications may be used for account security, newly linked matches, and important MC Padel community announcements.'}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
