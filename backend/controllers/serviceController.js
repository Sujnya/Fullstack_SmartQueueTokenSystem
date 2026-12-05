import Service from '../models/Service.js';
import ServiceCenter from '../models/ServiceCenter.js';
import Token from '../models/Token.js';
import { logActivity } from '../services/activityLogService.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getSessionDateString } from '../utils/dateUtils.js';

export const getServices = asyncHandler(async (req, res) => {
  const { serviceCenter, activeOnly } = req.query;
  const filter = {};
  if (serviceCenter) filter.serviceCenter = serviceCenter;
  if (activeOnly === 'true') filter.isActive = true;

  const services = await Service.find(filter)
    .populate('serviceCenter', 'name code type city')
    .sort({ createdAt: -1 })
    .lean();

  const today = getSessionDateString();
  const servicesWithQueueCounts = await Promise.all(
    services.map(async (srv) => {
      const [waitingCount, servingCount] = await Promise.all([
        Token.countDocuments({ service: srv._id, sessionDate: today, status: 'waiting' }),
        Token.countDocuments({
          service: srv._id,
          sessionDate: today,
          status: { $in: ['called', 'serving'] },
        }),
      ]);
      return {
        ...srv,
        waitingCount,
        servingCount,
      };
    })
  );

  res.status(200).json({
    success: true,
    count: servicesWithQueueCounts.length,
    data: servicesWithQueueCounts,
  });
});

export const getServiceById = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id).populate(
    'serviceCenter',
    'name code type city address'
  );
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  res.status(200).json({
    success: true,
    data: service,
  });
});

export const createService = asyncHandler(async (req, res) => {
  const center = await ServiceCenter.findById(req.body.serviceCenter);
  if (!center) {
    throw new ApiError(404, 'Service center not found.');
  }

  const service = await Service.create(req.body);
  await service.populate('serviceCenter', 'name code type city');

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'SERVICE_CREATED',
    entityType: 'service',
    entityId: service._id,
    serviceCenter: center._id,
    service: service._id,
    details: { name: service.name, code: service.code },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Service category created successfully.',
    data: service,
  });
});

export const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate('serviceCenter', 'name code type city');

  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'SERVICE_UPDATED',
    entityType: 'service',
    entityId: service._id,
    serviceCenter: service.serviceCenter?._id,
    service: service._id,
    details: { name: service.name },
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Service category updated successfully.',
    data: service,
  });
});

export const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  await Service.findByIdAndDelete(req.params.id);

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'SERVICE_DELETED',
    entityType: 'service',
    entityId: service._id,
    serviceCenter: service.serviceCenter,
    service: service._id,
    details: { name: service.name, code: service.code },
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Service category deleted successfully.',
  });
});
