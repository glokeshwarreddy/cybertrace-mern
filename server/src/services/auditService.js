import { AuditLog } from '../models/AuditLog.js';

export const recordAuditEvent = async ({
  actorId,
  action,
  entityType,
  entityId,
  entityCode = '',
  incidentId = null,
  metadata = {},
}) => {
  if (!actorId || !action || !entityType || !entityId) {
    return null;
  }

  return AuditLog.create({
    actor: actorId,
    action,
    entityType,
    entityId,
    entityCode,
    incidentId,
    metadata,
  });
};
