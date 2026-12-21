import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderLock, Search } from 'lucide-react';
import { evidenceApi } from '../services/api.js';
import { VerificationBadge } from '../components/Badge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx';
import { formatBytes, formatDateTime, getErrorMessage } from '../utils/formatters.js';

export const EvidenceVaultPage = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvidence = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await evidenceApi.list({
        search: search.trim() || undefined,
        verificationStatus: statusFilter || undefined,
        limit: 50,
      });
      setItems(data.data.items);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load evidence vault.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-white">Digital Evidence Vault</h2>
        <p className="text-sm text-slate-400">
          Private GridFS-backed evidence storage with SHA-256 cryptographic hashing.
        </p>
      </div>

      <div className="glass-panel flex flex-col gap-3 rounded-xl p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Evidence ID, title, filename, or SHA-256 hash..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field sm:w-52"
          aria-label="Filter by verification status"
        >
          <option value="">All Verification States</option>
          <option value="pending">Pending Check</option>
          <option value="verified">Hash Verified</option>
          <option value="mismatch">Hash Mismatch</option>
          <option value="missing">File Missing</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={FolderLock}
          title="No evidence records found"
          description="Open an incident to upload harmless sample evidence artifacts with automatic SHA-256 hashing."
          action={
            <Link to="/incidents" className="btn-primary">
              Browse Incidents
            </Link>
          }
        />
      ) : (
        <div className="glass-panel overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-slate-800 bg-[#0d1424] text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Evidence ID</th>
                  <th className="px-4 py-3">Title & File</th>
                  <th className="px-4 py-3">Incident</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Integrity</th>
                  <th className="px-4 py-3">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {items.map((ev) => (
                  <tr key={ev._id} className="transition hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-xs text-cyan-400">
                      <Link to={`/evidence/${ev._id}`} className="hover:underline">
                        {ev.evidenceId}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/evidence/${ev._id}`}
                        className="font-medium text-slate-100 hover:text-cyan-300"
                      >
                        {ev.title}
                      </Link>
                      <p className="text-xs text-slate-500">{ev.originalFilename}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-300">
                      {ev.incident ? (
                        <Link
                          to={`/incidents/${ev.incident._id}`}
                          className="text-cyan-400 hover:underline"
                        >
                          {ev.incident.incidentId}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{formatBytes(ev.fileSize)}</td>
                    <td className="px-4 py-3">
                      <VerificationBadge status={ev.verificationStatus} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {formatDateTime(ev.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
