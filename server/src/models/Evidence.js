import mongoose from 'mongoose';
import { VERIFICATION_STATUSES } from '../utils/constants.js';

const evidenceSchema = new mongoose.Schema(
  {
    evidenceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Evidence title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
      default: '',
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
      maxlength: [255, 'Filename cannot exceed 255 characters'],
    },
    storageRef: {
      type: String,
      required: true,
      unique: true,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    fileSize: {
      type: Number,
      required: true,
      min: [1, 'File size must be greater than 0 bytes'],
    },
    sha256Hash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'SHA-256 hash must be a 64-character lowercase hex string'],
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    collectionDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    lastVerifiedAt: {
      type: Date,
      default: null,
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'pending',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

evidenceSchema.index({ incident: 1, createdAt: -1 });
evidenceSchema.index({ verificationStatus: 1 });
evidenceSchema.index({ uploadedBy: 1 });
evidenceSchema.index({
  evidenceId: 'text',
  title: 'text',
  description: 'text',
  originalFilename: 'text',
});

export const Evidence = mongoose.model('Evidence', evidenceSchema);
