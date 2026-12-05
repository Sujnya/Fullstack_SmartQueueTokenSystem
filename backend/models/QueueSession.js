import mongoose from 'mongoose';

const queueSessionSchema = new mongoose.Schema(
  {
    serviceCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCenter',
      required: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    sessionDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'sessionDate must be YYYY-MM-DD'],
    },
    lastSequenceNumber: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['active', 'closed'],
      default: 'active',
    },
    totalTokens: {
      type: Number,
      default: 0,
      min: 0,
    },
    completedTokens: {
      type: Number,
      default: 0,
      min: 0,
    },
    cancelledTokens: {
      type: Number,
      default: 0,
      min: 0,
    },
    skippedTokens: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalServiceDurationMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    averageServiceMinutes: {
      type: Number,
      default: 10,
      min: 1,
    },
  },
  {
    timestamps: true,
  }
);

queueSessionSchema.index({ serviceCenter: 1, service: 1, sessionDate: 1 }, { unique: true });

const QueueSession = mongoose.model('QueueSession', queueSessionSchema);
export default QueueSession;
