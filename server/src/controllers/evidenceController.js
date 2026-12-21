import mongoose from 'mongoose';
import { Evidence } from '../models/Evidence.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AUDIT_ACTIONS } from '../utils/constants.js';
import { buildIncidentScopeFilter, canAccessIncident, isAdmin } from '../utils/accessControl.js';
import { computeSha256Hex, timingSafeStringEqual } from '../utils/crypto.js';
import { validateEvidenceFile } from '../utils/fileValidation.js';
import { generateEvidenceCode } from '../utils/idGenerator.js';
import {
  deleteFromGridFS,
  openEvidenceDownloadStream,
  readBufferFromGridFS,
  uploadBufferToGridFS,
} from '../services/evidenceStorageService.js';
import { recordAuditEvent } from '../services/auditService.js';

const populateEvidence = (query) =>
  query
    .populate('incident', 'incidentId title severity status createdBy assignedInvestigator archived')
    .populate('uploadedBy', 'name email role');

const getAccessibleIncidentIds = async (user) => {
  if (isAdmin(user)) return null;
  const incidents = await Incident.find(buildIncidentScopeFilter(user)).select('_id');
  return incidents.map((i) => i._id);
};

export const listEvidence = asyncHandler(async (req, res) => {
  const { search = '', verificationStatus, incidentId, page = '1', limit = '20' } = req.query;

  const filter = {};
  const accessibleIds = await getAccessibleIncidentIds(req.user);
  if (accessibleIds !== null) {
    filter.incident = mongoose.trusted({ $in: accessibleIds });
  }

  if (incidentId && mongoose.Types.ObjectId.isValid(incidentId)) {
    const incident = await Incident.findById(incidentId);
    if (!incident || !canAccessIncident(req.user, incident)) {
      throw new AppError('You are not authorized to access evidence for this incident.', 403, 'FORBIDDEN');
    }
    filter.incident = incident._id;
  }

  if (verificationStatus && typeof verificationStatus === 'string') {
    filter.verificationStatus = verificationStatus;
  }

  const trimmedSearch = String(search).trim();
  if (trimmedSearch) {
    const safeRegex = new RegExp(trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { evidenceId: safeRegex },
      { title: safeRegex },
      { description: safeRegex },
      { originalFilename: safeRegex },
      { sha256Hash: safeRegex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    populateEvidence(Evidence.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum)),
    Evidence.countDocuments(filter),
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

export const uploadEvidence = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid incident ID format.', 400, 'INVALID_ID');
  }

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError('Incident not found.', 404, 'INCIDENT_NOT_FOUND');
  }

  if (!canAccessIncident(req.user, incident)) {
    throw new AppError('You are not authorized to upload evidence to this incident.', 403, 'FORBIDDEN');
  }

  if (incident.archived) {
    throw new AppError('Cannot upload evidence to an archived incident.', 400, 'INCIDENT_ARCHIVED');
  }

  const { sanitizedName, mimeType } = validateEvidenceFile(req.file);
  const sha256Hash = computeSha256Hex(req.file.buffer);
  const evidenceId = await generateEvidenceCode();

  const storageRef = await uploadBufferToGridFS({
    buffer: req.file.buffer,
    filename: `${evidenceId}_${sanitizedName}`,
    mimeType,
    metadata: {
      evidenceId,
      incidentId: incident.incidentId,
      uploadedBy: req.user._id.toString(),
    },
  });

  let evidence;
  try {
    evidence = await Evidence.create({
      evidenceId,
      incident: incident._id,
      title: req.body.title,
      description: req.body.description || '',
      originalFilename: sanitizedName,
      storageRef,
      mimeType,
      fileSize: req.file.buffer.length,
      sha256Hash,
      uploadedBy: req.user._id,
      collectionDate: req.body.collectionDate ? new Date(req.body.collectionDate) : new Date(),
      verificationStatus: 'pending',
    });
  } catch (err) {
    await deleteFromGridFS(storageRef).catch(() => {});
    throw err;
  }

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.EVIDENCE_UPLOADED,
    entityType: 'evidence',
    entityId: evidence._id,
    entityCode: evidence.evidenceId,
    incidentId: incident._id,
    metadata: {
      originalFilename: sanitizedName,
      fileSize: req.file.buffer.length,
      mimeType,
      sha256Hash,
    },
  });

  const populated = await populateEvidence(Evidence.findById(evidence._id));
  res.status(201).json({
    success: true,
    data: { evidence: populated },
  });
});

