import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    serviceCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCenter',
      required: [true, 'Service center is required'],
      index: true,
    },
    counterNumber: {
      type: String,
      required: [true, 'Counter number is required'],
      trim: true,
      maxlength: [30, 'Counter number cannot exceed 30 characters'],
    },
    name: {
      type: String,
      trim: true,
      maxlength: [100, 'Counter name cannot exceed 100 characters'],
      default: '',
    },
    services: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Service',
      },
    ],
    assignedOperator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'paused', 'closed'],
      default: 'closed',
      index: true,
    },
    currentToken: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Token',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

counterSchema.index({ serviceCenter: 1, counterNumber: 1 }, { unique: true });

const Counter = mongoose.model('Counter', counterSchema);
export default Counter;
