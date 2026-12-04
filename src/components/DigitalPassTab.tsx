import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  Wifi,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { CHECKPOINTS } from '../data/initialData';
import type {
  AccessVerificationResult,
  Checkpoint,
  PassUser,
} from '../types';

interface DigitalPassTabProps {
  users: PassUser[];
  selectedUserId: string;
  onSelectUser: (userId: string) => void;
  now: number;
  selectedCheckpoint: Checkpoint;
  onCheckpointChange: (checkpoint: Checkpoint) => void;
  onSimulateNfcTap: (
    userId: string,
    checkpoint: Checkpoint
  ) => Promise<AccessVerificationResult>;
  onResetVisitorTimer: () => Promise<void>;
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return '00:00:00 (Expired)';
  const totalSeconds = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export default function DigitalPassTab({
  users,
  selectedUserId,
  onSelectUser,
  now,
  selectedCheckpoint,
  onCheckpointChange,
  onSimulateNfcTap,
  onResetVisitorTimer,
}: DigitalPassTabProps) {
  const [nfcFeedback, setNfcFeedback] = useState<AccessVerificationResult | null>(null);
  const [nfcBusy, setNfcBusy] = useState(false);

  const user = users.find((u) => u.id === selectedUserId) || users[0];
  if (!user) return null;

  const remainingMs = user.expiresAt - now;
  const isExpired = remainingMs <= 0;

  const qrPayload = JSON.stringify({
    userId: user.id,
    name: user.name,
    role: user.role,
    allowedZones: user.allowedZones,
  });

  const handleNfcClick = async () => {
    setNfcBusy(true);
    try {
      const result = await onSimulateNfcTap(user.id, selectedCheckpoint);
      setNfcFeedback(result);
    } finally {
      setNfcBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* User Switcher Bar */}
      <section className="rounded-2xl border border-slate-800 bg-[#121A26] p-5">
        <label
          htmlFor="user-switcher"
          className="block text-sm font-semibold text-slate-200 mb-2.5"
        >
          Active Pass Profile
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            id="user-switcher"
            value={user.id}
            onChange={(e) => {
              onSelectUser(e.target.value);
              setNfcFeedback(null);
            }}
            className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#0B111A] px-4 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.dropdownLabel}
              </option>
            ))}
          </select>

          {user.id === 'USR-1002' && !user.revoked && (
            <button
              type="button"
              onClick={() => {
                void onResetVisitorTimer();
                setNfcFeedback(null);
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reset 2m Timer
            </button>
          )}
        </div>
      </section>

      {/* Digital Pass Credential Card */}
      <section className="rounded-2xl border border-slate-800 bg-[#121A26] p-6 sm:p-8">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {user.name}
            </h2>
            <p className="mt-1.5 text-sm text-slate-400 flex flex-wrap items-center gap-2">
              <span className="font-semibold text-sky-400">{user.role}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300">{user.id}</span>
              <span aria-hidden="true">·</span>
              <span>{user.department}</span>
            </p>
          </div>

          {user.revoked ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-300 whitespace-nowrap">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Pass Revoked
            </div>
          ) : isExpired ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-300 whitespace-nowrap">
              <Clock className="w-4 h-4 shrink-0" />
              Pass Expired
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 whitespace-nowrap">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Active Credential
            </div>
          )}
        </div>

        {/* Two-Column Credential Body */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Scannable QR Code */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="rounded-2xl bg-white p-4 shadow-lg">
              <QRCodeSVG
                value={qrPayload}
                size={224}
                level="M"
                bgColor="#ffffff"
                fgColor="#0b111a"
              />
            </div>
            <p className="mt-3 text-center font-mono text-xs text-slate-400 max-w-xs">
              {user.id} · {user.allowedZones.join(', ')}
            </p>
          </div>

          {/* Timer, Zones & NFC Control */}
          <div className="lg:col-span-7 divide-y divide-slate-800/80">
            {/* Live Countdown Timer */}
            <div className="pb-5">
              <p className="text-xs font-medium text-slate-400">
                Pass Expiration Countdown
              </p>
              <p
                className={`mt-1.5 font-mono tabular-nums text-3xl sm:text-4xl font-bold tracking-tight ${
                  user.revoked || isExpired
                    ? 'text-rose-400'
                    : remainingMs < 30000
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {user.revoked ? 'REVOKED' : formatRemaining(remainingMs)}
              </p>
            </div>

            {/* Allowed Access Zones */}
            <div className="py-5">
              <p className="text-xs font-medium text-slate-400 mb-2">
                Allowed Access Zones
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm font-semibold text-slate-100">
                {user.allowedZones.map((zone, idx) => (
                  <span key={zone} className="inline-flex items-center gap-3">
                    <span>{zone}</span>
                    {idx < user.allowedZones.length - 1 && (
                      <span className="text-slate-600" aria-hidden="true">
                        /
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            {/* Simulate NFC Tap */}
            <div className="pt-5 space-y-3">
              <label
                htmlFor="nfc-checkpoint"
                className="block text-xs font-medium text-slate-400"
              >
                Target Reader for NFC Tap
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  id="nfc-checkpoint"
                  value={selectedCheckpoint}
                  onChange={(e) =>
                    onCheckpointChange(e.target.value as Checkpoint)
                  }
                  className="sm:flex-1 min-h-[44px] rounded-xl border border-slate-700 bg-[#0B111A] px-3.5 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
                >
                  {CHECKPOINTS.map((cp) => (
                    <option key={cp} value={cp}>
                      {cp}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={nfcBusy}
                  onClick={() => void handleNfcClick()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 active:scale-[0.98] disabled:opacity-60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 whitespace-nowrap shrink-0"
                >
                  <Wifi className="w-4 h-4 rotate-90" />
                  {nfcBusy ? 'Verifying...' : 'Simulate NFC Tap'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Instant NFC Result Banner */}
        {nfcFeedback && (
          <div
            role="alert"
            className={`mt-6 rounded-2xl p-5 border-2 ${
              nfcFeedback.granted
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-red-600 border-red-400 text-white'
            }`}
          >
            <div className="flex items-start gap-3">
              {nfcFeedback.granted ? (
                <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-6 h-6 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-base font-extrabold tracking-tight">
                  {nfcFeedback.granted ? 'ACCESS GRANTED' : 'ACCESS DENIED'} —{' '}
                  {nfcFeedback.checkpoint}
                </p>
                <p className="text-sm opacity-95 mt-0.5">{nfcFeedback.reason}</p>
              </div>
            </div>

            {nfcFeedback.triggeredAlerts.length > 0 && (
              <div className="mt-3.5 space-y-2 border-t border-white/25 pt-3">
                {nfcFeedback.triggeredAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="flex items-start gap-2 rounded-xl bg-red-950/80 px-3.5 py-2 text-xs font-semibold text-red-100"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                    <span>
                      {alert.rule} — {alert.reason}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
