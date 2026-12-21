import { useCallback, useEffect, useState } from 'react';
import { History, Search } from 'lucide-react';
import { auditApi } from '../services/api.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx';
import { formatActionLabel, formatDateTime, getErrorMessage } from '../utils/formatters.js';

export const ChainOfCustodyPage = () => {
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await auditApi.list({
        search: search.trim() || undefined,
        entityType: entityType || undefined,
        limit: 60,
      });
      setItems(data.data.items);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [search, entityType]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-white">Chain of Custody Timeline</h2>
        <p className="text-sm text-slate-400">
          Chronological append-only application-level audit records. Ordinary users cannot edit or
          delete entries.
        </p>
      </div>

      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
        <strong>Transparency Note:</strong> These are application-level audit records protected from
        modification via the API and Mongoose middleware. They are not independently tamper-proof
        against privileged database administrators.
      </div>

      <div className="glass-panel flex flex-col gap-3 rounded-xl p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by action or code (e.g. INC-2026, EVD-2026)..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="input-field sm:w-48"
          aria-label="Filter by entity type"
        >
          <option value="">All Entity Types</option>
          <option value="incident">Incidents</option>
          <option value="evidence">Evidence</option>
          <option value="note">Notes</option>
          <option value="user">Users</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={History}
          title="No audit events found"
          description="System actions on incidents and evidence will be logged automatically."
        />
      ) : (
        <div className="glass-panel rounded-xl p-5">
          <ol className="space-y-4 border-l border-slate-700 pl-5">
            {items.map((log) => (
              <li key={log._id} className="relative">
                <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-cyan-400 ring-4 ring-[#111827]" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-100">
                      {formatActionLabel(log.action)}
                    </span>
                    <span className="rounded border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                      {log.entityType}
                    </span>
                    {log.entityCode && (
                      <span className="font-mono text-xs text-cyan-400">{log.entityCode}</span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500">{formatDateTime(log.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Actor: {log.actor?.name || 'System'} ({log.actor?.email || 'internal'})
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
