'use client';

import React, { useState } from 'react';
import { Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { AttendanceStatus, Participant, Tournament } from '@/types/tournament';
import { getFormatDef, uid } from '@/lib/matchmaker';
import { useApp } from '@/context/AppContext';

interface ManageParticipantsModalProps {
  tournament: Tournament;
  onClose: () => void;
  onApplyChanges: (participants: Participant[], courts: string[], logMessage: string) => void;
}

export default function ManageParticipantsModal({
  tournament,
  onClose,
  onApplyChanges,
}: ManageParticipantsModalProps) {
  const { haptic, settings } = useApp();
  const isId = settings.language === 'id';
  const [tab, setTab] = useState<'players' | 'courts'>('players');
  const [participants, setParticipants] = useState<Participant[]>(tournament.participants);
  const [courts, setCourts] = useState<string[]>(tournament.courts);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newCourtName, setNewCourtName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  let lastScoredIdx = -1;
  const scoredPlayerIds = new Set<string>();
  tournament.rounds.forEach((r, idx) => {
    if (r.matches.some((m) => m.finished || m.scoreA > 0 || m.scoreB > 0)) {
      lastScoredIdx = idx;
      r.matches.forEach((m) => {
        if (m.finished || m.scoreA > 0 || m.scoreB > 0) {
          [...m.sideA, ...m.sideB].forEach((id) => scoredPlayerIds.add(id));
        }
      });
    }
  });
  const formatDef = getFormatDef(tournament.format);
  const minRequiredPlayers = formatDef.minParticipants;
  const scoredRoundsCount = lastScoredIdx + 1;
  const nextRoundNum = scoredRoundsCount + 1;
  const initialInactiveIds = new Set(
    tournament.participants.filter((p) => p.attendance === 'inactive').map((p) => p.id)
  );
  const defaultLateArrivalStatus: AttendanceStatus = tournament.settings.reduceMatchesForLatePlayers
    ? 'late'
    : 'active';

  const addPlayer = () => {
    if (!newPlayerName.trim()) return;
    haptic();
    const added: Participant = {
      id: uid('p'),
      name: newPlayerName.trim(),
      attendance: scoredRoundsCount > 0 ? defaultLateArrivalStatus : 'active',
      joinedAtRound: scoredRoundsCount > 0 ? nextRoundNum : 1,
    };
    setParticipants([...participants, added]);
    setNewPlayerName('');
  };

  const saveEditName = (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    haptic();
    setParticipants(participants.map((p) => (p.id === id ? { ...p, name: trimmed } : p)));
    setEditingId(null);
    setEditingName('');
  };

  const deleteParticipant = (id: string) => {
    if (participants.length <= minRequiredPlayers) return;
    haptic();
    setParticipants(participants.filter((p) => p.id !== id));
    setConfirmDeleteId(null);
    if (editingId === id) {
      setEditingId(null);
      setEditingName('');
    }
  };

  const setPrimaryStatus = (id: string, group: 'active' | 'inactive') => {
    haptic();
    setParticipants(
      participants.map((p) => {
        if (p.id !== id) return p;
        const wasInactiveOrLeft =
          p.attendance === 'inactive' || p.attendance === 'left' || initialInactiveIds.has(p.id);
        if (group === 'active') {
          const nextAtt: AttendanceStatus = p.attendance === 'late' ? 'late' : 'active';
          const nextJoined =
            scoredRoundsCount > 0 && wasInactiveOrLeft
              ? p.joinedAtRound && p.joinedAtRound > 1
                ? p.joinedAtRound
                : nextRoundNum
              : p.joinedAtRound;
          return {
            ...p,
            attendance: nextAtt,
            joinedAtRound: nextJoined,
            leftAtRound: undefined,
          };
        }
        // Switching to Inactive defaults to Not Arrived ('inactive') if currently active
        if (p.attendance === 'active' || p.attendance === 'late') {
          return {
            ...p,
            attendance: 'inactive',
            leftAtRound: undefined,
          };
        }
        return p;
      })
    );
  };

  const setAttendance = (id: string, attendance: AttendanceStatus) => {
    haptic();
    setParticipants(
      participants.map((p) => {
        if (p.id !== id) return p;
        const wasInactive =
          p.attendance === 'inactive' || p.attendance === 'left' || initialInactiveIds.has(p.id);
        if (scoredRoundsCount > 0 && wasInactive && (attendance === 'active' || attendance === 'late')) {
          return {
            ...p,
            attendance,
            joinedAtRound: p.joinedAtRound && p.joinedAtRound > 1 ? p.joinedAtRound : nextRoundNum,
            leftAtRound: undefined,
          };
        }
        if (attendance === 'left') {
          return {
            ...p,
            attendance: 'left',
            leftAtRound: p.leftAtRound ?? nextRoundNum,
          };
        }
        if (attendance === 'inactive') {
          return {
            ...p,
            attendance: 'inactive',
            leftAtRound: undefined,
          };
        }
        return { ...p, attendance, leftAtRound: undefined };
      })
    );
  };

  const addCourt = () => {
    haptic();
    const name = newCourtName.trim() || `Court ${courts.length + 1}`;
    setCourts([...courts, name]);
    setNewCourtName('');
  };

  const handleSave = () => {
    haptic();
    onApplyChanges(
      participants,
      courts,
      `Updated participants (${participants.length}) & courts (${courts.length}) mid-tournament.`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl animate-mc-pop">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-warm)] bg-[var(--bg-surface)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--primary)]" />
            <h2 className="font-display text-lg font-bold">
              {isId ? 'Kelola Pemain & Lapangan' : 'Manage Players & Courts'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Helper Banner */}
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--gold-soft)]/50 px-3.5 py-2.5 text-xs font-semibold text-[var(--primary)]">
            <Users className="h-4 w-4 shrink-0 text-[var(--primary)]" />
            <span>
              {isId
                ? 'Tambah pemain di tengah sesi, perbarui kehadiran & atur lapangan kapan saja.'
                : 'Add players mid-tournament, update attendance & manage courts anytime.'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-elevated)] p-1">
            <button
              type="button"
              onClick={() => setTab('players')}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === 'players'
                  ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {isId ? 'Pemain' : 'Players'} ({participants.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('courts')}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === 'courts'
                  ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {isId ? 'Lapangan' : 'Courts'} ({courts.length})
            </button>
          </div>

          {tab === 'players' ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={isId ? 'Tambah pemain di tengah sesi...' : 'Add player mid-tournament...'}
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
                  className="flex-1 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={addPlayer}
                  className="flex items-center gap-1 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-bold text-[#F7F2E7]"
                >
                  <Plus className="h-4 w-4" />
                  {isId ? 'Tambah' : 'Add'}
                </button>
              </div>

              <div className="max-h-[44dvh] overflow-y-auto space-y-2.5">
                {participants.map((p) => {
                  const isActiveGroup = p.attendance === 'active' || p.attendance === 'late';
                  const isInactiveGroup = p.attendance === 'inactive' || p.attendance === 'left';
                  const isLateArrival =
                    scoredRoundsCount > 0 &&
                    (initialInactiveIds.has(p.id) || (p.joinedAtRound ?? 1) > 1);
                  const hasJoinBadge = (p.joinedAtRound ?? 1) > 1 && p.attendance !== 'inactive';
                  const hasLeftBadge = p.attendance === 'left';
                  const hasNotArrivedBadge = p.attendance === 'inactive';
                  const hasLateRotationBadge = p.attendance === 'late';
                  const hasAnyBadge =
                    hasJoinBadge || hasLeftBadge || hasNotArrivedBadge || hasLateRotationBadge;

                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold truncate">{p.name}</p>
                            <button
                              type="button"
                              onClick={() => {
                                haptic();
                                setConfirmDeleteId(null);
                                setEditingId(p.id);
                                setEditingName(p.name);
                              }}
                              aria-label={isId ? `Ubah nama ${p.name}` : `Edit ${p.name}`}
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--primary)]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={participants.length <= minRequiredPlayers}
                              onClick={() => {
                                haptic();
                                setEditingId(null);
                                setConfirmDeleteId(confirmDeleteId === p.id ? null : p.id);
                              }}
                              aria-label={isId ? `Hapus ${p.name}` : `Delete ${p.name}`}
                              title={
                                participants.length <= minRequiredPlayers
                                  ? isId
                                    ? `Minimal ${minRequiredPlayers} peserta`
                                    : `Minimum ${minRequiredPlayers} participants`
                                  : isId
                                  ? `Hapus ${p.name}`
                                  : `Delete ${p.name}`
                              }
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>

                          {hasAnyBadge && (
                            <div className="flex flex-wrap items-center gap-1">
                              {hasJoinBadge && (
                                <span className="inline-flex items-center rounded-full border border-[var(--gold)]/60 bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                                  {isId ? 'Masuk' : 'Join'} R#{p.joinedAtRound || nextRoundNum}
                                </span>
                              )}
                              {hasLateRotationBadge && (
                                <span className="inline-flex items-center rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--warning)]">
                                  {isId ? 'Rotasi Normal' : 'Late Rotation'}
                                </span>
                              )}
                              {hasNotArrivedBadge && (
                                <span className="inline-flex items-center rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                                  {isId ? 'Belum Datang' : 'Not Arrived'}
                                </span>
                              )}
                              {hasLeftBadge && (
                                <span className="inline-flex items-center rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--danger)]">
                                  {p.leftAtRound
                                    ? `${isId ? 'Keluar' : 'Left'} R#${p.leftAtRound}`
                                    : isId
                                    ? 'Keluar'
                                    : 'Left'}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 2 Primary Attendance Buttons: Active / Inactive */}
                        <div className="inline-flex shrink-0 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-0.5 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => setPrimaryStatus(p.id, 'active')}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                              isActiveGroup
                                ? 'bg-[var(--success)] text-white shadow-2xs'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {isId ? 'Aktif' : 'Active'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrimaryStatus(p.id, 'inactive')}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                              isInactiveGroup
                                ? 'bg-[var(--danger)] text-white shadow-2xs'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {isId ? 'Inaktif' : 'Inactive'}
                          </button>
                        </div>
                      </div>

                      {confirmDeleteId === p.id && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-2.5 py-2 text-[11px]">
                          <span className="font-semibold text-[var(--danger)]">
                            {scoredPlayerIds.has(p.id)
                              ? isId
                                ? `${p.name} sudah punya skor. Hapus permanen?`
                                : `${p.name} has scored matches. Delete permanently?`
                              : isId
                              ? `Hapus ${p.name}?`
                              : `Delete ${p.name}?`}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2 py-1 font-bold text-[var(--text-primary)]"
                            >
                              {isId ? 'Batal' : 'Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteParticipant(p.id)}
                              className="rounded-lg bg-[var(--danger)] px-2 py-1 font-bold text-white"
                            >
                              {isId ? 'Ya, Hapus' : 'Yes, Delete'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Sub-options when Inactive: Not Arrived / Left Early */}
                      {isInactiveGroup && (
                        <div className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-2.5 space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            {isId ? 'Alasan Inaktif:' : 'Inactive Reason:'}
                          </p>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAttendance(p.id, 'inactive')}
                              className={`rounded-xl border px-2.5 py-2 text-left transition ${
                                p.attendance === 'inactive'
                                  ? 'border-[var(--primary)] bg-[var(--gold-soft)]/55'
                                  : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                              }`}
                            >
                              <p className="text-[11px] font-extrabold text-[var(--primary)]">
                                {isId ? 'Belum Datang' : 'Not Arrived'}
                              </p>
                              <p className="text-[10px] leading-tight text-[var(--text-secondary)]">
                                {isId
                                  ? 'Belum hadir / telat datang ke lapangan.'
                                  : 'Has not arrived yet or running late.'}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => setAttendance(p.id, 'left')}
                              className={`rounded-xl border px-2.5 py-2 text-left transition ${
                                p.attendance === 'left'
                                  ? 'border-[var(--danger)] bg-[var(--danger-soft)]/70'
                                  : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                              }`}
                            >
                              <p className="text-[11px] font-extrabold text-[var(--danger)]">
                                {isId ? 'Pergi (Left)' : 'Left Early'}
                              </p>
                              <p className="text-[10px] leading-tight text-[var(--text-secondary)]">
                                {isId
                                  ? `Pulang lebih awal (R#${p.leftAtRound || nextRoundNum}), skor tetap di klasemen.`
                                  : `Left session (R#${p.leftAtRound || nextRoundNum}), kept on leaderboard.`}
                              </p>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Sub-options when Active (late arrival): Catch Up Games vs Late Normal Rotation */}
                      {isLateArrival && isActiveGroup && (
                          <div className="rounded-xl border border-[var(--gold)]/50 bg-[var(--bg-surface)] p-2.5 space-y-1.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
                              {isId
                                ? `Mode Pemain Baru Hadir (Ronde #${p.joinedAtRound || nextRoundNum}):`
                                : `Late Arrival Mode (Round #${p.joinedAtRound || nextRoundNum}):`}
                            </p>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => setAttendance(p.id, 'active')}
                                className={`rounded-xl border px-2 py-1.5 text-left transition ${
                                  p.attendance === 'active'
                                    ? 'border-[var(--success)] bg-[var(--success-soft)]/60'
                                    : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                                }`}
                              >
                                <p className="text-[11px] font-extrabold text-[var(--primary)]">
                                  {isId ? 'Kejar Jumlah Game' : 'Catch Up Games'}
                                </p>
                                <p className="text-[10px] leading-tight text-[var(--text-secondary)]">
                                  {isId
                                    ? 'Prioritas main terus hingga game sama dengan yang lain.'
                                    : 'Prioritized to play consecutive rounds until games match others.'}
                                </p>
                              </button>
                              <button
                                type="button"
                                onClick={() => setAttendance(p.id, 'late')}
                                className={`rounded-xl border px-2 py-1.5 text-left transition ${
                                  p.attendance === 'late'
                                    ? 'border-[var(--warning)] bg-[var(--gold-soft)]/60'
                                    : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                                }`}
                              >
                                <p className="text-[11px] font-extrabold text-[var(--primary)]">
                                  {isId ? 'Telat (Rotasi Normal)' : 'Late (Normal Rotation)'}
                                </p>
                                <p className="text-[10px] leading-tight text-[var(--text-secondary)]">
                                  {isId
                                    ? 'Ikut rotasi biasa, jumlah game tidak dipaksa menyamai.'
                                    : 'Joins normal rotation without forcing equal game count.'}
                                </p>
                              </button>
                            </div>
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={`Court ${courts.length + 1}`}
                  value={newCourtName}
                  onChange={(e) => setNewCourtName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addCourt()}
                  className="flex-1 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={addCourt}
                  className="flex items-center gap-1 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-bold text-[#F7F2E7]"
                >
                  <Plus className="h-4 w-4" />
                  {isId ? 'Tambah' : 'Add Court'}
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2">
                {courts.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2"
                  >
                    <input
                      type="text"
                      value={c}
                      onChange={(e) =>
                        setCourts(courts.map((item, i) => (i === idx ? e.target.value : item)))
                      }
                      className="flex-1 bg-transparent text-sm font-semibold outline-none"
                    />
                    {courts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCourts(courts.filter((_, i) => i !== idx))}
                        className="text-[var(--danger)] p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="w-full rounded-2xl bg-[var(--primary)] py-3.5 text-sm font-extrabold text-[#F7F2E7] hover:bg-[var(--primary-hover)]"
          >
            {isId ? 'Simpan Perubahan' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Mobile-friendly Rename Participant Popup */}
      {editingId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isId ? 'Ubah Nama Peserta' : 'Rename Participant'}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4 animate-mc-pop">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold">
                {isId ? 'Ubah Nama Peserta' : 'Rename Participant'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setEditingName('');
                }}
                aria-label={isId ? 'Tutup' : 'Close'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative">
              <input
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveEditName(editingId);
                  if (e.key === 'Escape') {
                    setEditingId(null);
                    setEditingName('');
                  }
                }}
                placeholder={isId ? 'Masukkan nama baru...' : 'Enter new name...'}
                autoFocus
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3 pr-11 text-base font-semibold outline-none focus:border-[var(--primary)]"
              />
              {editingName && (
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    setEditingName('');
                  }}
                  aria-label={isId ? 'Kosongkan nama' : 'Clear name'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setEditingName('');
                }}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!editingName.trim()}
                onClick={() => saveEditName(editingId)}
                className="rounded-xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7] disabled:opacity-40"
              >
                {isId ? 'Simpan Nama' : 'Save Name'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
