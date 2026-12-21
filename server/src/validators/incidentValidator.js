import { z } from 'zod';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from '../utils/constants.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters.').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(5000),
  category: z.enum(INCIDENT_CATEGORIES),
  severity: z.enum(INCIDENT_SEVERITIES),
  affectedSystem: z.string().trim().min(2, 'Affected system is required.').max(200),
  detectionDate: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  assignedInvestigator: z
    .string()
    .regex(objectIdRegex, 'Invalid investigator ID.')
    .nullable()
    .optional(),
  resolutionSummary: z.string().trim().max(3000).optional(),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(160).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    category: z.enum(INCIDENT_CATEGORIES).optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    affectedSystem: z.string().trim().min(2).max(200).optional(),
    detectionDate: z
      .string()
      .datetime({ offset: true })
      .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
      .optional(),
    resolutionSummary: z.string().trim().max(3000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const updateStatusSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
  resolutionSummary: z.string().trim().max(3000).optional(),
});

export const assignInvestigatorSchema = z.object({
  investigatorId: z
    .string()
    .regex(objectIdRegex, 'Invalid investigator ID.')
    .nullable(),
});

export const createNoteSchema = z.object({
  content: z
    .string()
    .trim()
    .min(3, 'Note must be at least 3 characters.')
    .max(4000, 'Note cannot exceed 4000 characters.'),
});
