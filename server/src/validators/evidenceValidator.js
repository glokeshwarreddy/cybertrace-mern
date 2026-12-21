import { z } from 'zod';

export const uploadEvidenceSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Evidence title must be at least 3 characters.')
    .max(160, 'Evidence title cannot exceed 160 characters.'),
  description: z.string().trim().max(2000).optional().default(''),
  collectionDate: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
});
