import { SEVERITY_STYLES, STATUS_STYLES, VERIFICATION_STYLES } from '../utils/constants.js';

export const SeverityBadge = ({ severity }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
      SEVERITY_STYLES[severity] || 'border-slate-600 bg-slate-800 text-slate-300'
    }`}
  >
    {severity}
  </span>
);

export const StatusBadge = ({ status }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
      STATUS_STYLES[status] || 'border-slate-600 bg-slate-800 text-slate-300'
    }`}
  >
    {status}
  </span>
);

export const VerificationBadge = ({ status }) => {
  const labels = {
    pending: 'Pending Check',
    verified: 'Hash Verified',
    mismatch: 'Hash Mismatch',
    missing: 'File Missing',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        VERIFICATION_STYLES[status] || VERIFICATION_STYLES.pending
      }`}
    >
      {labels[status] || status}
    </span>
  );
};
