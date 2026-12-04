import { useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  ArrowRightLeft,
  UserCheck,
  PackageCheck,
  AlertTriangle,
  ScanLine,
} from 'lucide-react';
import type {
  EquipmentActionResult,
  EquipmentItem,
  PassUser,
} from '../types';
import QrScannerBox from './QrScannerBox';

interface EquipmentTabProps {
  equipment: EquipmentItem[];
  users: PassUser[];
  onToggleEquipment: (
    rawUserId: string,
    rawEquipId: string
  ) => Promise<EquipmentActionResult>;
}

export default function EquipmentTab({
  equipment,
  users,
  onToggleEquipment,
}: EquipmentTabProps) {
  const [stepUserInput, setStepUserInput] = useState(users[0]?.id || 'USR-1001');
  const [stepEquipInput, setStepEquipInput] = useState(
    equipment[0]?.id || 'EQ-101'
  );
  const [scanTarget, setScanTarget] = useState<'user' | 'equipment' | null>(null);
  const [feedback, setFeedback] = useState<EquipmentActionResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parseCode = (raw: string): string => {
    try {
      const parsed = JSON.parse(raw) as {
        userId?: string;
        equipmentId?: string;
      };
      return parsed.userId || parsed.equipmentId || raw.trim();
    } catch {
      return raw.trim();
    }
  };

  const matchedUser = users.find(
    (u) => u.id.toLowerCase() === stepUserInput.trim().toLowerCase()
  );
  const matchedItem = equipment.find(
    (item) => item.id.toLowerCase() === stepEquipInput.trim().toLowerCase()
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await onToggleEquipment(
        stepUserInput.trim(),
        stepEquipInput.trim()
      );
      setFeedback(res);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Lab Equipment Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {equipment.map((item) => {
          const isCheckedOut = Boolean(item.checkedOutById);
          const isSelected =
            stepEquipInput.trim().toUpperCase() === item.id.toUpperCase();

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStepEquipInput(item.id)}
              className={`text-left rounded-2xl border p-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isSelected
                  ? 'border-sky-400 bg-[#152233]'
                  : 'border-slate-800 bg-[#121A26] hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <h3 className="text-base font-bold text-white leading-snug">
                    {item.id}: {item.name}
                  </h3>
                  <p className="text-xs text-slate-400">{item.category}</p>

                  <div className="pt-1">
                    {isCheckedOut ? (
                      <span className="inline-flex items-center rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
                        Checked Out by {item.checkedOutByName}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                        Available
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-white p-1.5 shrink-0">
                  <QRCodeSVG
                    value={item.id}
                    size={58}
                    bgColor="#ffffff"
                    fgColor="#0b111a"
                  />
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* 2-Step Check-Out / Return Form */}
      <section className="rounded-2xl border border-slate-800 bg-[#121A26] p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-sky-400 shrink-0" />
            2-Step Equipment Check-Out / Return
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Select or scan a User ID, then select or scan an Equipment QR ID to check out or return the item.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {/* Step 1: User ID */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-200">
                <UserCheck className="w-4 h-4 text-sky-400" />
                1. User ID
              </span>
              <button
                type="button"
                onClick={() =>
                  setScanTarget(scanTarget === 'user' ? null : 'user')
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 transition whitespace-nowrap"
              >
                <ScanLine className="w-3.5 h-3.5" />
                {scanTarget === 'user' ? 'Close Scanner' : 'Scan User QR'}
              </button>
            </div>

            <select
              aria-label="Select User"
              value={matchedUser ? matchedUser.id : ''}
              onChange={(e) => setStepUserInput(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#0B111A] px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
            >
              <option value="" disabled>
                Choose a user...
              </option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.id} — {u.name} ({u.role})
                </option>
              ))}
            </select>

            <input
              type="text"
              value={stepUserInput}
              onChange={(e) => setStepUserInput(e.target.value)}
              placeholder="Or type/scan User ID (e.g. USR-1001)"
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#0B111A] px-3.5 py-2.5 font-mono text-xs text-slate-200 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
            />
          </div>

          {/* Step 2: Equipment ID */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-200">
                <PackageCheck className="w-4 h-4 text-sky-400" />
                2. Equipment ID
              </span>
              <button
                type="button"
                onClick={() =>
                  setScanTarget(scanTarget === 'equipment' ? null : 'equipment')
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 transition whitespace-nowrap"
              >
                <ScanLine className="w-3.5 h-3.5" />
                {scanTarget === 'equipment'
                  ? 'Close Scanner'
                  : 'Scan Equipment QR'}
              </button>
            </div>

            <select
              aria-label="Select Equipment"
              value={matchedItem ? matchedItem.id : ''}
              onChange={(e) => setStepEquipInput(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#0B111A] px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
            >
              <option value="" disabled>
                Choose equipment...
              </option>
              {equipment.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id}: {item.name} (
                  {item.checkedOutById ? 'Checked Out' : 'Available'})
                </option>
              ))}
            </select>

            <input
              type="text"
              value={stepEquipInput}
              onChange={(e) => setStepEquipInput(e.target.value)}
              placeholder="Or type/scan Equipment ID (e.g. EQ-101)"
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#0B111A] px-3.5 py-2.5 font-mono text-xs text-slate-200 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
            />
          </div>

          <div className="md:col-span-2 pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full min-h-[48px] rounded-xl px-5 py-3 text-sm font-bold transition disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
                matchedItem?.checkedOutById
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              }`}
            >
              {isSubmitting
                ? 'Syncing...'
                : matchedItem?.checkedOutById
                ? `Return ${matchedItem.id}: ${matchedItem.name} (Checked Out by ${matchedItem.checkedOutByName})`
                : `Check Out ${
                    matchedItem
                      ? `${matchedItem.id}: ${matchedItem.name}`
                      : 'Selected Equipment'
                  }`}
            </button>
          </div>
        </form>

        {scanTarget === 'user' && (
          <QrScannerBox
            elementId="equip-user-qr-reader"
            buttonLabel="Start Camera for User QR"
            onScan={(val) => {
              setStepUserInput(parseCode(val));
              setScanTarget(null);
            }}
          />
        )}
        {scanTarget === 'equipment' && (
          <QrScannerBox
            elementId="equip-item-qr-reader"
            buttonLabel="Start Camera for Equipment QR"
            onScan={(val) => {
              setStepEquipInput(parseCode(val));
              setScanTarget(null);
            }}
          />
        )}

        {feedback && (
          <div
            role="status"
            className={`flex items-center gap-3 rounded-xl border p-4 text-sm font-medium ${
              feedback.ok
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}
      </section>
    </div>
  );
}
