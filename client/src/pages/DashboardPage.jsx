import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  FolderLock,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardApi } from '../services/api.js';
import { SeverityBadge, StatusBadge } from '../components/Badge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { StatCardSkeleton } from '../components/LoadingSkeleton.jsx';
import { formatActionLabel, formatDateTime, getErrorMessage } from '../utils/formatters.js';

const SEVERITY_COLORS = {
  Low: '#22C55E',
  Medium: '#F59E0B',
  High: '#F97316',
  Critical: '#EF4444',
};

const tooltipStyle = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#f1f5f9',
  fontSize: '12px',
};

export const DashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [trends, setTrends] = useState([]);
  const [trendDays, setTrendDays] = useState(14);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (days = trendDays) => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, trendsRes] = await Promise.all([
        dashboardApi.stats(),
        dashboardApi.trends(days),
      ]);
      setStats(statsRes.data.data);
      setTrends(trendsRes.data.data.series);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard telemetry.'));
    } finally {
      setLoading(false);
    }
  }, [trendDays]);

  useEffect(() => {
    loadDashboard(trendDays);
  }, [loadDashboard, trendDays]);

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <StatCardSkeleton />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-xl border border-slate-800 bg-slate-800/40" />
          <div className="h-72 animate-pulse rounded-xl border border-slate-800 bg-slate-800/40" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-center">
        <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-red-400" />
        <h2 className="text-base font-semibold text-red-100">Dashboard Unavailable</h2>
        <p className="mt-1 text-sm text-red-200/80">{error}</p>
        <button type="button" onClick={() => loadDashboard()} className="btn-secondary mt-4">
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  const summary = stats?.summary || {};
  const cards = [
    { label: 'Total Incidents', value: summary.totalIncidents ?? 0, icon: ShieldAlert, color: 'text-cyan-400' },
    { label: 'Open', value: summary.openIncidents ?? 0, icon: Activity, color: 'text-sky-400' },
    { label: 'Critical', value: summary.criticalIncidents ?? 0, icon: AlertOctagon, color: 'text-red-400' },
    { label: 'Investigating', value: summary.investigatingIncidents ?? 0, icon: AlertTriangle, color: 'text-amber-400' },
    { label: 'Resolved / Closed', value: summary.resolvedIncidents ?? 0, icon: CheckCircle2, color: 'text-emerald-400' },
    { label: 'Evidence Records', value: summary.totalEvidence ?? 0, icon: FolderLock, color: 'text-indigo-400' },
  ];

  const severityData = (stats?.severityDistribution || []).filter((d) => d.count > 0);
  const statusData = stats?.statusDistribution || [];
  const hasStatusData = statusData.some((d) => d.count > 0);

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Operations Overview</h2>
          <p className="text-sm text-slate-400">Live metrics derived from MongoDB records.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadDashboard(trendDays)}
            className="btn-secondary"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link to="/incidents/new" className="btn-primary">
            <Plus className="h-4 w-4" /> Log Incident
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="glass-panel rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{label}</span>
              <Icon className={`h-4 w-4 ${color}`} />
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-white">{value}</p>
          </div>
        ))}
      </div>

      {/* Trends chart */}
      <div className="glass-panel rounded-xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Incident Trend Over Time</h3>
            <p className="text-xs text-slate-400">Daily recorded incidents vs critical severity</p>
          </div>
          <div
            className="flex gap-1 rounded-lg border border-slate-800 bg-[#0d1424] p-1"
            role="group"
            aria-label="Incident trend date range"
          >
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setTrendDays(d)}
                aria-pressed={trendDays === d}
                aria-label={`Show incident trend for the last ${d} days`}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  trendDays === d
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trends}>
              <defs>
                <linearGradient id="cyanFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#64748b" fontSize={12} />
              <YAxis allowDecimals={false} stroke="#64748b" fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="incidents"
                name="Total Incidents"
                stroke="#22D3EE"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#cyanFill)"
              />
              <Area
                type="monotone"
                dataKey="critical"
                name="Critical"
                stroke="#EF4444"
                strokeWidth={2}
                fillOpacity={0.12}
                fill="#EF4444"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Distributions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-xl p-5">
          <h3 className="mb-4 text-sm font-semibold text-white">Severity Distribution</h3>
          {severityData.length === 0 ? (
            <EmptyState
              title="No incident data yet"
              description="Log your first incident to populate severity analytics."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityData}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={4}
                  >
                    {severityData.map((entry) => (
                      <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] || '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-panel rounded-xl p-5">
          <h3 className="mb-4 text-sm font-semibold text-white">Status Distribution</h3>
          {!hasStatusData ? (
            <EmptyState
              title="No status data yet"
              description="Log your first incident to populate status analytics."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#64748b" fontSize={12} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Incidents" fill="#22D3EE" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Incidents & Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Recently Created Incidents</h3>
            <Link to="/incidents" className="text-xs font-medium text-cyan-400 hover:text-cyan-300">
              View all →
            </Link>
          </div>
          {!stats?.recentIncidents?.length ? (
            <EmptyState
              icon={ShieldAlert}
              title="No incidents recorded"
              description="Create a cybersecurity incident to start tracking."
              action={
                <Link to="/incidents/new" className="btn-primary">
                  <Plus className="h-4 w-4" /> Log Incident
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {stats.recentIncidents.map((inc) => (
                <Link
                  key={inc._id}
                  to={`/incidents/${inc._id}`}
                  className="block rounded-lg border border-slate-800/80 bg-[#0d1424]/70 p-3.5 transition hover:border-cyan-500/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-cyan-400">{inc.incidentId}</span>
                    <div className="flex items-center gap-1.5">
                      <SeverityBadge severity={inc.severity} />
                      <StatusBadge status={inc.status} />
                    </div>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-100">{inc.title}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {inc.category} • {formatDateTime(inc.createdAt)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Recent Chain of Custody Activity</h3>
            <Link
              to="/chain-of-custody"
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Timeline →
            </Link>
          </div>
          {!stats?.recentActivity?.length ? (
            <EmptyState
              icon={Activity}
              title="No recent activity"
              description="Actions on incidents and evidence will appear chronologically here."
            />
          ) : (
            <ul className="space-y-3">
              {stats.recentActivity.map((log) => (
                <li
                  key={log._id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#0d1424]/70 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-100">
                      {formatActionLabel(log.action)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {log.actor?.name || 'System'}
                      {log.entityCode ? ` • ${log.entityCode}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-500">
                    {formatDateTime(log.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
