import Counter from '../models/Counter.js';
import ServiceCenter from '../models/ServiceCenter.js';
import User from '../models/User.js';
import { logActivity } from '../services/activityLogService.js';
import { broadcastQueueUpdate } from '../services/queueService.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getCounters = asyncHandler(async (req, res) => {
  const { serviceCenter, status, service } = req.query;
  const filter = {};
  if (serviceCenter) filter.serviceCenter = serviceCenter;
  if (status) filter.status = status;
  if (service) filter.services = service;

  const counters = await Counter.find(filter)
    .populate('serviceCenter', 'name code type city')
    .populate('services', 'name code averageServiceMinutes')
    .populate('assignedOperator', 'name email phone role')
    .populate('currentToken', 'tokenNumber status priority customer calledAt')
    .sort({ counterNumber: 1 });

  res.status(200).json({
    success: true,
    count: counters.length,
    data: counters,
  });
});

export const getMyCounter = asyncHandler(async (req, res) => {
  let counter = await Counter.findOne({ assignedOperator: req.user._id, isActive: true })
    .populate('serviceCenter', 'name code type city')
    .populate('services', 'name code averageServiceMinutes')
    .populate({
      path: 'currentToken',
      populate: [
        { path: 'customer', select: 'name email phone' },
        { path: 'service', select: 'name code' },
      ],
    });

  if (!counter && req.user.assignedCounter) {
    counter = await Counter.findById(req.user.assignedCounter)
      .populate('serviceCenter', 'name code type city')
      .populate('services', 'name code averageServiceMinutes')
      .populate({
        path: 'currentToken',
        populate: [
          { path: 'customer', select: 'name email phone' },
          { path: 'service', select: 'name code' },
        ],
      });
  }

  res.status(200).json({
    success: true,
    data: counter,
  });
});

export const createCounter = asyncHandler(async (req, res) => {
  const { serviceCenter, counterNumber, name, services, assignedOperator, status } = req.body;

  const center = await ServiceCenter.findById(serviceCenter);
  if (!center) {
    throw new ApiError(404, 'Service center not found.');
  }

  if (assignedOperator) {
    const op = await User.findById(assignedOperator);
    if (!op || !['operator', 'admin'].includes(op.role)) {
      throw new ApiError(400, 'Assigned user must have operator or admin role.');
    }
  }

  const counter = await Counter.create({
    serviceCenter,
    counterNumber,
    name: name || counterNumber,
    services: services || [],
    assignedOperator: assignedOperator || null,
    status: status || 'open',
  });

  if (assignedOperator) {
    await User.findByIdAndUpdate(assignedOperator, {
      assignedCounter: counter._id,
      assignedServiceCenter: serviceCenter,
    });
  }

  await counter.populate([
    { path: 'serviceCenter', select: 'name code' },
    { path: 'services', select: 'name code' },
    { path: 'assignedOperator', select: 'name email' },
  ]);

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'COUNTER_CREATED',
    entityType: 'counter',
    entityId: counter._id,
    serviceCenter,
    counter: counter._id,
    details: { counterNumber: counter.counterNumber },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Counter created successfully.',
    data: counter,
  });
});

export const updateCounter = asyncHandler(async (req, res) => {
  const existing = await Counter.findById(req.params.id);
  if (!existing) {
    throw new ApiError(404, 'Counter not found.');
  }

  const { assignedOperator } = req.body;
  if (assignedOperator !== undefined) {
    if (existing.assignedOperator && existing.assignedOperator.toString() !== assignedOperator) {
      await User.findByIdAndUpdate(existing.assignedOperator, {
        $set: { assignedCounter: null },
      });
    }

    if (assignedOperator) {
      const op = await User.findById(assignedOperator);
      if (!op || !['operator', 'admin'].includes(op.role)) {
        throw new ApiError(400, 'Assigned user must have operator or admin role.');
      }
      await User.findByIdAndUpdate(assignedOperator, {
        $set: {
          assignedCounter: existing._id,
          assignedServiceCenter: req.body.serviceCenter || existing.serviceCenter,
        },
      });
    }
  }

  const counter = await Counter.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  })
    .populate('serviceCenter', 'name code')
    .populate('services', 'name code')
    .populate('assignedOperator', 'name email')
    .populate('currentToken', 'tokenNumber status');

  for (const srv of counter.services) {
    await broadcastQueueUpdate(srv._id);
  }

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'COUNTER_UPDATED',
    entityType: 'counter',
    entityId: counter._id,
    serviceCenter: counter.serviceCenter?._id,
    counter: counter._id,
    details: { counterNumber: counter.counterNumber, status: counter.status },
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Counter updated successfully.',
    data: counter,
  });
});

export const updateCounterStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const counter = await Counter.findById(req.params.id);
  if (!counter) {
    throw new ApiError(404, 'Counter not found.');
  }

  const isAdmin = req.user.role === 'admin';
  const isOwner =
    counter.assignedOperator &&
    counter.assignedOperator.toString() === req.user._id.toString();

  if (!isAdmin && !isOwner) {
    throw new ApiError(403, 'You are not authorized to change this counter status.');
  }

  counter.status = status;
  await counter.save();

  for (const srvId of counter.services) {
    await broadcastQueueUpdate(srvId);
  }

  res.status(200).json({
    success: true,
    message: `Counter status changed to ${status}.`,
    data: counter,
  });
});

export const deleteCounter = asyncHandler(async (req, res) => {
  const counter = await Counter.findById(req.params.id);
  if (!counter) {
    throw new ApiError(404, 'Counter not found.');
  }

  if (counter.assignedOperator) {
    await User.findByIdAndUpdate(counter.assignedOperator, { assignedCounter: null });
  }

  await Counter.findByIdAndDelete(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Counter deleted successfully.',
  });
});
