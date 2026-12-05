import Counter from '../models/Counter.js';
import QueueSession from '../models/QueueSession.js';
import Service from '../models/Service.js';
import Token from '../models/Token.js';
import {
  emitToAdmin,
  emitToCenter,
  emitToCounter,
  emitToService,
} from '../socket/index.js';
import ApiError from '../utils/ApiError.js';
import { getSessionDateString } from '../utils/dateUtils.js';
import { logActivity } from './activityLogService.js';
import { createNotification, notifyApproachingCustomers } from './notificationService.js';

export const getOrCreateDailySession = async (
  serviceCenterId,
  serviceId,
  sessionDate = getSessionDateString()
) => {
  const service = await Service.findById(serviceId).select('averageServiceMinutes');
  const defaultAvg = service?.averageServiceMinutes || 10;

  const session = await QueueSession.findOneAndUpdate(
    { serviceCenter: serviceCenterId, service: serviceId, sessionDate },
    {
      $setOnInsert: {
        serviceCenter: serviceCenterId,
        service: serviceId,
        sessionDate,
        status: 'active',
        averageServiceMinutes: defaultAvg,
      },
    },
    { new: true, upsert: true }
  );

  return session;
};

export const getLiveQueueSnapshot = async (
  serviceId,
  sessionDate = getSessionDateString()
) => {
  const service = await Service.findById(serviceId)
    .populate('serviceCenter', 'name code type city address openingTime closingTime')
    .lean();

  if (!service) {
    throw new ApiError(404, 'Service not found');
  }

  const [session, currentServingTokens, waitingTokens, skippedTokens, counters] =
    await Promise.all([
      QueueSession.findOne({
        serviceCenter: service.serviceCenter._id,
        service: service._id,
        sessionDate,
      }).lean(),
      Token.find({
        service: serviceId,
        sessionDate,
        status: { $in: ['called', 'serving'] },
      })
        .sort({ calledAt: -1 })
        .populate('customer', 'name')
        .populate('counter', 'counterNumber name status')
        .populate('operator', 'name')
        .lean(),
      Token.find({
        service: serviceId,
        sessionDate,
        status: 'waiting',
      })
        .sort({ priorityWeight: -1, sequenceNumber: 1 })
        .select(
          'tokenNumber sequenceNumber priority priorityWeight priorityReason status estimatedWaitMinutes createdAt customer'
        )
        .populate('customer', 'name')
        .lean(),
      Token.find({
        service: serviceId,
        sessionDate,
        status: 'skipped',
      })
        .sort({ skippedAt: -1 })
        .select('tokenNumber sequenceNumber priority status skippedAt recallCount customer counter')
        .populate('customer', 'name')
        .populate('counter', 'counterNumber name')
        .lean(),
      Counter.find({
        services: serviceId,
        isActive: true,
      })
        .populate('assignedOperator', 'name email')
        .populate('currentToken', 'tokenNumber status priority customer')
        .lean(),
    ]);

  const openCountersCount = counters.filter((c) => c.status === 'open').length;
  const avgServiceMinutes =
    session && session.completedTokens >= 2
      ? Math.max(1, Math.round(session.averageServiceMinutes))
      : service.averageServiceMinutes;

  return {
    service,
    sessionDate,
    session: session || {
      sessionDate,
      totalTokens: 0,
      completedTokens: 0,
      cancelledTokens: 0,
      skippedTokens: 0,
      averageServiceMinutes: service.averageServiceMinutes,
      status: 'active',
    },
    currentServing: currentServingTokens,
    waitingQueue: waitingTokens.map((t, index) => ({
      ...t,
      queuePosition: index + 1,
      dynamicWaitMinutes:
        openCountersCount > 0
          ? Math.ceil(((index + 1) * avgServiceMinutes) / Math.max(1, openCountersCount))
          : (index + 1) * avgServiceMinutes,
    })),
    skippedTokens,
    counters,
    stats: {
      waitingCount: waitingTokens.length,
      servingCount: currentServingTokens.length,
      skippedCount: skippedTokens.length,
      openCountersCount,
      averageServiceMinutes: avgServiceMinutes,
    },
    updatedAt: new Date().toISOString(),
  };
};

export const broadcastQueueUpdate = async (
  serviceId,
  sessionDate = getSessionDateString()
) => {
  try {
    const snapshot = await getLiveQueueSnapshot(serviceId, sessionDate);
    const centerId = snapshot.service?.serviceCenter?._id;
    emitToService(serviceId, 'queue:updated', snapshot);
    if (centerId) {
      emitToCenter(centerId, 'queue:updated', snapshot);
    }
    emitToAdmin('queue:updated', {
      serviceId: serviceId.toString(),
      serviceCenterId: centerId?.toString(),
      stats: snapshot.stats,
      updatedAt: snapshot.updatedAt,
    });
    return snapshot;
  } catch (error) {
    console.error('Failed to broadcast queue update:', error.message);
    return null;
  }
};

