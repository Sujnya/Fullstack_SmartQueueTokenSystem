import mongoose from 'mongoose';

export const PRIORITY_WEIGHTS = {
  normal: 0,
  priority: 1,
  emergency: 2,
};

const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    serviceCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCenter',
      required: true,
      index: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QueueSession',
      required: true,
      index: true,
    },
    sessionDate: {
      type: String,
      required: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    counter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Counter',
      default: null,
      index: true,
    },
    operator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    priority: {
      type: String,
      enum: ['normal', 'priority', 'emergency'],
      default: 'normal',
    },
    priorityWeight: {
      type: Number,
      default: 0,
      min: 0,
      max: 2,
    },
    priorityAuthorizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    priorityReason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    status: {
      type: String,
      enum: ['waiting', 'called', 'serving', 'completed', 'skipped', 'cancelled'],
      default: 'waiting',
      index: true,
    },
    verificationCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    qrCodeDataUrl: {
      type: String,
      required: true,
    },
    estimatedWaitMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    actualServiceMinutes: {
      type: Number,
      default: null,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    servingStartedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    skippedAt: {
      type: Date,
      default: null,
    },
    recallCount: {
      type: Number,
      default: 0,
    },
    transferredFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Counter',
      default: null,
    },
    transferredAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    approachingNotified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Unique token number within service center, service, and daily session scope
tokenSchema.index(
  { serviceCenter: 1, service: 1, sessionDate: 1, tokenNumber: 1 },
  { unique: true }
);

tokenSchema.index({ session: 1, sequenceNumber: 1 }, { unique: true });

// Atomic duplicate active token prevention per customer, service, and day
tokenSchema.index(
  { customer: 1, service: 1, sessionDate: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['waiting', 'called', 'serving'] },
    },
  }
);

// Queue ordering index (priority first, then FIFO sequence)
tokenSchema.index({ service: 1, sessionDate: 1, status: 1, priorityWeight: -1, sequenceNumber: 1 });

tokenSchema.pre('validate', function syncPriorityWeight(next) {
  this.priorityWeight = PRIORITY_WEIGHTS[this.priority] ?? 0;
  next();
});

const Token = mongoose.model('Token', tokenSchema);
export default Token;
