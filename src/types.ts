export type Checkpoint =
  | 'Main Entrance Gate'
  | 'Robotics Lab'
  | 'Server Room'
  | 'Main Exit Gate';

export type ScanMethod = 'QR' | 'NFC' | 'MANUAL';

export type TabId = 'pass' | 'scanner' | 'equipment' | 'dashboard';

export interface PassUser {
  id: string;
  dropdownLabel: string;
  name: string;
  role: string;
  department: string;
  allowedZones: string[];
  expiresAt: number;
  revoked: boolean;
  isInside: boolean;
  lastScanCheckpoint: string | null;
  lastScanAt: number | null;
}

export interface EquipmentItem {
  id: string;
  name: string;
  category: string;
  checkedOutById: string | null;
  checkedOutByName: string | null;
  checkedOutAt: number | null;
}

export interface AlertLogEntry {
  id: string;
  kind: 'ALERT';
  rule: string;
  severity: 'HIGH' | 'CRITICAL';
  userId: string | null;
  userName: string;
  userRole: string;
  checkpoint: string;
  reason: string;
  timestamp: number;
  resolved: boolean;
}

export interface ActivityLogEntry {
  id: string;
  kind: 'ACTIVITY';
  type: 'GATE' | 'EQUIPMENT' | 'SECURITY';
  userId: string;
  userName: string;
  locationOrItem: string;
  action: string;
  status: 'GRANTED' | 'DENIED' | 'INFO';
  details: string;
  timestamp: number;
}

export type LogEntry = AlertLogEntry | ActivityLogEntry;

export interface AccessVerificationResult {
  granted: boolean;
  reason: string;
  checkpoint: Checkpoint;
  method: ScanMethod;
  userId: string;
  triggeredAlerts: AlertLogEntry[];
}

export interface EquipmentActionResult {
  ok: boolean;
  message: string;
}
