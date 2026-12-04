import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Play,
  ShieldCheck,
  ShieldAlert,
  PackageX,
  QrCode,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type { AccessVerificationResult, EquipmentItem } from '../types';

interface DemoControlsModalProps {
  isOpen: boolean;
  onClose: () => void;
  equipment: EquipmentItem[];
  onSimulateValidEntry: () => Promise<AccessVerificationResult>;
  onSimulateUnauthorizedEntry: () => Promise<AccessVerificationResult>;
  onSimulateUnreturnedExit: () => Promise<AccessVerificationResult>;
  onResetDemoData: () => Promise<void>;
}

interface StatusFeedback {
  tone: 'success' | 'warning' | 'error';
  text: string;
}

export default function DemoControlsModal({
  isOpen,
  onClose,
  equipment,
  onSimulateValidEntry,
  onSimulateUnauthorizedEntry,
  onSimulateUnreturnedExit,
  onResetDemoData,
}: DemoControlsModalProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<StatusFeedback | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const runAction = async <T,>(
    key: string,
    fn: () => Promise<T>,
    buildMessage: (res: T) => StatusFeedback
  ) => {
    setBusyKey(key);
    try {
      const res = await fn();
      setStatusMessage(buildMessage(res));
    } catch (err) {
      setStatusMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Simulation failed.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-controls-title"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#121A26] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-[#121A26]/95 backdrop-blur px-5 py-4">
          <div>
            <h2
              id="demo-controls-title"
              className="text-lg font-bold text-white flex items-center gap-2"
            >
              <Play className="w-4 h-4 text-sky-400" />
              Demo Controls
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Trigger live access simulations, scan lab equipment QR codes, or reset all demo records.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Demo Controls"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {statusMessage && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm font-medium ${
                statusMessage.tone === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : statusMessage.tone === 'warning'
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
              }`}
            >
              {statusMessage.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* 1. One-Click Event Simulations */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">
              One-Click Event Simulations
            </h3>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runAction('valid', onSimulateValidEntry, (res) => ({
                    tone: res.granted ? 'success' : 'error',
                    text: res.granted
                      ? `Simulated Valid Entry: ${res.reason}`
                      : `Scan Denied: ${res.reason}`,
                  }))
                }
                className="min-h-[48px] flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-left text-sm font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 transition"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-400" />
                  Simulate Valid Entry (Student at Robotics Lab)
                </span>
                <span className="text-xs font-mono text-emerald-400 whitespace-nowrap">
                  {busyKey === 'valid' ? 'Running...' : 'USR-1001'}
                </span>
              </button>

              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runAction(
                    'unauthorized',
                    onSimulateUnauthorizedEntry,
                    (res) => ({
                      tone: 'error',
                      text: `Simulated Unauthorized Entry: ${res.reason}`,
                    })
                  )
                }
                className="min-h-[48px] flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-left text-sm font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 transition"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldAlert className="w-5 h-5 shrink-0 text-rose-400" />
                  Simulate Unauthorized Entry (Visitor at Server Room)
                </span>
                <span className="text-xs font-mono text-rose-400 whitespace-nowrap">
                  {busyKey === 'unauthorized' ? 'Running...' : 'USR-1002'}
                </span>
              </button>

              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runAction('exit-equip', onSimulateUnreturnedExit, () => ({
                    tone: 'warning',
                    text: 'Simulated Main Exit Gate scan with unreturned lab equipment — red alert triggered on Security Dashboard.',
                  }))
                }
                className="min-h-[48px] flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-left text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 transition"
              >
                <span className="flex items-center gap-2.5">
                  <PackageX className="w-5 h-5 shrink-0 text-amber-400" />
                  Simulate Unreturned Equipment Exit Alert
                </span>
                <span className="text-xs font-mono text-amber-400 whitespace-nowrap">
                  {busyKey === 'exit-equip' ? 'Running...' : 'EQ-103'}
                </span>
              </button>
            </div>
          </section>

          {/* 2. Show Equipment QR Codes (EQ-101 through EQ-104) */}
          <section className="space-y-3 border-t border-slate-800 pt-5">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-200">
                Show Equipment QR Codes (EQ-101 – EQ-104)
              </h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {equipment.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col items-center rounded-xl border border-slate-800 bg-[#0B111A] p-3 text-center"
                >
                  <div className="rounded-lg bg-white p-2">
                    <QRCodeSVG
                      value={item.id}
                      size={104}
                      level="M"
                      bgColor="#ffffff"
                      fgColor="#0b111a"
                    />
                  </div>
                  <span className="mt-2.5 font-mono text-xs font-bold text-sky-400">
                    {item.id}
                  </span>
                  <span className="text-xs font-semibold text-slate-200 leading-tight mt-0.5">
                    {item.name}
                  </span>
                  <span
                    className={`mt-1.5 text-[11px] font-semibold ${
                      item.checkedOutById ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {item.checkedOutById ? 'Checked Out' : 'Available'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Reset Demo Data */}
          <section className="border-t border-slate-800 pt-5">
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() =>
                void runAction('reset', onResetDemoData, () => ({
                  tone: 'success',
                  text: 'Demo data reset: all alerts & logs cleared, all equipment set to Available, and all passes restored to Active.',
                }))
              }
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-50 transition"
            >
              <RotateCcw className="w-4 h-4" />
              {busyKey === 'reset' ? 'Resetting Data...' : 'Reset Demo Data'}
            </button>
            <p className="mt-2 text-center text-xs text-slate-400">
              Clears all alerts and logs, resets all equipment to Available, and restores all passes to Active.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
