import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { Evidence } from '../models/Evidence.js';
import { Incident } from '../models/Incident.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildIncidentScopeFilter, isAdmin } from '../utils/accessControl.js';

const escapeCsvField = (value) => {
  const str = String(value ?? '');
  // Guard against CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
};

export const getReportSummary = asyncHandler(async (req, res) => {
  const scopeFilter = buildIncidentScopeFilter(req.user);
  const incidentFilter = { ...scopeFilter, archived: false };

  const accessibleIncidents = await Incident.find(incidentFilter).select('_id');
  const accessibleIds = accessibleIncidents.map((i) => i._id);

  const evidenceFilter = isAdmin(req.user)
    ? {}
    : { incident: mongoose.trusted({ $in: accessibleIds }) };
  const activityFilter = isAdmin(req.user)
    ? {}
    : { $or: [{ incidentId: { $in: accessibleIds } }, { actor: req.user._id }] };

  const [
    totalIncidents,
    archivedIncidents,
    bySeverity,
    byStatus,
    byCategory,
    evidenceInventory,
    activityByAction,
  ] = await Promise.all([
    Incident.countDocuments(incidentFilter),
    Incident.countDocuments({ ...scopeFilter, archived: true }),
    Incident.aggregate([
      { $match: incidentFilter },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: incidentFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: incidentFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Evidence.find(evidenceFilter)
      .populate('incident', 'incidentId title')
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(100),
    AuditLog.aggregate([
      { $match: activityFilter },
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  res.status(200).json({
    success: true,
    data: {
      generatedAt: new Date().toISOString(),
      totals: {
        activeIncidents: totalIncidents,
        archivedIncidents,
        evidenceItems: evidenceInventory.length,
        verifiedEvidence: evidenceInventory.filter((e) => e.verificationStatus === 'verified').length,
        mismatchedEvidence: evidenceInventory.filter((e) => e.verificationStatus === 'mismatch').length,
      },
      severityBreakdown: bySeverity.map((x) => ({ label: x._id, count: x.count })),
      statusBreakdown: byStatus.map((x) => ({ label: x._id, count: x.count })),
      categoryBreakdown: byCategory.map((x) => ({ label: x._id, count: x.count })),
      activitySummary: activityByAction.map((x) => ({ action: x._id, count: x.count })),
      evidenceInventory,
    },
  });
});

export const exportIncidentsCsv = asyncHandler(async (req, res) => {
  const scopeFilter = buildIncidentScopeFilter(req.user);

  const incidents = await Incident.find({ ...scopeFilter, archived: false })
    .populate('assignedInvestigator', 'name email')
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 });

  const headers = [
    'Incident ID',
    'Title',
    'Category',
    'Severity',
    'Status',
    'Affected System',
    'Assigned Investigator',
    'Created By',
    'Detection Date',
    'Created At',
    'Updated At',
    'Resolution Summary',
  ];

  const rows = incidents.map((inc) =>
    [
      inc.incidentId,
      inc.title,
      inc.category,
      inc.severity,
      inc.status,
      inc.affectedSystem,
      inc.assignedInvestigator?.name || 'Unassigned',
      inc.createdBy?.name || 'Unknown',
      inc.detectionDate ? new Date(inc.detectionDate).toISOString() : '',
      inc.createdAt ? new Date(inc.createdAt).toISOString() : '',
      inc.updatedAt ? new Date(inc.updatedAt).toISOString() : '',
      inc.resolutionSummary || '',
    ]
      .map(escapeCsvField)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\r\n');
  const filename = `cybertrace-incidents-${new Date().toISOString().slice(0, 10)}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(csv);
});
