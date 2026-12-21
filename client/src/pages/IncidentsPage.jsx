import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, ShieldAlert } from 'lucide-react';
import { incidentApi } from '../services/api.js';
import { SeverityBadge, StatusBadge } from '../components/Badge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx';
import { INCIDENT_CATEGORIES, INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants.js';
import { formatDateTime, getErrorMessage } from '../utils/formatters.js';

export const IncidentsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [severity, setSeverity] = useState(searchParams.get('severity') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [archived, setArchived] = useState('false');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await incidentApi.list({
        search: search.trim() || undefined,
        status: status || undefined,
        severity: severity || undefined,
        category: category || undefined,
        archived,
        sortBy,
        sortOrder,
        page,
        limit: 10,
      });
      setItems(data.data.items);
      setPagination(data.data.pagination);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to fetch incidents.'));
    } finally {
      setLoading(false);
    }
  }, [search, status, severity, category, archived, sortBy, sortOrder, page]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  useEffect(() => {
    const paramSearch = searchParams.get('search') || '';
    if (paramSearch && paramSearch !== search) {
      setSearch(paramSearch);
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setSeverity('');
    setCategory('');
    setArchived('false');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Incidents</h2>
          <p className="text-sm text-slate-400">
            {pagination.total} record{pagination.total === 1 ? '' : 's'} matching current filters
          </p>
        </div>
        <Link to="/incidents/new" className="btn-primary">
          <Plus className="h-4 w-4" /> Create Incident
        </Link>
      </div>

      {/* Filters */}
      <div className="glass-panel grid gap-3 rounded-xl p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, title, affected system..."
            className="input-field pl-9"
            aria-label="Search incidents"
          />
        </div>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="input-field"
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          {INCIDENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={severity}
          onChange={(e) => {
            setSeverity(e.target.value);
            setPage(1);
          }}
          className="input-field"
          aria-label="Filter by severity"
        >
          <option value="">All Severities</option>
          {INCIDENT_SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="input-field"
          aria-label="Filter by category"
        >
          <option value="">All Categories</option>
          {INCIDENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [field, order] = e.target.value.split(':');
            setSortBy(field);
            setSortOrder(order);
          }}
          className="input-field"
          aria-label="Sort incidents"
        >
          <option value="createdAt:desc">Newest First</option>
          <option value="createdAt:asc">Oldest First</option>
          <option value="detectionDate:desc">Latest Detection</option>
          <option value="title:asc">Title (A–Z)</option>
        </select>

        <div className="flex items-center justify-between gap-2 sm:col-span-2 lg:col-span-6">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => {
                setArchived('false');
                setPage(1);
              }}
              className={`rounded-md px-2.5 py-1 ${
                archived === 'false' ? 'bg-cyan-500/20 text-cyan-300' : 'hover:text-slate-200'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => {
                setArchived('true');
                setPage(1);
              }}
              className={`rounded-md px-2.5 py-1 ${
                archived === 'true' ? 'bg-cyan-500/20 text-cyan-300' : 'hover:text-slate-200'
              }`}
            >
              Archived
            </button>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
          >
            Reset Filters
          </button>
        </div>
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
          icon={ShieldAlert}
          title="No incidents found"
          description="Try adjusting your search criteria or log a new cybersecurity incident."
          action={
            <Link to="/incidents/new" className="btn-primary">
              <Plus className="h-4 w-4" /> Create Incident
            </Link>
          }
        />
      ) : (
        <div className="glass-panel overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-slate-800 bg-[#0d1424] text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Incident ID</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Investigator</th>
                  <th className="px-4 py-3">Detected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {items.map((inc) => (
                  <tr key={inc._id} className="transition hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-xs text-cyan-400">
                      <Link to={`/incidents/${inc._id}`} className="hover:underline">
                        {inc.incidentId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-100">
                      <Link to={`/incidents/${inc._id}`} className="hover:text-cyan-300">
                        {inc.title}
                      </Link>
                      <p className="text-xs font-normal text-slate-500">{inc.affectedSystem}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{inc.category}</td>
                    <td className="px-4 py-3">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inc.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {inc.assignedInvestigator?.name || (
                        <span className="text-slate-500">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {formatDateTime(inc.detectionDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
