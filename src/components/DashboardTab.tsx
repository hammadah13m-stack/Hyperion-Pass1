import { useState } from 'react';
import {
  ShieldCheck,
  Users,
  Package,
  AlertTriangle,
  Ban,
  Activity,
  Search,
} from 'lucide-react';
import type {
  ActivityLogEntry,
  AlertLogEntry,
  EquipmentItem,
  PassUser,
} from '../types';

interface DashboardTabProps {
  users: PassUser[];
  now: number;
  insideUserIds: string[];
  equipment: EquipmentItem[];
  alerts: AlertLogEntry[];
  logs: ActivityLogEntry[];
  onRevokePass: (userId: string, alertId: string) => Promise<void>;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function DashboardTab({
  users,
  now,
  insideUserIds,
  equipment,
  alerts,
  logs,
  onRevokePass,
}: DashboardTabProps) {
  const [logFilter, setLogFilter] = useState<'ALL' | 'GATE' | 'EQUIPMENT' | 'SECURITY'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const activePassesCount = users.filter(
    (u) => !u.revoked && u.expiresAt > now
  ).length;
  const occupancyCount = insideUserIds.length;
  const checkedOutCount = equipment.filter((e) => Boolean(e.checkedOutById)).length;
  const activeAlertsCount = alerts.filter((a) => !a.resolved).length;

  const metrics = [
    {
      label: 'Active Passes',
      value: activePassesCount,
      icon: ShieldCheck,
      iconColor: 'text-emerald-400',
    },
    {
      label: 'Current Occupancy',
      value: occupancyCount,
      icon: Users,
      iconColor: 'text-sky-400',
    },
    {
      label: 'Checked-Out Items',
      value: checkedOutCount,
      icon: Package,
      iconColor: 'text-amber-400',
    },
    {
      label: 'Security Alerts',
      value: activeAlertsCount,
      icon: AlertTriangle,
      iconColor: 'text-rose-400',
    },
  ];

  const filteredLogs = logs.filter((log) => {
    if (logFilter !== 'ALL' && log.type !== logFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      log.userName.toLowerCase().includes(q) ||
      log.userId.toLowerCase().includes(q) ||
      log.locationOrItem.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q)
    );
  });

  const handleRevoke = async (userId: string, alertId: string) => {
    setRevokingId(alertId);
    try {
      await onRevokePass(userId, alertId);
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top 4 Metric Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className="rounded-2xl border border-slate-800 bg-[#121A26] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">
                  {m.label}
                </span>
                <Icon className={`w-4 h-4 shrink-0 ${m.iconColor}`} />
              </div>
              <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-white">
                {m.value}
              </p>
            </div>
          );
        })}
      </section>

      {/* Red Real-Time Anomaly Alerts Section */}
      <section className="rounded-2xl border border-rose-500/50 bg-rose-950/30 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-rose-100">
              Real-Time Anomaly Alerts
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-rose-300">
            {activeAlertsCount} Open · {alerts.length} Total
          </span>
        </div>

        {alerts.length === 0 ? (
          <p className="text-sm text-slate-400 py-2">
            No security violations recorded. Scans that violate access rules appear here immediately.
          </p>
        ) : (
          <div className="divide-y divide-rose-500/20">
            {alerts.map((alert) => {
              const targetUser = users.find((u) => u.id === alert.userId);
              const isUserRevoked = Boolean(targetUser?.revoked);

              return (
                <div
                  key={alert.id}
                  className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="font-bold text-rose-300">
                        {alert.rule}
                      </span>
                      <span className="text-rose-400/60" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-rose-200/80">
                        {alert.severity}
                      </span>
                      <span className="text-rose-400/60" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {formatTime(alert.timestamp)}
                      </span>
                    </div>

                    <p className="text-sm text-slate-200 leading-relaxed">
                      <span className="font-semibold text-white">
                        {alert.userName}
                      </span>{' '}
                      {alert.userId && (
                        <span className="font-mono text-xs text-slate-400">
                          ({alert.userId})
                        </span>
                      )}{' '}
                      at <span className="text-sky-300">{alert.checkpoint}</span>{' '}
                      — {alert.reason}
                    </p>
                  </div>

                  {alert.userId && targetUser ? (
                    <button
                      type="button"
                      disabled={isUserRevoked || revokingId === alert.id}
                      onClick={() => void handleRevoke(alert.userId!, alert.id)}
                      className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                        isUserRevoked
                          ? 'bg-slate-800/80 text-slate-400 border border-slate-700 cursor-not-allowed'
                          : 'bg-red-600 text-white hover:bg-red-500 active:scale-[0.98]'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {isUserRevoked
                        ? 'Pass Revoked'
                        : revokingId === alert.id
                        ? 'Revoking...'
                        : 'Revoke Pass'}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-rose-300 shrink-0">
                      Unregistered ID
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live Gate Scan & Equipment Audit Table */}
      <section className="rounded-2xl border border-slate-800 bg-[#121A26] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-sky-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-white">
              Live Gate &amp; Equipment Activity Log
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="inline-flex items-center gap-1 rounded-xl bg-[#0B111A] p-1 border border-slate-800">
              {(['ALL', 'GATE', 'EQUIPMENT', 'SECURITY'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLogFilter(tab)}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
                    logFilter === tab
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab === 'ALL'
                    ? 'All'
                    : tab === 'GATE'
                    ? 'Gates'
                    : tab === 'EQUIPMENT'
                    ? 'Equipment'
                    : 'Security'}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter logs..."
                aria-label="Filter activity logs"
                className="w-full sm:w-48 min-h-[40px] rounded-xl border border-slate-800 bg-[#0B111A] pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            No matching activity entries yet. Scan a pass or check out equipment to populate the live feed.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-xs font-semibold">
                  <th className="py-3 pr-4">Time</th>
                  <th className="py-3 pr-4">Event</th>
                  <th className="py-3 pr-4">User</th>
                  <th className="py-3 pr-4">Checkpoint / Item</th>
                  <th className="py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                      {formatTime(log.timestamp)}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap font-semibold text-xs">
                      <span
                        className={
                          log.status === 'GRANTED'
                            ? 'text-emerald-400'
                            : log.status === 'DENIED'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-200">
                      {log.userName}{' '}
                      <span className="font-mono text-xs text-slate-400">
                        ({log.userId})
                      </span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap font-medium text-sky-300">
                      {log.locationOrItem}
                    </td>
                    <td className="py-3 text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
