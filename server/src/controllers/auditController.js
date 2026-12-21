import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildIncidentScopeFilter, canAccessIncident, isAdmin } from '../utils/accessControl.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { action, entityType, search = '', page = '1', limit = '30' } = req.query;

  const filter = {};
  if (!isAdmin(req.user)) {
    const accessibleIncidents = await Incident.find(buildIncidentScopeFilter(req.user)).select('_id');
    const accessibleIds = accessibleIncidents.map((i) => i._id);
    filter.$or = [
      { incidentId: mongoose.trusted({ $in: accessibleIds }) },
      { actor: req.user._id },
    ];
  }

  if (action && typeof action === 'string') {
    filter.action = action;
  }
  if (entityType && typeof entityType === 'string') {
    filter.entityType = entityType;
  }

  const trimmedSearch = String(search).trim();
  if (trimmedSearch) {
    const safeRegex = new RegExp(trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$and = [
      ...(filter.$and || []),
      {
        $or: [{ entityCode: safeRegex }, { action: safeRegex }],
      },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    AuditLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      items,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

export const getIncidentActivity = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid incident ID format.', 400, 'INVALID_ID');
  }

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError('Incident not found.', 404, 'INCIDENT_NOT_FOUND');
  }

  if (!canAccessIncident(req.user, incident)) {
    throw new AppError('You are not authorized to view activity for this incident.', 403, 'FORBIDDEN');
  }

  const activity = await AuditLog.find({ incidentId: incident._id })
    .populate('actor', 'name email role')
    .sort({ createdAt: -1 })
    .limit(200);

  res.status(200).json({
    success: true,
    data: { activity },
  });
});
