import mongoose from 'mongoose';
import { Incident } from '../models/Incident.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ALLOWED_STATUS_TRANSITIONS, AUDIT_ACTIONS, ACCOUNT_STATUS } from '../utils/constants.js';
import { buildIncidentScopeFilter, canAccessIncident, isAdmin } from '../utils/accessControl.js';
import { generateIncidentCode } from '../utils/idGenerator.js';
import { recordAuditEvent } from '../services/auditService.js';

const populateIncident = (query) =>
  query
    .populate('createdBy', 'name email role')
    .populate('assignedInvestigator', 'name email role status')
    .populate('archivedBy', 'name email');

const findIncidentOrFail = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid incident ID format.', 400, 'INVALID_ID');
  }
  const incident = await populateIncident(Incident.findById(id));
  if (!incident) {
    throw new AppError('Incident not found.', 404, 'INCIDENT_NOT_FOUND');
  }
  return incident;
};

export const listIncidents = asyncHandler(async (req, res) => {
  const {
    search = '',
    status,
    severity,
    category,
    archived = 'false',
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = '1',
    limit = '10',
  } = req.query;

  const filter = {
    ...buildIncidentScopeFilter(req.user),
  };

  if (archived === 'true') {
    filter.archived = true;
  } else if (archived === 'false') {
    filter.archived = false;
  }

  if (status && typeof status === 'string') {
    filter.status = status;
  }
  if (severity && typeof severity === 'string') {
    filter.severity = severity;
  }
  if (category && typeof category === 'string') {
    filter.category = category;
  }

  const trimmedSearch = String(search).trim();
  if (trimmedSearch) {
    const safeRegex = new RegExp(trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$and = [
      ...(filter.$and || []),
      {
        $or: [
          { incidentId: safeRegex },
          { title: safeRegex },
          { description: safeRegex },
          { affectedSystem: safeRegex },
        ],
      },
    ];
  }

  const allowedSortFields = new Set([
    'createdAt',
    'updatedAt',
    'detectionDate',
    'severity',
    'status',
    'incidentId',
    'title',
  ]);
  const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const direction = sortOrder === 'asc' ? 1 : -1;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    populateIncident(
      Incident.find(filter)
        .sort({ [sortField]: direction })
        .skip(skip)
        .limit(limitNum)
    ),
    Incident.countDocuments(filter),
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

export const createIncident = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    category,
    severity,
    affectedSystem,
    detectionDate,
    assignedInvestigator,
    resolutionSummary,
  } = req.body;

  let assigneeId = req.user._id;
  if (assignedInvestigator !== undefined) {
    if (!isAdmin(req.user) && assignedInvestigator && assignedInvestigator !== req.user._id.toString()) {
      throw new AppError(
        'Only administrators can assign incidents to other investigators.',
        403,
        'FORBIDDEN'
      );
    }
    if (assignedInvestigator) {
      const targetUser = await User.findById(assignedInvestigator);
      if (!targetUser || targetUser.status !== ACCOUNT_STATUS.ACTIVE) {
        throw new AppError('Assigned investigator does not exist or is inactive.', 400, 'INVALID_ASSIGNEE');
      }
      assigneeId = targetUser._id;
    } else {
      assigneeId = null;
    }
  }

  const incidentId = await generateIncidentCode();

  const incident = await Incident.create({
    incidentId,
    title,
    description,
    category,
    severity,
    status: 'Open',
    affectedSystem,
    detectionDate: detectionDate ? new Date(detectionDate) : new Date(),
    createdBy: req.user._id,
    assignedInvestigator: assigneeId,
    resolutionSummary: resolutionSummary || '',
  });

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.INCIDENT_CREATED,
    entityType: 'incident',
    entityId: incident._id,
    entityCode: incident.incidentId,
    incidentId: incident._id,
    metadata: {
      severity: incident.severity,
      category: incident.category,
      status: incident.status,
    },
  });

  const populated = await findIncidentOrFail(incident._id.toString());
  res.status(201).json({
    success: true,
    data: { incident: populated },
  });
});