export const callNextTokenAtomic = async ({
  counterId,
  operatorUser,
  serviceId = null,
  ipAddress = '',
}) => {
  const counter = await Counter.findById(counterId).populate('services', 'name code');
  if (!counter || !counter.isActive) {
    throw new ApiError(404, 'Counter not found or inactive.');
  }

  const isAdmin = operatorUser.role === 'admin';
  const isAssignedOperator =
    counter.assignedOperator &&
    counter.assignedOperator.toString() === operatorUser._id.toString();

  if (!isAdmin && !isAssignedOperator) {
    throw new ApiError(403, 'You are not assigned to operate this counter.');
  }

  // Ensure counter does not already have an active called/serving token
  const activeOnCounter = await Token.findOne({
    counter: counter._id,
    status: { $in: ['called', 'serving'] },
    sessionDate: getSessionDateString(),
  });

  if (activeOnCounter) {
    throw new ApiError(
      409,
      `Counter ${counter.counterNumber} already has active token ${activeOnCounter.tokenNumber} (${activeOnCounter.status}). Please complete or skip it first.`
    );
  }

  let targetServices = counter.services.map((s) => s._id);
  if (serviceId) {
    const allowed = targetServices.some((id) => id.toString() === serviceId.toString());
    if (!allowed) {
      throw new ApiError(400, 'Selected service is not configured for this counter.');
    }
    targetServices = [serviceId];
  }

  if (targetServices.length === 0) {
    throw new ApiError(400, 'No services are assigned to this counter.');
  }

  const sessionDate = getSessionDateString();
  let claimedToken = null;

  // Retry loop with atomic findOneAndUpdate to prevent two operators from claiming the same token
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidates = await Token.find({
      service: { $in: targetServices },
      sessionDate,
      status: 'waiting',
    })
      .sort({ priorityWeight: -1, sequenceNumber: 1 })
      .limit(5)
      .select('_id');

    if (candidates.length === 0) {
      break;
    }

    for (const candidate of candidates) {
      const updated = await Token.findOneAndUpdate(
        { _id: candidate._id, status: 'waiting' },
        {
          $set: {
            status: 'called',
            counter: counter._id,
            operator: operatorUser._id,
            calledAt: new Date(),
          },
        },
        { new: true }
      )
        .populate('customer', 'name email phone')
        .populate('service', 'name code')
        .populate('serviceCenter', 'name code')
        .populate('counter', 'counterNumber name');

      if (updated) {
        claimedToken = updated;
        break;
      }
    }

    if (claimedToken) break;
  }

  if (!claimedToken) {
    throw new ApiError(404, 'No waiting tokens available in the queue.');
  }

  await Counter.findByIdAndUpdate(counter._id, {
    $set: { currentToken: claimedToken._id, status: 'open' },
  });

  await createNotification({
    userId: claimedToken.customer._id,
    tokenId: claimedToken._id,
    type: 'called',
    title: `Token ${claimedToken.tokenNumber} Called!`,
    message: `Your token ${claimedToken.tokenNumber} for ${claimedToken.service.name} has been called at ${counter.counterNumber}. Please proceed to the counter immediately.`,
    metadata: {
      tokenNumber: claimedToken.tokenNumber,
      counterId: counter._id.toString(),
      counterNumber: counter.counterNumber,
    },
  });

  await notifyApproachingCustomers(claimedToken.service._id, sessionDate);

  emitToService(claimedToken.service._id, 'token:called', {
    token: claimedToken,
    counter: { _id: counter._id, counterNumber: counter.counterNumber, name: counter.name },
  });
  emitToCounter(counter._id, 'token:called', { token: claimedToken });

  await logActivity({
    actor: operatorUser._id,
    actorRole: operatorUser.role,
    action: 'QUEUE_CALL_NEXT',
    entityType: 'queue',
    entityId: claimedToken._id,
    serviceCenter: claimedToken.serviceCenter._id,
    service: claimedToken.service._id,
    counter: counter._id,
    token: claimedToken._id,
    details: {
      tokenNumber: claimedToken.tokenNumber,
      counterNumber: counter.counterNumber,
    },
    ipAddress,
  });

  await broadcastQueueUpdate(claimedToken.service._id, sessionDate);

  return claimedToken;
};
