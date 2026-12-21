import { z } from 'zod';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from '../utils/constants.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;
const dateOnlyRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
const isoDatePrefixRegex = /^(\d{4})-(\d{2})-(\d{2})T/;

const isValidCalendarDate = (year, month, day) => {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const isValidDetectionDateString = (value) => {
  const dateOnlyMatch = dateOnlyRegex.exec(value);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return isValidCalendarDate(Number(y), Number(m), Number(d));
  }

  const datetimeCheck = z.string().datetime({ offset: true }).safeParse(value);
  if (!datetimeCheck.success) return false;

  const isoPrefixMatch = isoDatePrefixRegex.exec(value);
  if (!isoPrefixMatch) return false;
  const [, y, m, d] = isoPrefixMatch;
  if (!isValidCalendarDate(Number(y), Number(m), Number(d))) return false;

  return !Number.isNaN(Date.parse(value));
};

const detectionDateSchema = z
  .string()
  .refine(isValidDetectionDateString, {
    message: 'Detection date must be a valid calendar date (YYYY-MM-DD) or ISO-8601 timestamp.',
  })
  .optional();

export const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters.').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(5000),
  category: z.enum(INCIDENT_CATEGORIES),
  severity: z.enum(INCIDENT_SEVERITIES),
  affectedSystem: z.string().trim().min(2, 'Affected system is required.').max(200),
  detectionDate: detectionDateSchema,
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
    detectionDate: detectionDateSchema,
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
