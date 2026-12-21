import mongoose from 'mongoose';
import { Incident } from '../models/Incident.js';
import { InvestigationNote } from '../models/InvestigationNote.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AUDIT_ACTIONS } from '../utils/constants.js';
import { canAccessIncident } from '../utils/accessControl.js';
import { recordAuditEvent } from '../services/auditService.js';

export const listNotes = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid incident ID format.', 400, 'INVALID_ID');
  }

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError('Incident not found.', 404, 'INCIDENT_NOT_FOUND');
  }

  if (!canAccessIncident(req.user, incident)) {
    throw new AppError('You are not authorized to view notes for this incident.', 403, 'FORBIDDEN');
  }

  const notes = await InvestigationNote.find({ incident: incident._id })
    .populate('author', 'name email role')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    data: { notes },
  });
});

export const createNote = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid incident ID format.', 400, 'INVALID_ID');
  }

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError('Incident not found.', 404, 'INCIDENT_NOT_FOUND');
  }

  if (!canAccessIncident(req.user, incident)) {
    throw new AppError('You are not authorized to add notes to this incident.', 403, 'FORBIDDEN');
  }

  const note = await InvestigationNote.create({
    incident: incident._id,
    author: req.user._id,
    content: req.body.content,
  });

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.NOTE_ADDED,
    entityType: 'note',
    entityId: note._id,
    entityCode: incident.incidentId,
    incidentId: incident._id,
    metadata: { length: req.body.content.length },
  });

  const populated = await InvestigationNote.findById(note._id).populate('author', 'name email role');
  res.status(201).json({
    success: true,
    data: { note: populated },
  });
});