export const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await findIncidentOrFail(req.params.id);

  if (!canAccessIncident(req.user, incident)) {
    throw new AppError('You are not authorized to view this incident.', 403, 'FORBIDDEN');
  }

  res.status(200).json({
    success: true,
    data: { incident },
  });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const incident = await findIncidentOrFail(req.params.id);

  if (!canAccessIncident(req.user, incident)) {
    throw new AppError('You are not authorized to edit this incident.', 403, 'FORBIDDEN');
  }

  if (incident.archived) {
    throw new AppError('Archived incidents cannot be modified.', 400, 'INCIDENT_ARCHIVED');
  }

  const updates = { ...req.body };
  if (updates.detectionDate) {
    updates.detectionDate = new Date(updates.detectionDate);
  }

  const changedFields = Object.keys(updates);
  Object.assign(incident, updates);
  await incident.save();

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.INCIDENT_UPDATED,
    entityType: 'incident',
    entityId: incident._id,
    entityCode: incident.incidentId,
    incidentId: incident._id,
    metadata: { changedFields },
  });

  const populated = await findIncidentOrFail(incident._id.toString());
  res.status(200).json({
    success: true,
    data: { incident: populated },
  });
});

export const updateIncidentStatus = asyncHandler(async (req, res) => {
  const incident = await findIncidentOrFail(req.params.id);

  if (!canAccessIncident(req.user, incident)) {
    throw new AppError('You are not authorized to update this incident status.', 403, 'FORBIDDEN');
  }

  if (incident.archived) {
    throw new AppError('Archived incidents cannot change status.', 400, 'INCIDENT_ARCHIVED');
  }

  const { status: nextStatus, resolutionSummary } = req.body;
  const currentStatus = incident.status;

  if (currentStatus === nextStatus) {
    throw new AppError(`Incident is already in "${currentStatus}" status.`, 400, 'STATUS_UNCHANGED');
  }

  const permitted = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  if (!permitted.includes(nextStatus)) {
    throw new AppError(
      `Invalid status transition from "${currentStatus}" to "${nextStatus}". Permitted next states: ${permitted.join(', ')}.`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  incident.status = nextStatus;
  if (typeof resolutionSummary === 'string') {
    incident.resolutionSummary = resolutionSummary;
  }
  await incident.save();

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.INCIDENT_STATUS_CHANGED,
    entityType: 'incident',
    entityId: incident._id,
    entityCode: incident.incidentId,
    incidentId: incident._id,
    metadata: { from: currentStatus, to: nextStatus },
  });

  const populated = await findIncidentOrFail(incident._id.toString());
  res.status(200).json({
    success: true,
    data: { incident: populated },
  });
});

export const assignInvestigator = asyncHandler(async (req, res) => {
  const incident = await findIncidentOrFail(req.params.id);
  const { investigatorId } = req.body;

  let targetUser = null;
  if (investigatorId) {
    targetUser = await User.findById(investigatorId);
    if (!targetUser) {
      throw new AppError('Selected investigator was not found.', 404, 'USER_NOT_FOUND');
    }
    if (targetUser.status !== ACCOUNT_STATUS.ACTIVE) {
      throw new AppError('Cannot assign an inactive user account.', 400, 'ACCOUNT_INACTIVE');
    }
  }

  incident.assignedInvestigator = targetUser ? targetUser._id : null;
  await incident.save();

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.INVESTIGATOR_ASSIGNED,
    entityType: 'incident',
    entityId: incident._id,
    entityCode: incident.incidentId,
    incidentId: incident._id,
    metadata: {
      assignedTo: targetUser ? targetUser.email : 'unassigned',
    },
  });

  const populated = await findIncidentOrFail(incident._id.toString());
  res.status(200).json({
    success: true,
    data: { incident: populated },
  });
});

export const archiveIncident = asyncHandler(async (req, res) => {
  const incident = await findIncidentOrFail(req.params.id);

  incident.archived = true;
  incident.archivedAt = new Date();
  incident.archivedBy = req.user._id;
  await incident.save();

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.INCIDENT_ARCHIVED,
    entityType: 'incident',
    entityId: incident._id,
    entityCode: incident.incidentId,
    incidentId: incident._id,
    metadata: { previousStatus: incident.status },
  });

  const populated = await findIncidentOrFail(incident._id.toString());
  res.status(200).json({
    success: true,
    data: { incident: populated },
  });
});
