export const ROLES = Object.freeze({
  ADMIN: 'administrator',
  INVESTIGATOR: 'investigator',
});

export const ACCOUNT_STATUS = Object.freeze({
  ACTIVE: 'active',
  INACTIVE: 'inactive',
});

export const INCIDENT_CATEGORIES = Object.freeze([
  'Phishing',
  'Malware',
  'Unauthorized access',
  'Data breach',
  'Network attack',
  'Suspicious activity',
  'Insider threat',
  'Other',
]);

export const INCIDENT_SEVERITIES = Object.freeze(['Low', 'Medium', 'High', 'Critical']);

export const INCIDENT_STATUSES = Object.freeze([
  'Open',
  'Investigating',
  'Contained',
  'Resolved',
  'Closed',
]);

// Permitted server-enforced workflow transitions
export const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  Open: ['Investigating'],
  Investigating: ['Contained', 'Open'],
  Contained: ['Resolved', 'Investigating'],
  Resolved: ['Closed', 'Investigating'],
  Closed: ['Investigating'],
});

export const VERIFICATION_STATUSES = Object.freeze([
  'pending',
  'verified',
  'mismatch',
  'missing',
]);

export const AUDIT_ACTIONS = Object.freeze({
  USER_REGISTERED: 'USER_REGISTERED',
  USER_LOGIN: 'USER_LOGIN',
  USER_LOGOUT: 'USER_LOGOUT',
  USER_ROLE_CHANGED: 'USER_ROLE_CHANGED',
  USER_STATUS_CHANGED: 'USER_STATUS_CHANGED',
  INCIDENT_CREATED: 'INCIDENT_CREATED',
  INCIDENT_UPDATED: 'INCIDENT_UPDATED',
  INCIDENT_STATUS_CHANGED: 'INCIDENT_STATUS_CHANGED',
  INVESTIGATOR_ASSIGNED: 'INVESTIGATOR_ASSIGNED',
  INCIDENT_ARCHIVED: 'INCIDENT_ARCHIVED',
  NOTE_ADDED: 'NOTE_ADDED',
  EVIDENCE_UPLOADED: 'EVIDENCE_UPLOADED',
  EVIDENCE_ACCESSED: 'EVIDENCE_ACCESSED',
  EVIDENCE_DOWNLOADED: 'EVIDENCE_DOWNLOADED',
  EVIDENCE_VERIFIED: 'EVIDENCE_VERIFIED',
  EVIDENCE_INTEGRITY_MISMATCH: 'EVIDENCE_INTEGRITY_MISMATCH',
});

export const ALLOWED_EVIDENCE_TYPES = Object.freeze({
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'text/plain': ['.txt', '.log', '.cfg', '.conf', '.ini'],
  'text/csv': ['.csv'],
  'application/json': ['.json'],
  'text/x-log': ['.log'],
});

export const ALLOWED_EXTENSIONS = Object.freeze([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.pdf',
  '.txt',
  '.log',
  '.cfg',
  '.conf',
  '.ini',
  '.csv',
  '.json',
]);

export const AUTH_COOKIE_NAME = 'ct_session';
export const CSRF_COOKIE_NAME = 'ct_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';
