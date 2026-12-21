import mongoose from 'mongoose';

const investigationNoteSchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Note content is required'],
      trim: true,
      minlength: [3, 'Note must be at least 3 characters'],
      maxlength: [4000, 'Note cannot exceed 4000 characters'],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

investigationNoteSchema.index({ incident: 1, createdAt: -1 });

// Enforce append-only semantics at the Mongoose middleware layer
investigationNoteSchema.pre(['updateOne', 'findOneAndUpdate', 'deleteOne', 'findOneAndDelete'], function () {
  throw new Error('Investigation notes are append-only and cannot be modified or deleted.');
});

export const InvestigationNote = mongoose.model('InvestigationNote', investigationNoteSchema);
