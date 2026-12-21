import mongoose from 'mongoose';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from '../utils/constants.js';

const incidentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    category: {
      type: String,
      enum: INCIDENT_CATEGORIES,
      required: [true, 'Incident category is required'],
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      required: [true, 'Incident severity is required'],
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'Open',
      required: true,
    },
    affectedSystem: {
      type: String,
      required: [true, 'Affected system is required'],
      trim: true,
      maxlength: [200, 'Affected system cannot exceed 200 characters'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedInvestigator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    detectionDate: {
      type: Date,
      required: [true, 'Detection date is required'],
      default: Date.now,
    },
    resolutionSummary: {
      type: String,
      trim: true,
      maxlength: [3000, 'Resolution summary cannot exceed 3000 characters'],
      default: '',
    },
    archived: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

incidentSchema.index({ status: 1, severity: 1, archived: 1 });
incidentSchema.index({ category: 1, createdAt: -1 });
incidentSchema.index({ assignedInvestigator: 1, archived: 1 });
incidentSchema.index({ createdBy: 1, archived: 1 });
incidentSchema.index({ detectionDate: -1 });
incidentSchema.index({
  incidentId: 'text',
  title: 'text',
  description: 'text',
  affectedSystem: 'text',
});

export const Incident = mongoose.model('Incident', incidentSchema);
