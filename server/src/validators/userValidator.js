import { z } from 'zod';
import { ACCOUNT_STATUS, ROLES } from '../utils/constants.js';

export const updateUserRoleSchema = z.object({
  role: z.enum(Object.values(ROLES)),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(Object.values(ACCOUNT_STATUS)),
});
