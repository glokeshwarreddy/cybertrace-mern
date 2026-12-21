import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { reportApi } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { VerificationBadge } from '../components/Badge.jsx';
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx';
import { formatActionLabel, formatBytes, formatDateTime, getErrorMessage } from '../utils/formatters.js';

export const ReportsPage = () => {
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await reportApi.summary();
        setReport(data.data);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to generate report summary.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const response = await reportApi.exportCsv();
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `cybertrace-incidents-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Incident CSV exported.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export CSV.'));
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error) {
    return (
      <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Security Reports</h2>
          <p className="text-sm text-slate-400">
            Generated {formatDateTime(report.generatedAt)} from authorized MongoDB records.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4" /> Print Summary
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="btn-primary"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* Totals */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Active Incidents', value: report.totals.activeIncidents },
          { label: 'Archived Incidents', value: report.totals.archivedIncidents },
          { label: 'Evidence Items', value: report.totals.evidenceItems },
          { label: 'Verified Evidence', value: report.totals.verifiedEvidence },
          { label: 'Hash Mismatches', value: report.totals.mismatchedEvidence },
        ].map((card) => (
          <div key={card.label} className="glass-panel print-surface rounded-xl p-4">
            <p className="text-xs text-slate-400">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-white">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Breakdowns */}
      <div className="grid gap-6 md:grid-cols-3">
        {[
          { title: 'Severity Breakdown', rows: report.severityBreakdown },
          { title: 'Status Breakdown', rows: report.statusBreakdown },
          { title: 'Category Breakdown', rows: report.categoryBreakdown },
        ].map((section) => (
          <div key={section.title} className="glass-panel print-surface rounded-xl p-5">
            <h3 className="mb-3 text-sm font-semibold text-white">{section.title}</h3>
            {section.rows.length === 0 ? (
              <p className="text-xs text-slate-500">No records.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {section.rows.map((item) => (
                  <li key={item.label} className="flex items-center justify-between">
                    <span className="text-slate-300">{item.label}</span>
                    <span className="font-mono text-cyan-400">{item.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {/* Activity Summary */}
      <div className="glass-panel print-surface rounded-xl p-5">
        <h3 className="mb-3 text-sm font-semibold text-white">Investigation Activity Summary</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {report.activitySummary.map((item) => (
            <div
              key={item.action}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0d1424]/70 px-3 py-2 text-xs"
            >
              <span className="text-slate-300">{formatActionLabel(item.action)}</span>
              <span className="font-mono text-cyan-400">{item.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Evidence Inventory */}
      <div className="glass-panel print-surface overflow-hidden rounded-xl">
        <div className="border-b border-slate-800 px-5 py-4">
          <h3 className="text-sm font-semibold text-white">Evidence Inventory</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[#0d1424] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Evidence ID</th>
                <th className="px-4 py-3">Incident</th>
                <th className="px-4 py-3">Filename</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {report.evidenceInventory.map((ev) => (
                <tr key={ev._id}>
                  <td className="px-4 py-3 font-mono text-cyan-400">{ev.evidenceId}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">
                    {ev.incident?.incidentId || '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-200">{ev.originalFilename}</td>
                  <td className="px-4 py-3 text-slate-400">{formatBytes(ev.fileSize)}</td>
                  <td className="px-4 py-3">
                    <VerificationBadge status={ev.verificationStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
