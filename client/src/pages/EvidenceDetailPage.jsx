import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ShieldCheck,
} from 'lucide-react';
import { evidenceApi } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { VerificationBadge } from '../components/Badge.jsx';
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx';
import { formatBytes, formatDateTime, getErrorMessage } from '../utils/formatters.js';

export const EvidenceDetailPage = () => {
  const { id } = useParams();
  const toast = useToast();

  const [evidence, setEvidence] = useState(null);
  const [verificationResult, setVerificationResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const loadEvidence = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await evidenceApi.get(id);
      setEvidence(data.data.evidence);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load evidence record.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const { data } = await evidenceApi.verify(id);
      setVerificationResult(data.data);
      if (data.data.matched) {
        toast.success('SHA-256 hash matches stored evidence bytes.');
      } else {
        toast.error('ALERT: Hash mismatch or missing file detected!');
      }
      await loadEvidence();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Integrity check failed.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleDownload = async () => {
    if (!evidence) return;
    setDownloading(true);
    try {
      const response = await evidenceApi.download(id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', evidence.originalFilename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Evidence downloaded securely (action logged).');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Download failed.'));
    } finally {
      setDownloading(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  if (error || !evidence) {
    return (
      <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6">
        <p className="text-sm text-red-200">{error || 'Evidence not found.'}</p>
        <Link to="/evidence" className="btn-secondary mt-4">
          Back to Evidence Vault
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/evidence"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-cyan-400"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Evidence Vault
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleVerify}
            disabled={verifying}
            className="btn-primary"
          >
            <ShieldCheck className="h-4 w-4" />
            {verifying ? 'Verifying...' : 'Verify SHA-256 Integrity'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Preparing...' : 'Download File'}
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-sm font-semibold text-cyan-400">
            {evidence.evidenceId}
          </span>
          <VerificationBadge status={evidence.verificationStatus} />
        </div>
        <h2 className="mt-3 text-2xl font-bold text-white">{evidence.title}</h2>
        {evidence.description && (
          <p className="mt-2 text-sm text-slate-300">{evidence.description}</p>
        )}

        <dl className="mt-6 grid gap-4 border-t border-slate-800 pt-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Original Filename</dt>
            <dd className="mt-1 font-mono text-xs text-slate-200">{evidence.originalFilename}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Associated Incident</dt>
            <dd className="mt-1">
              {evidence.incident ? (
                <Link
                  to={`/incidents/${evidence.incident._id}`}
                  className="font-mono text-xs text-cyan-400 hover:underline"
                >
                  {evidence.incident.incidentId} — {evidence.incident.title}
                </Link>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">MIME Type & Size</dt>
            <dd className="mt-1 text-slate-200">
              {evidence.mimeType} • {formatBytes(evidence.fileSize)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Uploaded By</dt>
            <dd className="mt-1 text-slate-200">{evidence.uploadedBy?.name || 'Unknown'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Collection Date</dt>
            <dd className="mt-1 text-slate-200">{formatDateTime(evidence.collectionDate)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Last Integrity Check</dt>
            <dd className="mt-1 text-slate-200">
              {evidence.lastVerifiedAt ? formatDateTime(evidence.lastVerifiedAt) : 'Not verified yet'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-slate-500">Recorded SHA-256 Digest</dt>
            <dd className="mt-1 break-all rounded-lg border border-slate-800 bg-[#0d1424] px-3 py-2 font-mono text-xs text-cyan-300">
              {evidence.sha256Hash}
            </dd>
          </div>
        </dl>

        {verificationResult && (
          <div
            className={`mt-6 rounded-xl border p-4 ${
              verificationResult.matched
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-red-500/40 bg-red-500/10'
            }`}
          >
            <div className="flex items-center gap-2">
              {verificationResult.matched ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-red-400" />
              )}
              <h3 className="text-sm font-semibold text-white">
                {verificationResult.matched
                  ? 'Integrity Verified — Hashes Match'
                  : `Integrity Alert — Status: ${verificationResult.verificationStatus}`}
              </h3>
            </div>
            <p className="mt-2 break-all font-mono text-xs text-slate-200">
              Computed: {verificationResult.computedHash || 'Unavailable (file missing)'}
            </p>
            <p className="mt-2 text-xs text-slate-400">{verificationResult.disclaimer}</p>
          </div>
        )}

        <div className="mt-6 rounded-lg border border-slate-800 bg-[#0d1424]/70 p-3.5 text-xs text-slate-400">
          <strong className="text-slate-300">Integrity Notice:</strong> SHA-256 verification
          demonstrates whether the stored file contents match the recorded digest at upload time. It
          does not independently establish legal authenticity or chain of custody prior to upload.
        </div>
      </div>
    </div>
  );
};
