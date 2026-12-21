import { Router } from 'express';
import {
  listActiveInvestigators,
  listUsers,
  updateUserRole,
  updateUserStatus,
} from '../controllers/userController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import { updateUserRoleSchema, updateUserStatusSchema } from '../validators/userValidator.js';

const router = Router();

router.use(authenticate);

// Admins can view all users and manage roles/statuses
router.get('/', authorize(ROLES.ADMIN), listUsers);
router.get('/investigators', authorize(ROLES.ADMIN), listActiveInvestigators);
router.patch('/:id/role', authorize(ROLES.ADMIN), validate(updateUserRoleSchema), updateUserRole);
router.patch(
  '/:id/status',
  authorize(ROLES.ADMIN),
  validate(updateUserStatusSchema),
  updateUserStatus
);

export default router;
