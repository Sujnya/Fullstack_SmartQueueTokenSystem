import ServiceCenter from '../models/ServiceCenter.js';
import Service from '../models/Service.js';
import Counter from '../models/Counter.js';
import { logActivity } from '../services/activityLogService.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getServiceCenters = asyncHandler(async (req, res) => {
  const { type, city, activeOnly } = req.query;
  const filter = {};

  if (type) filter.type = type;
  if (city) filter.city = new RegExp(city, 'i');
  if (activeOnly === 'true') filter.isActive = true;

  const centers = await ServiceCenter.find(filter).sort({ createdAt: -1 }).lean();

  const centersWithCounts = await Promise.all(
    centers.map(async (center) => {
      const [servicesCount, countersCount] = await Promise.all([
        Service.countDocuments({ serviceCenter: center._id, isActive: true }),
        Counter.countDocuments({ serviceCenter: center._id, isActive: true }),
      ]);
      return {
        ...center,
        servicesCount,
        countersCount,
      };
    })
  );

  res.status(200).json({
    success: true,
    count: centersWithCounts.length,
    data: centersWithCounts,
  });
});

export const getServiceCenterById = asyncHandler(async (req, res) => {
  const center = await ServiceCenter.findById(req.params.id).lean();
  if (!center) {
    throw new ApiError(404, 'Service center not found.');
  }

  const [services, counters] = await Promise.all([
    Service.find({ serviceCenter: center._id }).sort({ name: 1 }).lean(),
    Counter.find({ serviceCenter: center._id })
      .populate('assignedOperator', 'name email')
      .populate('services', 'name code')
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      ...center,
      services,
      counters,
    },
  });
});

export const createServiceCenter = asyncHandler(async (req, res) => {
  const center = await ServiceCenter.create({
    ...req.body,
    createdBy: req.user._id,
  });

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'SERVICE_CENTER_CREATED',
    entityType: 'service_center',
    entityId: center._id,
    serviceCenter: center._id,
    details: { name: center.name, code: center.code },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Service center created successfully.',
    data: center,
  });
});

export const updateServiceCenter = asyncHandler(async (req, res) => {
  const center = await ServiceCenter.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!center) {
    throw new ApiError(404, 'Service center not found.');
  }

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'SERVICE_CENTER_UPDATED',
    entityType: 'service_center',
    entityId: center._id,
    serviceCenter: center._id,
    details: { name: center.name },
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Service center updated successfully.',
    data: center,
  });
});

export const deleteServiceCenter = asyncHandler(async (req, res) => {
  const center = await ServiceCenter.findById(req.params.id);
  if (!center) {
    throw new ApiError(404, 'Service center not found.');
  }

  center.isActive = false;
  await center.save();

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'SERVICE_CENTER_DEACTIVATED',
    entityType: 'service_center',
    entityId: center._id,
    serviceCenter: center._id,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Service center deactivated successfully.',
  });
});
