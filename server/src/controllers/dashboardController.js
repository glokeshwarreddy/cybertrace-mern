import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { Evidence } from '../models/Evidence.js';
import { Incident } from '../models/Incident.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildIncidentScopeFilter, isAdmin } from '../utils/accessControl.js';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const scopeFilter = buildIncidentScopeFilter(req.user);
  const activeIncidentFilter = { ...scopeFilter, archived: false };

  const accessibleIncidents = await Incident.find(activeIncidentFilter).select('_id');
  const accessibleIds = accessibleIncidents.map((i) => i._id);

  const evidenceFilter = isAdmin(req.user)
    ? {}
    : { incident: mongoose.trusted({ $in: accessibleIds }) };

  const activityFilter = isAdmin(req.user)
    ? {}
    : {
        $or: [
          { incidentId: mongoose.trusted({ $in: accessibleIds }) },
          { actor: req.user._id },
        ],
      };

  const [
    totalIncidents,
    openIncidents,
    criticalIncidents,
    investigatingIncidents,
    resolvedIncidents,
    totalEvidence,
    severityAgg,
    statusAgg,
    recentIncidents,
    recentActivity,
  ] = await Promise.all([
    Incident.countDocuments(activeIncidentFilter),
    Incident.countDocuments({ ...activeIncidentFilter, status: 'Open' }),
    Incident.countDocuments({ ...activeIncidentFilter, severity: 'Critical' }),
    Incident.countDocuments({ ...activeIncidentFilter, status: 'Investigating' }),
    Incident.countDocuments({
      ...activeIncidentFilter,
      status: mongoose.trusted({ $in: ['Resolved', 'Closed'] }),
    }),
    Evidence.countDocuments(evidenceFilter),
    Incident.aggregate([
      { $match: activeIncidentFilter },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: activeIncidentFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.find(activeIncidentFilter)
      .populate('assignedInvestigator', 'name email')
      .sort({ createdAt: -1 })
      .limit(5),
    AuditLog.find(activityFilter)
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .limit(8),
  ]);

  const severityMap = new Map(severityAgg.map((item) => [item._id, item.count]));
  const statusMap = new Map(statusAgg.map((item) => [item._id, item.count]));

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalIncidents,
        openIncidents,
        criticalIncidents,
        investigatingIncidents,
        resolvedIncidents,
        totalEvidence,
      },
      severityDistribution: INCIDENT_SEVERITIES.map((name) => ({
        name,
        count: severityMap.get(name) || 0,
      })),
      statusDistribution: INCIDENT_STATUSES.map((name) => ({
        name,
        count: statusMap.get(name) || 0,
      })),
      recentIncidents,
      recentActivity,
    },
  });
});

export const getDashboardTrends = asyncHandler(async (req, res) => {
  const days = Math.min(90, Math.max(7, parseInt(req.query.days, 10) || 14));
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (days - 1));

  const scopeFilter = buildIncidentScopeFilter(req.user);

  const rawTrends = await Incident.aggregate([
    {
      $match: {
        ...scopeFilter,
        archived: false,
        createdAt: { $gte: since },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
        },
        incidents: { $sum: 1 },
        critical: {
          $sum: { $cond: [{ $eq: ['$severity', 'Critical'] }, 1, 0] },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const trendMap = new Map(rawTrends.map((t) => [t._id, t]));
  const series = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const entry = trendMap.get(key);
    series.push({
      date: key,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      incidents: entry ? entry.incidents : 0,
      critical: entry ? entry.critical : 0,
    });
  }

  res.status(200).json({
    success: true,
    data: { days, series },
  });
});
