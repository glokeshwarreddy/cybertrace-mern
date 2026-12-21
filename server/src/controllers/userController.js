import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACCOUNT_STATUS, AUDIT_ACTIONS } from '../utils/constants.js';
import { recordAuditEvent } from '../services/auditService.js';

export const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.status(200).json({
    success: true,
    data: {
      users: users.map((u) => u.toSafeJSON()),
    },
  });
});

export const listActiveInvestigators = asyncHandler(async (_req, res) => {
  const users = await User.find({ status: ACCOUNT_STATUS.ACTIVE })
    .select('name email role status')
    .sort({ name: 1 });
  res.status(200).json({
    success: true,
    data: { users },
  });
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid user ID format.', 400, 'INVALID_ID');
  }

  if (id === req.user._id.toString()) {
    throw new AppError('Administrators cannot modify their own role.', 400, 'SELF_ROLE_CHANGE_BLOCKED');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  const previousRole = user.role;
  user.role = req.body.role;
  await user.save();

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
    entityType: 'user',
    entityId: user._id,
    entityCode: user.email,
    metadata: { from: previousRole, to: user.role },
  });

  res.status(200).json({
    success: true,
    data: { user: user.toSafeJSON() },
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid user ID format.', 400, 'INVALID_ID');
  }

  if (id === req.user._id.toString()) {
    throw new AppError('Administrators cannot deactivate their own account.', 400, 'SELF_DEACTIVATION_BLOCKED');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  const previousStatus = user.status;
  user.status = req.body.status;
  await user.save();

  await recordAuditEvent({
    actorId: req.user._id,
    action: AUDIT_ACTIONS.USER_STATUS_CHANGED,
    entityType: 'user',
    entityId: user._id,
    entityCode: user.email,
    metadata: { from: previousStatus, to: user.status },
  });

  res.status(200).json({
    success: true,
    data: { user: user.toSafeJSON() },
  });
});
