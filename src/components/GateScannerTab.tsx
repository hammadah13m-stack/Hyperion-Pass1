import { useState, type FormEvent } from 'react';
import {
  DoorOpen,
  Keyboard,
  CheckCircle2,
  XCircle,
  ScanLine,
  AlertTriangle,
} from 'lucide-react';
import { CHECKPOINTS } from '../data/initialData';
import type {
  AccessVerificationResult,
  Checkpoint,
  PassUser,
  ScanMethod,
} from '../types';
import QrScannerBox from './QrScannerBox';

interface GateScannerTabProps {
  selectedCheckpoint: Checkpoint;
  onCheckpointChange: (checkpoint: Checkpoint) => void;
  onVerifyAccess: (
    rawInput: string,
    checkpoint: Checkpoint,
    method?: ScanMethod
  ) => Promise<AccessVerificationResult>;
  lastResult: AccessVerificationResult | null;
  users: PassUser[];
}

export default function GateScannerTab({
  selectedCheckpoint,
  onCheckpointChange,
  onVerifyAccess,
  lastResult,
  users,
}: GateScannerTabProps) {
  const [manualInput, setManualInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    setIsVerifying(true);
    try {
      await onVerifyAccess(manualInput.trim(), selectedCheckpoint, 'MANUAL');
      setManualInput('');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Full-Width Bright GREEN / RED Verification Banner */}
      {lastResult && (
        <div
          role="alert"
          className={`w-full rounded-2xl p-5 sm:p-6 border-2 transition-all ${
            lastResult.granted
              ? 'bg-emerald-500 border-emerald-300 text-slate-950'
              : 'bg-red-600 border-red-300 text-white'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              {lastResult.granted ? (
                <CheckCircle2 className="w-9 h-9 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-9 h-9 shrink-0 mt-0.5" />
              )}
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {lastResult.granted ? 'ACCESS GRANTED' : 'ACCESS DENIED'}
                </h2>
                <p className="mt-1 text-sm sm:text-base font-semibold">
                  {lastResult.reason}
                </p>
              </div>
            </div>
            <div
              className={`rounded-xl px-3.5 py-2 text-xs font-bold self-start sm:self-center whitespace-nowrap ${
                lastResult.granted ? 'bg-slate-950/15' : 'bg-black/25'
              }`}
            >
              {lastResult.checkpoint} · {lastResult.method}
            </div>
          </div>

          {lastResult.triggeredAlerts.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-black/20 pt-3.5">
              {lastResult.triggeredAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-start gap-2.5 rounded-xl bg-red-950/90 border border-red-300/40 px-4 py-2.5 text-white"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                  <div className="text-xs sm:text-sm">
                    <span className="font-bold text-red-200">
                      Security Alert: {alert.rule}
                    </span>
                    <span className="block text-red-100/90 mt-0.5">
                      {alert.reason}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Checkpoint Selector */}
      <section className="rounded-2xl border border-slate-800 bg-[#121A26] p-5">
        <label
          htmlFor="checkpoint-select"
          className="flex items-center gap-2 text-sm font-semibold text-slate-200 mb-2.5"
        >
          <DoorOpen className="w-4 h-4 text-sky-400" />
          Current Gate / Checkpoint
        </label>
        <select
          id="checkpoint-select"
          value={selectedCheckpoint}
          onChange={(e) => onCheckpointChange(e.target.value as Checkpoint)}
          className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#0B111A] px-4 py-2.5 text-sm font-medium text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
        >
          {CHECKPOINTS.map((cp) => (
            <option key={cp} value={cp}>
              {cp}
            </option>
          ))}
        </select>
      </section>

      {/* Live Webcam Scanner + Manual ID Entry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <QrScannerBox
          elementId="gate-qr-reader"
          buttonLabel="Start Gate Camera"
          onScan={(decodedText) => {
            void onVerifyAccess(decodedText, selectedCheckpoint, 'QR');
          }}
        />

        <div className="rounded-2xl border border-slate-800 bg-[#121A26] p-5 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200 mb-3">
              <Keyboard className="w-4 h-4 text-sky-400" />
              <span>Manual User ID or QR Payload Test</span>
            </div>

            <form onSubmit={(e) => void handleManualSubmit(e)} className="space-y-3">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Type User ID (e.g. USR-1001) or paste QR JSON..."
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#0B111A] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
              />
              <button
                type="submit"
                disabled={isVerifying}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                <ScanLine className="w-4 h-4" />
                {isVerifying
                  ? 'Verifying...'
                  : `Verify Access at ${selectedCheckpoint}`}
              </button>
            </form>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <p className="text-xs font-medium text-slate-400 mb-3">
              Quick Test Sample Passes
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => void onVerifyAccess(u.id, selectedCheckpoint, 'QR')}
                  className={`min-h-[56px] rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    u.revoked
                      ? 'border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/50'
                      : 'border-slate-700/80 bg-[#0B111A] hover:border-sky-500/60 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-xs font-bold text-sky-400">
                      {u.id}
                    </span>
                    {u.revoked && (
                      <span className="text-[11px] font-bold text-rose-400">
                        Revoked
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-300 truncate mt-0.5">
                    {u.role}: {u.name}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
