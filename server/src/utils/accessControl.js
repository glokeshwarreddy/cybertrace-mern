import { ROLES } from './constants.js';

export const isAdmin = (user) => user?.role === ROLES.ADMIN;

export const canAccessIncident = (user, incident) => {
  if (!user || !incident) return false;
  if (isAdmin(user)) return true;

  const userId = user._id.toString();
  const createdById = incident.createdBy?._id
    ? incident.createdBy._id.toString()
    : incident.createdBy?.toString();
  const assignedId = incident.assignedInvestigator?._id
    ? incident.assignedInvestigator._id.toString()
    : incident.assignedInvestigator?.toString();

  return createdById === userId || assignedId === userId;
};

export const buildIncidentScopeFilter = (user) => {
  if (isAdmin(user)) return {};
  return {
    $or: [{ createdBy: user._id }, { assignedInvestigator: user._id }],
  };
};
