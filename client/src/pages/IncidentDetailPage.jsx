import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  FolderLock,
  MessageSquarePlus,
  Printer,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { evidenceApi, incidentApi, userApi } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { SeverityBadge, StatusBadge, VerificationBadge } from '../components/Badge.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx';
import { ALLOWED_STATUS_TRANSITIONS } from '../utils/constants.js';
import {
  formatActionLabel,
  formatBytes,
  formatDateTime,
  getErrorMessage,
} from '../utils/formatters.js';

export const IncidentDetailPage = () => {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [incident, setIncident] = useState(null);
  const [notes, setNotes] = useState([]);
  const [activity, setActivity] = useState([]);
  const [evidence, setEvidence] = useState([]);
  const [investigators, setInvestigators] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [nextStatus, setNextStatus] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [uploadForm, setUploadForm] = useState({ title: '', description: '', file: null });
  const [uploading, setUploading] = useState(false);

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [incRes, notesRes, actRes, evRes] = await Promise.all([
        incidentApi.get(id),
        incidentApi.notes(id),
        incidentApi.activity(id),
        evidenceApi.list({ incidentId: id, limit: 50 }),
      ]);
      const inc = incRes.data.data.incident;
      setIncident(inc);
      setResolutionSummary(inc.resolutionSummary || '');
      const permitted = ALLOWED_STATUS_TRANSITIONS[inc.status] || [];
      setNextStatus(permitted[0] || '');
      setNotes(notesRes.data.data.notes);
      setActivity(actRes.data.data.activity);
      setEvidence(evRes.data.data.items);

      if (isAdmin) {
        const usersRes = await userApi.investigators();
        setInvestigators(usersRes.data.data.users);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load incident details.'));
    } finally {
      setLoading(false);
    }
  }, [id, isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!nextStatus) return;
    setUpdatingStatus(true);
    try {
      await incidentApi.updateStatus(id, {
        status: nextStatus,
        resolutionSummary: resolutionSummary.trim(),
      });
      toast.success(`Status updated to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAssign = async (investigatorId) => {
    try {
      await incidentApi.assign(id, investigatorId || null);
      toast.success('Assigned investigator updated.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to assign investigator.'));
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (noteContent.trim().length < 3) {
      toast.error('Investigation note must be at least 3 characters.');
      return;
    }
    setSavingNote(true);
    try {
      await incidentApi.addNote(id, noteContent.trim());
      setNoteContent('');
      toast.success('Investigation note added.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save note.'));
    } finally {
      setSavingNote(false);
    }
  };

  const handleUploadEvidence = async (e) => {
    e.preventDefault();
    if (!uploadForm.file || uploadForm.title.trim().length < 3) {
      toast.error('Provide an evidence title (3+ chars) and select a permitted file.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', uploadForm.title.trim());
      fd.append('description', uploadForm.description.trim());
      fd.append('file', uploadForm.file);
      const { data } = await incidentApi.uploadEvidence(id, fd);
      toast.success(`Uploaded ${data.data.evidence.evidenceId} with SHA-256 hash.`);
      setUploadForm({ title: '', description: '', file: null });
      const fileInput = document.getElementById('evidence-file-input');
      if (fileInput) fileInput.value = '';
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Evidence upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const handleArchive = async () => {
    setArchiving(true);
    try {
      await incidentApi.archive(id);
      toast.success('Incident archived.');
      setArchiveOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to archive incident.'));
    } finally {
      setArchiving(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={8} />;

  if (error || !incident) {
    return (
      <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6">
        <p className="text-sm text-red-200">{error || 'Incident not found.'}</p>
        <Link to="/incidents" className="btn-secondary mt-4">
          Back to Incidents
        </Link>
      </div>
    );
  }

  const permittedNext = ALLOWED_STATUS_TRANSITIONS[incident.status] || [];

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-cyan-400"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Incidents
        </Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4" /> Print Report
          </button>
          {isAdmin && !incident.archived && (
            <button type="button" onClick={() => setArchiveOpen(true)} className="btn-danger">
              <Archive className="h-4 w-4" /> Archive
            </button>
          )}
        </div>
      </div>

      {/* Incident Overview */}
      <div className="glass-panel print-surface rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-sm font-semibold text-cyan-400">
            {incident.incidentId}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {incident.archived && (
              <span className="rounded-full border border-slate-600 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                Archived
              </span>
            )}
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
          </div>
        </div>

        <h2 className="mt-3 text-2xl font-bold text-white">{incident.title}</h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
          {incident.description}
        </p>

        <dl className="mt-6 grid gap-4 border-t border-slate-800 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500">Category</dt>
            <dd className="mt-1 font-medium text-slate-200">{incident.category}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Affected System</dt>
            <dd className="mt-1 font-mono text-xs text-slate-200">{incident.affectedSystem}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Detected</dt>
            <dd className="mt-1 text-slate-200">{formatDateTime(incident.detectionDate)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Assigned Investigator</dt>
            <dd className="mt-1 text-slate-200">
              {isAdmin && !incident.archived ? (
                <select
                  value={incident.assignedInvestigator?._id || ''}
                  onChange={(e) => handleAssign(e.target.value)}
                  className="input-field py-1.5 text-xs"
                  aria-label="Assign investigator"
                >
                  <option value="">Unassigned</option>
                  {investigators.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              ) : (
                incident.assignedInvestigator?.name || 'Unassigned'
              )}
            </dd>
          </div>
        </dl>

        {incident.resolutionSummary && (
          <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Resolution Summary
            </h3>
            <p className="mt-1 text-sm text-slate-200">{incident.resolutionSummary}</p>
          </div>
        )}
      </div>

      {/* Status Transition Controls */}
      {!incident.archived && permittedNext.length > 0 && (
        <form onSubmit={handleStatusUpdate} className="no-print glass-panel rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white">Workflow Status Transition</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
              className="input-field"
              aria-label="Next status"
            >
              {permittedNext.map((s) => (
                <option key={s} value={s}>
                  Move to: {s}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={resolutionSummary}
              onChange={(e) => setResolutionSummary(e.target.value)}
              placeholder="Optional resolution summary..."
              className="input-field sm:col-span-2"
            />
          </div>
          <div className="mt-3 flex justify-end">
            <button type="submit" disabled={updatingStatus} className="btn-primary">
              {updatingStatus ? 'Updating...' : 'Update Status'}
            </button>
          </div>
        </form>
      )}

      {/* Evidence Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <FolderLock className="h-4 w-4 text-cyan-400" /> Associated Digital Evidence
            </h3>
            <span className="text-xs text-slate-400">{evidence.length} item(s)</span>
          </div>

          {evidence.length === 0 ? (
            <p className="text-sm text-slate-400">No evidence uploaded for this incident yet.</p>
          ) : (
            <div className="space-y-3">
              {evidence.map((ev) => (
                <Link
                  key={ev._id}
                  to={`/evidence/${ev._id}`}
                  className="block rounded-lg border border-slate-800 bg-[#0d1424]/70 p-3.5 transition hover:border-cyan-500/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-cyan-400">{ev.evidenceId}</span>
                    <VerificationBadge status={ev.verificationStatus} />
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-100">{ev.title}</p>
                  <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                    SHA-256: {ev.sha256Hash}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {ev.originalFilename} • {formatBytes(ev.fileSize)}
                  </p>
                </Link>
              ))}
            </div>
          )}

          {!incident.archived && (
            <form onSubmit={handleUploadEvidence} className="no-print mt-5 space-y-3 border-t border-slate-800 pt-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Upload className="h-3.5 w-3.5" /> Upload Synthetic Evidence
              </h4>
              <input
                type="text"
                value={uploadForm.title}
                onChange={(e) => setUploadForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Evidence title (e.g., Auth log excerpt)"
                className="input-field"
              />
              <input
                type="text"
                value={uploadForm.description}
                onChange={(e) => setUploadForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Brief description (optional)"
                className="input-field"
              />
              <input
                id="evidence-file-input"
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.log,.csv,.json"
                onChange={(e) => setUploadForm((f) => ({ ...f, file: e.target.files?.[0] || null }))}
                className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-lg file:border file:border-slate-700 file:bg-slate-800 file:px-3 file:py-2 file:text-xs file:font-medium file:text-slate-100 hover:file:bg-slate-700"
              />
              <p className="text-[11px] text-slate-500">
                Allowed: PNG, JPG, WEBP, PDF, TXT, LOG, CSV, JSON. Max 10 MB. Stored privately in GridFS.
              </p>
              <button type="submit" disabled={uploading} className="btn-primary w-full">
                <ShieldCheck className="h-4 w-4" />
                {uploading ? 'Hashing & Uploading...' : 'Upload & Generate SHA-256'}
              </button>
            </form>
          )}
        </div>

        {/* Investigation Notes */}
        <div className="glass-panel rounded-xl p-5">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <MessageSquarePlus className="h-4 w-4 text-cyan-400" /> Investigation Notes
          </h3>

          <form onSubmit={handleAddNote} className="no-print mb-4 space-y-2">
            <textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Record observations or investigation progress (append-only)..."
              className="input-field"
            />
            <button type="submit" disabled={savingNote} className="btn-secondary w-full">
              {savingNote ? 'Saving Note...' : 'Add Note'}
            </button>
          </form>

          {notes.length === 0 ? (
            <p className="text-sm text-slate-400">No investigation notes recorded yet.</p>
          ) : (
            <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
              {notes.map((n) => (
                <div key={n._id} className="rounded-lg border border-slate-800 bg-[#0d1424]/70 p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-medium text-cyan-300">{n.author?.name || 'User'}</span>
                    <span>{formatDateTime(n.createdAt)}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{n.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Incident Activity Timeline */}
      <div className="glass-panel print-surface rounded-xl p-5">
        <h3 className="mb-4 text-sm font-semibold text-white">Incident Chain of Custody Timeline</h3>
        {activity.length === 0 ? (
          <p className="text-sm text-slate-400">No activity recorded yet.</p>
        ) : (
          <ol className="space-y-3 border-l border-slate-700 pl-4">
            {activity.map((event) => (
              <li key={event._id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-cyan-400 ring-4 ring-[#111827]" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-100">
                    {formatActionLabel(event.action)}
                  </p>
                  <span className="text-xs text-slate-500">{formatDateTime(event.createdAt)}</span>
                </div>
                <p className="text-xs text-slate-400">
                  By {event.actor?.name || 'System'} ({event.actor?.role || 'system'})
                  {event.entityCode ? ` • ${event.entityCode}` : ''}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>

      <ConfirmDialog
        open={archiveOpen}
        title="Archive Incident"
        message={`Are you sure you want to archive ${incident.incidentId}? Archived incidents become read-only and are preserved in audit records.`}
        confirmLabel="Archive Incident"
        loading={archiving}
        onConfirm={handleArchive}
        onCancel={() => setArchiveOpen(false)}
      />
    </div>
  );
};
