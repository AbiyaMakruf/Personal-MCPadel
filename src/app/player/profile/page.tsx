'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Settings,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import AvatarLightbox from '@/components/AvatarLightbox';
import PlayerShell from '@/components/PlayerShell';
import { useApp } from '@/context/AppContext';
import { usePlayerData } from '@/context/PlayerDataContext';

export default function PlayerProfilePage() {
  const router = useRouter();
  const { settings, updateSettings, logout, haptic } = useApp();
  const { user: profile, loading, setUserLocal } = usePlayerData();
  const isId = settings.language === 'id';

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deletingAvatar, setDeletingAvatar] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [openDetails, setOpenDetails] = useState(false);
  const [openPrefs, setOpenPrefs] = useState(false);
  const [showAvatarLightbox, setShowAvatarLightbox] = useState(false);
  const [error, setError] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');

  useEffect(() => {
    if (!profile) return;
    setName(profile.name || '');
    setGender(profile.gender || '');
    setDateOfBirth(profile.dateOfBirth || '');
    setPhone(profile.phone || '');
    setBio(profile.bio || '');
  }, [profile]);

  const handleToggleVisibility = async () => {
    if (!profile) return;
    haptic();
    const nextPublic = !profile.isPublic;
    setUserLocal({ ...profile, isPublic: nextPublic });
    const res = await fetch('/api/player/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublic: nextPublic }),
    });
    if (!res.ok) {
      setUserLocal({ ...profile, isPublic: !nextPublic });
    }
  };

  const handleCopyShareLink = async () => {
    if (!profile) return;
    haptic();
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://mcpadel.my.id';
    const url = `${origin}/p/${profile.username}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !profile) return;
    setUploadingAvatar(true);
    setError('');
    setAvatarNotice('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/player/avatar', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.avatarUrl) {
        setUserLocal({ ...profile, avatarUrl: data.avatarUrl });
        setAvatarNotice(
          isId ? 'Foto profil berhasil diperbarui!' : 'Profile picture updated!'
        );
        window.setTimeout(() => setAvatarNotice(''), 2500);
      } else {
        setError(data?.error || (isId ? 'Gagal upload foto.' : 'Avatar upload failed.'));
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleDeleteAvatar = async () => {
    if (!profile?.avatarUrl) return;
    haptic();
    setDeletingAvatar(true);
    setError('');
    setAvatarNotice('');
    try {
      const res = await fetch('/api/player/avatar', { method: 'DELETE' });
      if (res.ok) {
        setUserLocal({ ...profile, avatarUrl: null });
        setAvatarNotice(
          isId ? 'Foto profil berhasil dihapus.' : 'Profile picture removed.'
        );
        window.setTimeout(() => setAvatarNotice(''), 2500);
      } else {
        setError(isId ? 'Gagal menghapus foto profil.' : 'Failed to remove avatar.');
      }
    } finally {
      setDeletingAvatar(false);
    }
  };

  const handleSaveDetails = async () => {
    haptic();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/player/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, gender, dateOfBirth, phone, bio }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.user) {
        setUserLocal(data.user);
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 1800);
      } else {
        setError(data?.error || (isId ? 'Gagal menyimpan profil.' : 'Failed to save profile.'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <PlayerShell title={isId ? 'Profil Player' : 'Player Profile'}>
      {loading && !profile ? (
        <div className="h-36 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse" />
      ) : profile ? (
        <div className="space-y-3.5">
          {/* Player Card */}
          <div className="rounded-3xl bg-gradient-to-br from-[#6B1D26] via-[#4E1219] to-[#2A1215] p-5 text-[#F7F2E7] shadow-lg border border-[var(--gold)]/50">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowAvatarLightbox(true)}
                  aria-label="Preview profile picture"
                  className="shrink-0 rounded-full hover:opacity-90 transition focus:outline-none"
                >
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="h-14 w-14 rounded-full object-cover ring-2 ring-[#D8B87E]"
                    />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#D8B87E]/25 font-display text-xl font-extrabold text-[#F3E8D2] ring-2 ring-[#D8B87E]">
                      {profile.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </button>
                <div className="min-w-0">
                  <h1 className="font-display text-lg font-extrabold truncate">{profile.name}</h1>
                  <p className="text-xs text-[#D8B87E] truncate">@{profile.username}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#D8B87E] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#2A1215] shrink-0">
                {profile.isPublic ? (
                  <>
                    <Globe className="h-3 w-3" /> Public
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" /> Private
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Visibility & Share Link Card */}
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                  {isId ? 'Profil Publik' : 'Public Profile'}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {profile.isPublic
                    ? isId
                      ? 'Statistik & riwayat terlihat via link (email/HP tetap tersembunyi).'
                      : 'Stats & history visible via link (email/phone always hidden).'
                    : isId
                    ? 'Hanya foto, nama, bio & total sesi yang tampil.'
                    : 'Only avatar, name, bio & total sessions are visible.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={profile.isPublic}
                onClick={handleToggleVisibility}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                  profile.isPublic ? 'bg-[var(--primary)]' : 'bg-[var(--bg-elevated)]'
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                    profile.isPublic ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--gold)]/60 bg-[var(--gold-soft)] py-2.5 text-xs font-bold text-[var(--primary)]"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                    {isId ? 'Disalin!' : 'Copied!'}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {isId ? 'Salin Link' : 'Copy Link'}
                  </>
                )}
              </button>
              <Link
                href={`/p/${profile.username}`}
                onClick={() => haptic()}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2.5 text-xs font-bold text-[var(--text-primary)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {isId ? 'Lihat Profil' : 'Preview'}
              </Link>
            </div>
          </div>

          {/* Accordion 1: Profile Settings (collapsed by default) */}
          <section className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
            <button
              type="button"
              onClick={() => setOpenDetails((o) => !o)}
              className="flex w-full items-center justify-between gap-2 p-4 text-left"
            >
              <span className="flex items-center gap-2 font-display text-sm font-bold">
                <User className="h-4 w-4 text-[var(--primary)]" />
                {isId ? 'Pengaturan Profil' : 'Profile Settings'}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
                  openDetails ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDetails && (
              <div className="border-t border-[var(--border-warm)] p-4 space-y-3.5">
                {error && (
                  <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-[11px] font-bold text-[var(--danger)]">
                    {error}
                  </p>
                )}
                {avatarNotice && (
                  <p className="rounded-xl bg-[var(--success-soft)] px-3 py-2 text-[11px] font-bold text-[var(--success)]">
                    {avatarNotice}
                  </p>
                )}

                {/* Avatar Preview + Upload / Delete */}
                <div className="flex items-center gap-3.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3">
                  <button
                    type="button"
                    onClick={() => setShowAvatarLightbox(true)}
                    aria-label="Preview avatar"
                    className="relative shrink-0 rounded-full hover:opacity-90 transition focus:outline-none"
                  >
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.name}
                        className="h-16 w-16 rounded-full object-cover ring-2 ring-[var(--gold)]"
                      />
                    ) : (
                      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--primary-soft)] font-display text-xl font-extrabold text-[var(--primary)] ring-2 ring-[var(--gold)]">
                        {profile.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    {(uploadingAvatar || deletingAvatar) && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </span>
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      {isId
                        ? 'Foto profil (JPEG/PNG/WebP, maks. 2 MB)'
                        : 'Profile photo (JPEG/PNG/WebP, max 2 MB)'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 py-1.5 text-[11px] font-bold text-[#F7F2E7] hover:bg-[var(--primary-hover)] transition">
                        <Camera className="h-3.5 w-3.5 text-[var(--gold)]" />
                        {profile.avatarUrl
                          ? isId
                            ? 'Ganti Foto'
                            : 'Change'
                          : isId
                          ? 'Upload Foto'
                          : 'Upload'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingAvatar || deletingAvatar}
                          onChange={handleAvatarUpload}
                          className="hidden"
                        />
                      </label>

                      {profile.avatarUrl && (
                        <button
                          type="button"
                          disabled={deletingAvatar || uploadingAvatar}
                          onClick={handleDeleteAvatar}
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--danger)] disabled:opacity-60"
                        >
                          <Trash2 className="h-3 w-3" />
                          {isId ? 'Hapus' : 'Remove'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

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
                      Gender
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                    >
                      <option value="">{isId ? 'Pilih...' : 'Select...'}</option>
                      <option value="male">{isId ? 'Laki-laki' : 'Male'}</option>
                      <option value="female">{isId ? 'Perempuan' : 'Female'}</option>
                      <option value="other">{isId ? 'Lainnya' : 'Other'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                      {isId ? 'Tanggal Lahir' : 'Date of Birth'}
                    </label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'No. Handphone' : 'Phone Number'}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    Bio
                  </label>
                  <textarea
                    rows={2}
                    maxLength={200}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder={isId ? 'Sedikit tentang gaya main padelmu...' : 'Your padel style...'}
                    className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDetails}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-extrabold text-[#F7F2E7] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : savedNotice ? (
                    <Check className="h-4 w-4" />
                  ) : null}
                  {savedNotice
                    ? isId
                      ? 'Tersimpan!'
                      : 'Saved!'
                    : isId
                    ? 'Simpan Perubahan'
                    : 'Save Changes'}
                </button>
              </div>
            )}
          </section>

          {/* Accordion 2: Preferences (collapsed by default) */}
          <section className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
            <button
              type="button"
              onClick={() => setOpenPrefs((o) => !o)}
              className="flex w-full items-center justify-between gap-2 p-4 text-left"
            >
              <span className="flex items-center gap-2 font-display text-sm font-bold">
                <Settings className="h-4 w-4 text-[var(--primary)]" />
                {isId ? 'Preferensi Aplikasi' : 'App Preferences'}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
                  openPrefs ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openPrefs && (
              <div className="border-t border-[var(--border-warm)] p-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      updateSettings({ language: isId ? 'en' : 'id' });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2.5 text-xs font-bold"
                  >
                    <Globe className="h-3.5 w-3.5 text-[var(--primary)]" />
                    {isId ? 'Bahasa: ID' : 'Language: EN'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2.5 text-xs font-bold"
                  >
                    {settings.theme === 'dark' ? (
                      <>
                        <Sun className="h-3.5 w-3.5 text-[var(--gold)]" /> Light
                      </>
                    ) : (
                      <>
                        <Moon className="h-3.5 w-3.5 text-[var(--primary)]" /> Dark
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Always-Visible Logout Button */}
          <button
            type="button"
            onClick={() => {
              haptic();
              logout();
              router.replace('/');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-3xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] py-3.5 text-xs font-extrabold text-[var(--danger)] shadow-xs hover:brightness-95 transition"
          >
            <LogOut className="h-4 w-4" />
            {isId ? 'Keluar Akun' : 'Logout'}
          </button>
        </div>
      ) : null}

      {showAvatarLightbox && profile && (
        <AvatarLightbox
          src={profile.avatarUrl}
          name={profile.name}
          username={profile.username}
          onClose={() => setShowAvatarLightbox(false)}
        />
      )}
    </PlayerShell>
  );
}
