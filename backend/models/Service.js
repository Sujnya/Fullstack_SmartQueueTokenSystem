import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    serviceCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCenter',
      required: [true, 'Service center is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: [120, 'Service name cannot exceed 120 characters'],
    },
    code: {
      type: String,
      required: [true, 'Service prefix code is required'],
      uppercase: true,
      trim: true,
      maxlength: [10, 'Service code cannot exceed 10 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    averageServiceMinutes: {
      type: Number,
      default: 10,
      min: [1, 'Average service time must be at least 1 minute'],
      max: [240, 'Average service time cannot exceed 240 minutes'],
    },
    maxDailyTokens: {
      type: Number,
      default: 200,
      min: [1, 'Max daily tokens must be at least 1'],
      max: [5000, 'Max daily tokens cannot exceed 5000'],
    },
    priorityEnabled: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

serviceSchema.index({ serviceCenter: 1, code: 1 }, { unique: true });

const Service = mongoose.model('Service', serviceSchema);
export default Service;
