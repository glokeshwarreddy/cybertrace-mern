export const ROLES = {
  ADMIN: 'administrator',
  INVESTIGATOR: 'investigator',
};

export const INCIDENT_CATEGORIES = [
  'Phishing',
  'Malware',
  'Unauthorized access',
  'Data breach',
  'Network attack',
  'Suspicious activity',
  'Insider threat',
  'Other',
];

export const INCIDENT_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

export const INCIDENT_STATUSES = ['Open', 'Investigating', 'Contained', 'Resolved', 'Closed'];

export const ALLOWED_STATUS_TRANSITIONS = {
  Open: ['Investigating'],
  Investigating: ['Contained', 'Open'],
  Contained: ['Resolved', 'Investigating'],
  Resolved: ['Closed', 'Investigating'],
  Closed: ['Investigating'],
};

export const SEVERITY_STYLES = {
  Low: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  Medium: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  High: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  Critical: 'border-red-500/40 bg-red-500/15 text-red-300',
};

export const STATUS_STYLES = {
  Open: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  Investigating: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  Contained: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  Resolved: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  Closed: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
};

export const VERIFICATION_STYLES = {
  pending: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
  verified: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  mismatch: 'border-red-500/40 bg-red-500/15 text-red-300',
  missing: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
};