export const getEvidenceById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid evidence ID format.', 400, 'INVALID_ID');
  }

  const evidence = await populateEvidence(Evidence.findById(id));
  if (!evidence) {
    throw new AppError('Evidence record not found.', 404, 'EVIDENCE_NOT_FOUND');
  }

  if (!canAccessIncident(req.user, evidence.incident)) {
    throw new AppError('You are not authorized to access this evidence record.', 403, 'FORBIDDEN');
  }

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.EVIDENCE_ACCESSED,
    entityType: 'evidence',
    entityId: evidence._id,
    entityCode: evidence.evidenceId,
    incidentId: evidence.incident._id,
    metadata: { originalFilename: evidence.originalFilename },
  });

  res.status(200).json({
    success: true,
    data: { evidence },
  });
});

export const downloadEvidence = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid evidence ID format.', 400, 'INVALID_ID');
  }

  const evidence = await populateEvidence(Evidence.findById(id));
  if (!evidence) {
    throw new AppError('Evidence record not found.', 404, 'EVIDENCE_NOT_FOUND');
  }

  if (!canAccessIncident(req.user, evidence.incident)) {
    throw new AppError('You are not authorized to download this evidence file.', 403, 'FORBIDDEN');
  }

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.EVIDENCE_DOWNLOADED,
    entityType: 'evidence',
    entityId: evidence._id,
    entityCode: evidence.evidenceId,
    incidentId: evidence.incident._id,
    metadata: { originalFilename: evidence.originalFilename, sha256Hash: evidence.sha256Hash },
  });

  const safeDownloadName = evidence.originalFilename.replace(/["\\\r\n]/g, '_');
  res.setHeader('Content-Type', evidence.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Evidence-SHA256', evidence.sha256Hash);

  const downloadStream = openEvidenceDownloadStream(evidence.storageRef);
  downloadStream.on('error', () => {
    if (!res.headersSent) {
      res.status(404).json({
        success: false,
        error: {
          code: 'EVIDENCE_FILE_MISSING',
          message: 'Stored evidence file could not be found in the vault.',
        },
      });
    } else {
      res.end();
    }
  });
  downloadStream.pipe(res);
});

export const verifyEvidenceIntegrity = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid evidence ID format.', 400, 'INVALID_ID');
  }

  const evidence = await populateEvidence(Evidence.findById(id));
  if (!evidence) {
    throw new AppError('Evidence record not found.', 404, 'EVIDENCE_NOT_FOUND');
  }

  if (!canAccessIncident(req.user, evidence.incident)) {
    throw new AppError('You are not authorized to verify this evidence record.', 403, 'FORBIDDEN');
  }

  let computedHash = null;
  let status = 'missing';
  let matched = false;

  try {
    const fileBuffer = await readBufferFromGridFS(evidence.storageRef);
    computedHash = computeSha256Hex(fileBuffer);
    matched = timingSafeStringEqual(computedHash, evidence.sha256Hash);
    status = matched ? 'verified' : 'mismatch';
  } catch {
    status = 'missing';
    matched = false;
  }

  evidence.verificationStatus = status;
  evidence.lastVerifiedAt = new Date();
  await evidence.save();

  await recordAuditEvent({
    actorId: req.user._id,
    action: matched
      ? AUDIT_ACTIONS.EVIDENCE_VERIFIED
      : AUDIT_ACTIONS.EVIDENCE_INTEGRITY_MISMATCH,
    entityType: 'evidence',
    entityId: evidence._id,
    entityCode: evidence.evidenceId,
    incidentId: evidence.incident._id,
    metadata: {
      expectedHash: evidence.sha256Hash,
      computedHash,
      verificationStatus: status,
    },
  });

  res.status(200).json({
    success: true,
    data: {
      evidenceId: evidence.evidenceId,
      verificationStatus: status,
      matched,
      expectedHash: evidence.sha256Hash,
      computedHash,
      verifiedAt: evidence.lastVerifiedAt,
      disclaimer:
        'SHA-256 verification confirms whether stored file bytes match the recorded hash; it does not independently establish legal authenticity.',
    },
  });
});
