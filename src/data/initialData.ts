import type { Checkpoint, EquipmentItem, LogEntry, PassUser } from '../types';

export const CHECKPOINTS: Checkpoint[] = [
  'Main Entrance Gate',
  'Robotics Lab',
  'Server Room',
  'Main Exit Gate',
];

export const createInitialUsers = (): PassUser[] => {
  const now = Date.now();
  return [
    {
      id: 'USR-1001',
      dropdownLabel: 'User 1: Student (Allowed: Main Gate, Robotics Lab)',
      name: 'Aarav Mehta',
      role: 'Student',
      department: 'Mechatronics & AI',
      allowedZones: ['Main Gate', 'Robotics Lab'],
      expiresAt: now + 8 * 60 * 60 * 1000,
      revoked: false,
      isInside: true,
      lastScanCheckpoint: null,
      lastScanAt: null,
    },
    {
      id: 'USR-1002',
      dropdownLabel: 'User 2: Visitor (Allowed: Main Gate ONLY, expires in 2 minutes)',
      name: 'Elena Vance',
      role: 'Visitor',
      department: 'Guest Pass',
      allowedZones: ['Main Gate'],
      expiresAt: now + 2 * 60 * 1000,
      revoked: false,
      isInside: true,
      lastScanCheckpoint: null,
      lastScanAt: null,
    },
    {
      id: 'USR-1003',
      dropdownLabel: 'User 3: Lab Admin (Allowed: Main Gate, Robotics Lab, Server Room)',
      name: 'Dr. Marcus Chen',
      role: 'Lab Admin',
      department: 'Systems & Infrastructure',
      allowedZones: ['Main Gate', 'Robotics Lab', 'Server Room'],
      expiresAt: now + 24 * 60 * 60 * 1000,
      revoked: false,
      isInside: false,
      lastScanCheckpoint: null,
      lastScanAt: null,
    },
  ];
};

export const createInitialEquipment = (): EquipmentItem[] => {
  const now = Date.now();
  return [
    {
      id: 'EQ-101',
      name: 'Oscilloscope',
      category: 'Signal Diagnostics',
      checkedOutById: null,
      checkedOutByName: null,
      checkedOutAt: null,
    },
    {
      id: 'EQ-102',
      name: 'Robotics Arm Kit',
      category: 'Actuation & Kinematics',
      checkedOutById: null,
      checkedOutByName: null,
      checkedOutAt: null,
    },
    {
      id: 'EQ-103',
      name: 'Raspberry Pi Cluster',
      category: 'Edge Computing',
      checkedOutById: 'USR-1001',
      checkedOutByName: 'Aarav Mehta',
      checkedOutAt: now - 25 * 60 * 1000,
    },
    {
      id: 'EQ-104',
      name: 'LiDAR Sensor',
      category: 'Autonomous Navigation',
      checkedOutById: null,
      checkedOutByName: null,
      checkedOutAt: null,
    },
  ];
};

export const createInitialLogs = (): LogEntry[] => {
  const now = Date.now();
  return [
    {
      id: 'ALT-INIT-901',
      kind: 'ALERT',
      rule: 'Unauthorized zone access attempt',
      severity: 'CRITICAL',
      userId: 'USR-1002',
      userName: 'Elena Vance',
      userRole: 'Visitor',
      checkpoint: 'Server Room',
      reason: 'Visitor attempted entry at Server Room (Allowed: Main Gate ONLY).',
      timestamp: now - 4 * 60 * 1000,
      resolved: false,
    },
    {
      id: 'ALT-INIT-902',
      kind: 'ALERT',
      rule: 'Unauthorized zone access attempt',
      severity: 'HIGH',
      userId: 'USR-1001',
      userName: 'Aarav Mehta',
      userRole: 'Student',
      checkpoint: 'Server Room',
      reason: 'Student pass denied at Server Room (Clearance required: Lab Admin).',
      timestamp: now - 11 * 60 * 1000,
      resolved: false,
    },
    {
      id: 'LOG-INIT-1004',
      kind: 'ACTIVITY',
      type: 'GATE',
      userId: 'USR-1002',
      userName: 'Elena Vance',
      locationOrItem: 'Main Entrance Gate',
      action: 'ACCESS GRANTED (QR)',
      status: 'GRANTED',
      details: 'Valid Visitor pass at Main Gate',
      timestamp: now - 2 * 60 * 1000,
    },
    {
      id: 'LOG-INIT-1003',
      kind: 'ACTIVITY',
      type: 'GATE',
      userId: 'USR-1002',
      userName: 'Elena Vance',
      locationOrItem: 'Server Room',
      action: 'ACCESS DENIED (QR)',
      status: 'DENIED',
      details: 'Unauthorized zone access attempt',
      timestamp: now - 4 * 60 * 1000,
    },
    {
      id: 'LOG-INIT-1002',
      kind: 'ACTIVITY',
      type: 'EQUIPMENT',
      userId: 'USR-1001',
      userName: 'Aarav Mehta',
      locationOrItem: 'EQ-103: Raspberry Pi Cluster',
      action: 'CHECKED OUT',
      status: 'INFO',
      details: 'Checked out via Lab Kiosk',
      timestamp: now - 25 * 60 * 1000,
    },
    {
      id: 'LOG-INIT-1001',
      kind: 'ACTIVITY',
      type: 'GATE',
      userId: 'USR-1001',
      userName: 'Aarav Mehta',
      locationOrItem: 'Main Entrance Gate',
      action: 'ACCESS GRANTED (NFC)',
      status: 'GRANTED',
      details: 'Campus entry logged',
      timestamp: now - 35 * 60 * 1000,
    },
  ];
};
