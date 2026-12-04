import { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  CreditCard,
  QrCode,
  Wrench,
  ShieldAlert,
  SlidersHorizontal,
  AlertCircle,
} from 'lucide-react';
import {
  db,
  logFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import {
  CHECKPOINTS,
  createInitialEquipment,
  createInitialLogs,
  createInitialUsers,
} from './data/initialData';
import type {
  AccessVerificationResult,
  ActivityLogEntry,
  AlertLogEntry,
  Checkpoint,
  EquipmentActionResult,
  EquipmentItem,
  LogEntry,
  PassUser,
  ScanMethod,
  TabId,
} from './types';
import DigitalPassTab from './components/DigitalPassTab';
import GateScannerTab from './components/GateScannerTab';
import EquipmentTab from './components/EquipmentTab';
import DashboardTab from './components/DashboardTab';
import DemoControlsModal from './components/DemoControlsModal';

const TABS: { id: TabId; label: string; icon: typeof CreditCard }[] = [
  { id: 'pass', label: 'My Digital Pass', icon: CreditCard },
  { id: 'scanner', label: 'QR & Gate Scanner', icon: QrCode },
  { id: 'equipment', label: 'Equipment Check-Out', icon: Wrench },
  { id: 'dashboard', label: 'Security Dashboard', icon: ShieldAlert },
];

const IMPOSSIBLE_TRAVEL_WINDOW_MS = 30 * 1000;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('pass');
  const [users, setUsers] = useState<PassUser[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [rawLogs, setRawLogs] = useState<LogEntry[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('USR-1001');
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<Checkpoint>(
    CHECKPOINTS[0]
  );
  const [lastGateResult, setLastGateResult] =
    useState<AccessVerificationResult | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [isLoading, setIsLoading] = useState(true);
  const [syncError, setSyncError] = useState('');
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);

  const localFallbackRef = useRef(false);

  // 1-second tick for live pass expiration countdown timers
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-seed empty Firestore collections and attach real-time onSnapshot listeners
  useEffect(() => {
    let isMounted = true;
    let unsubUsers = () => {};
    let unsubEquipment = () => {};
    let unsubLogs = () => {};

    const activateLocalFallback = (message: string) => {
      if (!isMounted) return;
      localFallbackRef.current = true;
      setSyncError(message);
      setUsers((prev) => (prev.length > 0 ? prev : createInitialUsers()));
      setEquipment((prev) =>
        prev.length > 0 ? prev : createInitialEquipment()
      );
      setRawLogs((prev) => (prev.length > 0 ? prev : createInitialLogs()));
      setIsLoading(false);
    };

    const seedIfEmpty = async () => {
      const [usersSnap, equipSnap, logsSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(1))),
        getDocs(query(collection(db, 'equipment'), limit(1))),
        getDocs(query(collection(db, 'logs'), limit(1))),
      ]);

      const batch = writeBatch(db);
      let hasWrites = false;

      if (usersSnap.empty) {
        createInitialUsers().forEach((u) => {
          batch.set(doc(db, 'users', u.id), u);
        });
        hasWrites = true;
      }

      if (equipSnap.empty) {
        createInitialEquipment().forEach((item) => {
          batch.set(doc(db, 'equipment', item.id), item);
        });
        hasWrites = true;
      }

      if (usersSnap.empty && logsSnap.empty) {
        createInitialLogs().forEach((entry) => {
          batch.set(doc(db, 'logs', entry.id), entry);
        });
        hasWrites = true;
      }

      if (hasWrites) {
        await batch.commit();
      }
    };

    const startSync = async () => {
      try {
        await testFirestoreConnection();
        await seedIfEmpty();
        if (!isMounted) return;

        unsubUsers = onSnapshot(
          collection(db, 'users'),
          (snapshot) => {
            const list = snapshot.docs
              .map((d) => ({ ...(d.data() as PassUser), id: d.id }))
              .sort((a, b) => a.id.localeCompare(b.id));
            localFallbackRef.current = false;
            setUsers(list);
            setIsLoading(false);
            setSyncError('');
          },
          (err) => {
            const msg = logFirestoreError(err, OperationType.LIST, 'users');
            activateLocalFallback(
              `Firestore sync unavailable (${msg}). Running with local session state until Firestore rules allow access.`
            );
          }
        );

        unsubEquipment = onSnapshot(
          collection(db, 'equipment'),
          (snapshot) => {
            const list = snapshot.docs
              .map((d) => ({ ...(d.data() as EquipmentItem), id: d.id }))
              .sort((a, b) => a.id.localeCompare(b.id));
            setEquipment(list);
          },
          (err) => {
            const msg = logFirestoreError(err, OperationType.LIST, 'equipment');
            activateLocalFallback(
              `Firestore equipment sync unavailable (${msg}).`
            );
          }
        );

        const logsQuery = query(
          collection(db, 'logs'),
          orderBy('timestamp', 'desc'),
          limit(150)
        );
        unsubLogs = onSnapshot(
          logsQuery,
          (snapshot) => {
            const list = snapshot.docs.map(
              (d) => ({ ...(d.data() as LogEntry), id: d.id }) as LogEntry
            );
            setRawLogs(list);
          },
          (err) => {
            const msg = logFirestoreError(err, OperationType.LIST, 'logs');
            activateLocalFallback(`Firestore logs sync unavailable (${msg}).`);
          }
        );
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.GET, 'users');
        activateLocalFallback(
          `Unable to reach Cloud Firestore (${msg}). Ensure Firestore is enabled with read/write rules for hyperion-pass; local mode is active for testing.`
        );
      }
    };

    void startSync();

    return () => {
      isMounted = false;
      unsubUsers();
      unsubEquipment();
      unsubLogs();
    };
  }, []);

  const alerts = rawLogs.filter(
    (entry): entry is AlertLogEntry => entry.kind === 'ALERT'
  );
  const logs = rawLogs.filter(
    (entry): entry is ActivityLogEntry => entry.kind !== 'ALERT'
  );
  const insideUserIds = users.filter((u) => u.isInside).map((u) => u.id);

  const extractUserId = (rawInput: string): string => {
    try {
      const parsed = JSON.parse(rawInput) as { userId?: string };
      if (parsed && parsed.userId) return String(parsed.userId).trim();
    } catch {
      // Plain text User ID
    }
    return String(rawInput).trim();
  };

  const hasZonePermission = (user: PassUser, checkpoint: Checkpoint): boolean => {
    if (checkpoint === 'Main Entrance Gate' || checkpoint === 'Main Exit Gate') {
      return user.allowedZones.includes('Main Gate');
    }
    return user.allowedZones.includes(checkpoint);
  };

  const verifyAccess = async (
    rawInput: string,
    checkpoint: Checkpoint,
    method: ScanMethod = 'QR',
    equipmentOverride: EquipmentItem[] | null = null
  ): Promise<AccessVerificationResult> => {
    const userId = extractUserId(rawInput);
    const user = users.find((u) => u.id.toLowerCase() === userId.toLowerCase());
    const activeEquipment = equipmentOverride || equipment;
    const timestamp = Date.now();
    const uidSuffix = Math.random().toString(36).slice(2, 6);

    const triggeredAlerts: AlertLogEntry[] = [];
    const denialReasons: string[] = [];

    const pushAnomaly = (
      rule: string,
      severity: 'HIGH' | 'CRITICAL',
      reason: string,
      idx: number
    ) => {
      triggeredAlerts.push({
        id: `ALT-${timestamp}-${idx}-${uidSuffix}`,
        kind: 'ALERT',
        rule,
        severity,
        userId: user ? user.id : null,
        userName: user ? user.name : `Unknown (${userId})`,
        userRole: user ? user.role : 'Unregistered',
        checkpoint,
        reason,
        timestamp,
        resolved: false,
      });
    };

    if (!user) {
      const msg = `Unrecognized Pass ID "${userId}" scanned at ${checkpoint}.`;
      denialReasons.push(msg);
      pushAnomaly('Unregistered pass scan attempt', 'CRITICAL', msg, 0);
    } else {
      // Rule 1: Revoked Pass
      if (user.revoked) {
        const msg = `${user.name} (${user.id}) attempted scan with a REVOKED pass at ${checkpoint}.`;
        denialReasons.push(msg);
        pushAnomaly('Revoked pass scan attempt', 'CRITICAL', msg, 1);
      }

      // Rule 2: Expired Pass
      if (timestamp > user.expiresAt) {
        const msg = `${user.name}'s ${user.role} pass expired before scan at ${checkpoint}.`;
        denialReasons.push(msg);
        pushAnomaly('Expired digital pass used', 'HIGH', msg, 2);
      }

      // Rule 3: Unauthorized Zone
      if (!hasZonePermission(user, checkpoint)) {
        const msg = `${user.role} (${user.name}) attempted entry at ${checkpoint}. Allowed: ${user.allowedZones.join(', ')}.`;
        denialReasons.push(msg);
        pushAnomaly('Unauthorized zone access attempt', 'CRITICAL', msg, 3);
      }

      // Rule 4: Impossible Travel / Pass Sharing (< 30s between two different checkpoints)
      if (
        user.lastScanCheckpoint &&
        user.lastScanAt &&
        user.lastScanCheckpoint !== checkpoint &&
        timestamp - user.lastScanAt <= IMPOSSIBLE_TRAVEL_WINDOW_MS
      ) {
        const elapsedSec = Math.max(
          1,
          Math.round((timestamp - user.lastScanAt) / 1000)
        );
        const msg = `${user.name} (${user.id}) scanned at "${user.lastScanCheckpoint}" and "${checkpoint}" within ${elapsedSec}s.`;
        pushAnomaly(
          'Pass sharing / impossible travel detected',
          'CRITICAL',
          msg,
          4
        );
      }

      // Rule 5: Unreturned Equipment on Exit
      if (checkpoint === 'Main Exit Gate') {
        const unreturnedItems = activeEquipment.filter(
          (item) => item.checkedOutById === user.id
        );
        if (unreturnedItems.length > 0) {
          const itemList = unreturnedItems
            .map((item) => `${item.id}: ${item.name}`)
            .join(', ');
          const msg = `${user.name} (${user.id}) scanned at Main Exit Gate with unreturned lab equipment: ${itemList}.`;
          pushAnomaly(
            'Exiting facility with unreturned lab equipment',
            'CRITICAL',
            msg,
            5
          );
        }
      }
    }

    const granted = denialReasons.length === 0;
    const reason =
      granted && user
        ? `${user.name} (${user.role}) cleared for ${checkpoint}.`
        : denialReasons.join(' ');

    const result: AccessVerificationResult = {
      granted,
      reason,
      checkpoint,
      method,
      userId: user ? user.id : userId,
      triggeredAlerts,
    };

    setLastGateResult(result);

    const logDetails =
      triggeredAlerts.length > 0
        ? triggeredAlerts.map((a) => `${a.rule}: ${a.reason}`).join(' | ')
        : reason;

    const activityLog: ActivityLogEntry = {
      id: `LOG-${timestamp}-${uidSuffix}`,
      kind: 'ACTIVITY',
      type: 'GATE',
      userId: user ? user.id : userId,
      userName: user ? user.name : 'Unknown User',
      locationOrItem: checkpoint,
      action: granted ? `ACCESS GRANTED (${method})` : `ACCESS DENIED (${method})`,
      status: granted ? 'GRANTED' : 'DENIED',
      details: logDetails,
      timestamp,
    };

    if (localFallbackRef.current) {
      if (user) {
        setUsers((prev) =>
          prev.map((u) => {
            if (u.id !== user.id) return u;
            let nextInside = u.isInside;
            if (granted) {
              if (checkpoint === 'Main Entrance Gate') nextInside = true;
              if (checkpoint === 'Main Exit Gate') nextInside = false;
            }
            return {
              ...u,
              isInside: nextInside,
              lastScanCheckpoint: checkpoint,
              lastScanAt: timestamp,
            };
          })
        );
      }
      setRawLogs((prev) => [...triggeredAlerts, activityLog, ...prev]);
      return result;
    }

    try {
      const batch = writeBatch(db);

      if (user) {
        const userUpdates: Partial<PassUser> = {
          lastScanCheckpoint: checkpoint,
          lastScanAt: timestamp,
        };
        if (granted) {
          if (checkpoint === 'Main Entrance Gate') userUpdates.isInside = true;
          if (checkpoint === 'Main Exit Gate') userUpdates.isInside = false;
        }
        batch.update(doc(db, 'users', user.id), userUpdates);
      }

      batch.set(doc(db, 'logs', activityLog.id), activityLog);

      triggeredAlerts.forEach((alert) => {
        batch.set(doc(db, 'logs', alert.id), alert);
      });

      await batch.commit();
    } catch (err) {
      const msg = logFirestoreError(err, OperationType.WRITE, 'logs');
      setSyncError(`Failed to sync scan to Firestore: ${msg}`);
    }

    return result;
  };

  const handleToggleEquipment = async (
    rawUserId: string,
    rawEquipId: string
  ): Promise<EquipmentActionResult> => {
    const user = users.find(
      (u) => u.id.toLowerCase() === rawUserId.toLowerCase()
    );
    const item = equipment.find(
      (eq) => eq.id.toLowerCase() === rawEquipId.toLowerCase()
    );
    const timestamp = Date.now();
    const uidSuffix = Math.random().toString(36).slice(2, 6);

    if (!user) {
      return { ok: false, message: `User ID "${rawUserId}" not found.` };
    }
    if (!item) {
      return { ok: false, message: `Equipment ID "${rawEquipId}" not found.` };
    }

    if (user.revoked || timestamp > user.expiresAt) {
      const rule = user.revoked
        ? 'Revoked pass scan attempt'
        : 'Expired digital pass used';
      const reason = `${user.name} (${user.id}) blocked at Lab Equipment Desk (${
        user.revoked ? 'REVOKED' : 'EXPIRED'
      } pass).`;

      const alertEntry: AlertLogEntry = {
        id: `ALT-${timestamp}-${uidSuffix}`,
        kind: 'ALERT',
        rule,
        severity: 'CRITICAL',
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        checkpoint: 'Lab Equipment Desk',
        reason,
        timestamp,
        resolved: false,
      };

      if (localFallbackRef.current) {
        setRawLogs((prev) => [alertEntry, ...prev]);
      } else {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'logs', alertEntry.id), alertEntry);
          await batch.commit();
        } catch (err) {
          const msg = logFirestoreError(err, OperationType.WRITE, 'logs');
          setSyncError(`Failed to write alert: ${msg}`);
        }
      }

      return { ok: false, message: reason };
    }

    const isReturning = Boolean(item.checkedOutById);
    const equipUpdates = isReturning
      ? {
          checkedOutById: null,
          checkedOutByName: null,
          checkedOutAt: null,
        }
      : {
          checkedOutById: user.id,
          checkedOutByName: user.name,
          checkedOutAt: timestamp,
        };

    const activityLog: ActivityLogEntry = {
      id: `LOG-${timestamp}-${uidSuffix}`,
      kind: 'ACTIVITY',
      type: 'EQUIPMENT',
      userId: user.id,
      userName: user.name,
      locationOrItem: `${item.id}: ${item.name}`,
      action: isReturning ? 'RETURNED' : 'CHECKED OUT',
      status: 'INFO',
      details: isReturning
        ? `Returned to lab inventory by ${user.name}`
        : `Checked out by ${user.name}`,
      timestamp,
    };

    if (localFallbackRef.current) {
      setEquipment((prev) =>
        prev.map((eq) => (eq.id === item.id ? { ...eq, ...equipUpdates } : eq))
      );
      setRawLogs((prev) => [activityLog, ...prev]);
    } else {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'equipment', item.id), equipUpdates);
        batch.set(doc(db, 'logs', activityLog.id), activityLog);
        await batch.commit();
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, 'equipment');
        return { ok: false, message: `Firestore error: ${msg}` };
      }
    }

    return {
      ok: true,
      message: isReturning
        ? `Returned ${item.id}: ${item.name} successfully.`
        : `Checked out ${item.id}: ${item.name} to ${user.name}.`,
    };
  };

  const handleRevokePass = async (userId: string, alertId: string) => {
    const timestamp = Date.now();
    const targetUser = users.find((u) => u.id === userId);
    const uidSuffix = Math.random().toString(36).slice(2, 6);

    const revokeLog: ActivityLogEntry | null = targetUser
      ? {
          id: `LOG-${timestamp}-${uidSuffix}`,
          kind: 'ACTIVITY',
          type: 'SECURITY',
          userId: targetUser.id,
          userName: targetUser.name,
          locationOrItem: 'Security Operations',
          action: 'PASS REVOKED',
          status: 'DENIED',
          details: `Pass revoked from Security Dashboard (${alertId}). All future scans blocked.`,
          timestamp,
        }
      : null;

    if (localFallbackRef.current) {
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, revoked: true } : u))
      );
      setRawLogs((prev) => {
        const updated = prev.map((entry) =>
          entry.kind === 'ALERT' &&
          !entry.resolved &&
          (entry.userId === userId || entry.id === alertId)
            ? { ...entry, resolved: true }
            : entry
        );
        return revokeLog ? [revokeLog, ...updated] : updated;
      });
      return;
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', userId), { revoked: true });

      alerts
        .filter((a) => !a.resolved && (a.userId === userId || a.id === alertId))
        .forEach((a) => {
          batch.update(doc(db, 'logs', a.id), { resolved: true });
        });

      if (revokeLog) {
        batch.set(doc(db, 'logs', revokeLog.id), revokeLog);
      }

      await batch.commit();
    } catch (err) {
      const msg = logFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      setSyncError(`Failed to revoke pass: ${msg}`);
    }
  };

  const handleResetVisitorTimer = async () => {
    const nextExpiry = Date.now() + 2 * 60 * 1000;
    if (localFallbackRef.current) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === 'USR-1002' ? { ...u, expiresAt: nextExpiry } : u
        )
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'users', 'USR-1002'), {
        expiresAt: nextExpiry,
      });
    } catch (err) {
      const msg = logFirestoreError(
        err,
        OperationType.UPDATE,
        'users/USR-1002'
      );
      setSyncError(`Failed to reset visitor timer: ${msg}`);
    }
  };

  // Demo Control 1: Valid Entry (Student at Robotics Lab)
  const handleSimulateValidEntry = () =>
    verifyAccess('USR-1001', 'Robotics Lab', 'QR');

  // Demo Control 2: Unauthorized Entry (Visitor at Server Room)
  const handleSimulateUnauthorizedEntry = () =>
    verifyAccess('USR-1002', 'Server Room', 'QR');

  // Demo Control 3: Unreturned Equipment Exit Alert
  const handleSimulateUnreturnedExit = async () => {
    const student = users.find((u) => u.id === 'USR-1001');
    let effectiveEquipment = equipment;

    const alreadyCheckedOut = equipment.some(
      (item) => item.checkedOutById === 'USR-1001'
    );

    if (!alreadyCheckedOut && student) {
      const targetItem =
        equipment.find((item) => item.id === 'EQ-103' && !item.checkedOutById) ||
        equipment.find((item) => !item.checkedOutById) ||
        equipment[0];

      if (targetItem) {
        const checkoutTs = Date.now();
        const uidSuffix = Math.random().toString(36).slice(2, 6);
        const checkoutLog: ActivityLogEntry = {
          id: `LOG-${checkoutTs}-${uidSuffix}`,
          kind: 'ACTIVITY',
          type: 'EQUIPMENT',
          userId: student.id,
          userName: student.name,
          locationOrItem: `${targetItem.id}: ${targetItem.name}`,
          action: 'CHECKED OUT',
          status: 'INFO',
          details: `Checked out by ${student.name} (Demo Simulation)`,
          timestamp: checkoutTs,
        };

        if (localFallbackRef.current) {
          setEquipment((prev) =>
            prev.map((item) =>
              item.id === targetItem.id
                ? {
                    ...item,
                    checkedOutById: student.id,
                    checkedOutByName: student.name,
                    checkedOutAt: checkoutTs,
                  }
                : item
            )
          );
          setRawLogs((prev) => [checkoutLog, ...prev]);
        } else {
          const batch = writeBatch(db);
          batch.update(doc(db, 'equipment', targetItem.id), {
            checkedOutById: student.id,
            checkedOutByName: student.name,
            checkedOutAt: checkoutTs,
          });
          batch.set(doc(db, 'logs', checkoutLog.id), checkoutLog);
          await batch.commit();
        }

        effectiveEquipment = equipment.map((item) =>
          item.id === targetItem.id
            ? {
                ...item,
                checkedOutById: student.id,
                checkedOutByName: student.name,
                checkedOutAt: checkoutTs,
              }
            : item
        );
      }
    }

    return verifyAccess('USR-1001', 'Main Exit Gate', 'QR', effectiveEquipment);
  };

  // Demo Control 4: Clear all alerts & logs, reset all equipment to Available, restore all passes to Active
  const handleResetDemoData = async () => {
    const cleanUsers = createInitialUsers().map((u) => ({
      ...u,
      revoked: false,
      isInside: false,
      lastScanCheckpoint: null,
      lastScanAt: null,
    }));

    const cleanEquipment = createInitialEquipment().map((item) => ({
      ...item,
      checkedOutById: null,
      checkedOutByName: null,
      checkedOutAt: null,
    }));

    if (localFallbackRef.current) {
      setUsers(cleanUsers);
      setEquipment(cleanEquipment);
      setRawLogs([]);
      setLastGateResult(null);
      return;
    }

    const existingLogs = await getDocs(collection(db, 'logs'));
    const batch = writeBatch(db);

    existingLogs.docs.forEach((d) => batch.delete(d.ref));
    cleanUsers.forEach((u) => batch.set(doc(db, 'users', u.id), u));
    cleanEquipment.forEach((item) =>
      batch.set(doc(db, 'equipment', item.id), item)
    );

    await batch.commit();
    setLastGateResult(null);
    setSyncError('');
  };

  const openAlertCount = alerts.filter((a) => !a.resolved).length;

  return (
    <div className="min-h-screen bg-[#0B111A] text-slate-100">
      {/* Top Navigation Bar (3-Zone Contract: Brand — 4 Tabs — Demo Controls) */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0B111A]/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-4 h-16">
            {/* Zone 1: Brand Wordmark */}
            <span className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              Hyperion Pass
            </span>

            {/* Zone 2: Desktop 4-Tab Navigation */}
            <nav
              aria-label="Primary"
              className="hidden lg:flex items-center gap-1"
            >
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      active
                        ? 'text-white bg-slate-800/90'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.id === 'dashboard' && openAlertCount > 0 && (
                      <span className="font-mono tabular-nums text-xs font-bold text-rose-400">
                        ({openAlertCount})
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Primary Header Action */}
            <button
              type="button"
              onClick={() => setIsDemoModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-sky-400 active:scale-[0.98] transition whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              Demo Controls
            </button>
          </div>

          {/* Mobile / Tablet 4-Tab Row */}
          <nav
            aria-label="Mobile Navigation"
            className="lg:hidden grid grid-cols-4 gap-1 pb-2.5"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-1.5 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    active
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-sky-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate max-w-full">
                    {tab.label}
                    {tab.id === 'dashboard' && openAlertCount > 0
                      ? ` (${openAlertCount})`
                      : ''}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8">
        {syncError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/35 p-4 text-xs sm:text-sm text-amber-200"
          >
            <AlertCircle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
            <span>{syncError}</span>
          </div>
        )}

        {isLoading && users.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#121A26] p-12 text-center space-y-2">
            <p className="text-sm font-semibold text-sky-300">
              Connecting to Cloud Firestore...
            </p>
            <p className="text-xs text-slate-400">
              Syncing users, lab equipment, and live security logs.
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'pass' && (
              <DigitalPassTab
                users={users}
                selectedUserId={selectedUserId}
                onSelectUser={setSelectedUserId}
                now={now}
                selectedCheckpoint={selectedCheckpoint}
                onCheckpointChange={setSelectedCheckpoint}
                onSimulateNfcTap={(uid, cp) => verifyAccess(uid, cp, 'NFC')}
                onResetVisitorTimer={handleResetVisitorTimer}
              />
            )}

            {activeTab === 'scanner' && (
              <GateScannerTab
                selectedCheckpoint={selectedCheckpoint}
                onCheckpointChange={setSelectedCheckpoint}
                onVerifyAccess={verifyAccess}
                lastResult={lastGateResult}
                users={users}
              />
            )}

            {activeTab === 'equipment' && (
              <EquipmentTab
                equipment={equipment}
                users={users}
                onToggleEquipment={handleToggleEquipment}
              />
            )}

            {activeTab === 'dashboard' && (
              <DashboardTab
                users={users}
                now={now}
                insideUserIds={insideUserIds}
                equipment={equipment}
                alerts={alerts}
                logs={logs}
                onRevokePass={handleRevokePass}
              />
            )}
          </>
        )}
      </main>

      {/* Demo Controls Modal */}
      <DemoControlsModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
        equipment={equipment}
        onSimulateValidEntry={handleSimulateValidEntry}
        onSimulateUnauthorizedEntry={handleSimulateUnauthorizedEntry}
        onSimulateUnreturnedExit={handleSimulateUnreturnedExit}
        onResetDemoData={handleResetDemoData}
      />
    </div>
  );
}
