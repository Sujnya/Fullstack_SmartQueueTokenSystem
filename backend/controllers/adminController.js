import ActivityLog from '../models/ActivityLog.js';
import Counter from '../models/Counter.js';
import QueueSession from '../models/QueueSession.js';
import Service from '../models/Service.js';
import ServiceCenter from '../models/ServiceCenter.js';
import Token from '../models/Token.js';
import User from '../models/User.js';
import { logActivity } from '../services/activityLogService.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getSessionDateString } from '../utils/dateUtils.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const sessionDate = req.query.date || getSessionDateString();
  const { serviceCenterId } = req.query;

  const tokenFilter = { sessionDate };
  if (serviceCenterId) tokenFilter.serviceCenter = serviceCenterId;

  const [
    totalCenters,
    totalServices,
    totalCounters,
    openCounters,
    statusBreakdown,
    sessions,
    recentLogs,
  ] = await Promise.all([
    ServiceCenter.countDocuments({ isActive: true }),
    Service.countDocuments({ isActive: true, ...(serviceCenterId ? { serviceCenter: serviceCenterId } : {}) }),
    Counter.countDocuments({ isActive: true, ...(serviceCenterId ? { serviceCenter: serviceCenterId } : {}) }),
    Counter.countDocuments({ isActive: true, status: 'open', ...(serviceCenterId ? { serviceCenter: serviceCenterId } : {}) }),
    Token.aggregate([
      { $match: tokenFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    QueueSession.find({ sessionDate, ...(serviceCenterId ? { serviceCenter: serviceCenterId } : {}) })
      .populate('serviceCenter', 'name code')
      .populate('service', 'name code')
      .lean(),
    ActivityLog.find(serviceCenterId ? { serviceCenter: serviceCenterId } : {})
      .sort({ createdAt: -1 })
      .limit(25)
      .populate('actor', 'name email role')
      .lean(),
  ]);

  const counts = {
    waiting: 0,
    called: 0,
    serving: 0,
    completed: 0,
    skipped: 0,
    cancelled: 0,
  };
  let totalTodayTokens = 0;

  for (const item of statusBreakdown) {
    counts[item._id] = item.count;
    totalTodayTokens += item.count;
  }

  const avgWaitAcrossSessions =
    sessions.length > 0
      ? Math.round(
          sessions.reduce((sum, s) => sum + (s.averageServiceMinutes || 0), 0) / sessions.length
        )
      : 0;

  res.status(200).json({
    success: true,
    data: {
      sessionDate,
      overview: {
        totalCenters,
        totalServices,
        totalCounters,
        openCounters,
        totalTodayTokens,
        activeQueueCount: counts.waiting + counts.called + counts.serving,
        averageServiceMinutes: avgWaitAcrossSessions,
        ...counts,
      },
      sessions,
      recentLogs,
    },
  });
});

export const getAllTokens = asyncHandler(async (req, res) => {
  const { sessionDate, status, serviceCenterId, serviceId, priority } = req.query;
  const filter = {};
  if (sessionDate) filter.sessionDate = sessionDate;
  if (status) filter.status = status;
  if (serviceCenterId) filter.serviceCenter = serviceCenterId;
  if (serviceId) filter.service = serviceId;
  if (priority) filter.priority = priority;

  const tokens = await Token.find(filter)
    .populate('customer', 'name email phone')
    .populate('serviceCenter', 'name code')
    .populate('service', 'name code')
    .populate('counter', 'counterNumber name')
    .populate('operator', 'name')
    .sort({ createdAt: -1 })
    .limit(200);

  res.status(200).json({
    success: true,
    count: tokens.length,
    data: tokens,
  });
});

export const getOperatorsAndUsers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  const filter = {};
  if (role) filter.role = role;

  const users = await User.find(filter)
    .populate('assignedServiceCenter', 'name code')
    .populate('assignedCounter', 'counterNumber name status')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: users.length,
    data: users,
  });
});

export const updateUserAccess = asyncHandler(async (req, res) => {
  const { role, isPriorityEligible, priorityCategory, isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (role !== undefined) user.role = role;
  if (isPriorityEligible !== undefined) user.isPriorityEligible = Boolean(isPriorityEligible);
  if (priorityCategory !== undefined) user.priorityCategory = priorityCategory;
  if (isActive !== undefined) user.isActive = Boolean(isActive);

  await user.save();

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'USER_ACCESS_UPDATED',
    entityType: 'user',
    entityId: user._id,
    details: { role: user.role, isPriorityEligible: user.isPriorityEligible, isActive: user.isActive },
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'User updated successfully.',
    data: user,
  });
});

export const getActivityLogs = asyncHandler(async (req, res) => {
  const { entityType, serviceCenterId, limit = 50 } = req.query;
  const filter = {};
  if (entityType) filter.entityType = entityType;
  if (serviceCenterId) filter.serviceCenter = serviceCenterId;

  const logs = await ActivityLog.find(filter)
    .populate('actor', 'name email role')
    .populate('serviceCenter', 'name code')
    .populate('service', 'name code')
    .populate('counter', 'counterNumber')
    .sort({ createdAt: -1 })
    .limit(Math.min(200, Number(limit) || 50));

  res.status(200).json({
    success: true,
    count: logs.length,
    data: logs,
  });
});
