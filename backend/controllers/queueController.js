import Counter from '../models/Counter.js';
import QueueSession from '../models/QueueSession.js';
import Service from '../models/Service.js';
import Token, { PRIORITY_WEIGHTS } from '../models/Token.js';
import { emitToService } from '../socket/index.js';
import { logActivity } from '../services/activityLogService.js';
import { createNotification, notifyApproachingCustomers } from '../services/notificationService.js';
import {
  broadcastQueueUpdate,
  callNextTokenAtomic,
  getLiveQueueSnapshot,
  getOrCreateDailySession,
} from '../services/queueService.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getSessionDateString } from '../utils/dateUtils.js';

const verifyOperatorOwnership = async (token, user) => {
  if (user.role === 'admin') return;
  if (token.counter) {
    const counter = await Counter.findById(token.counter);
    if (
      counter &&
      counter.assignedOperator &&
      counter.assignedOperator.toString() === user._id.toString()
    ) {
      return;
    }
  }
  if (token.operator && token.operator.toString() === user._id.toString()) {
    return;
  }
  throw new ApiError(403, 'You are not authorized to operate on this token.');
};

export const getLiveQueue = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const sessionDate = req.query.date || getSessionDateString();
  const snapshot = await getLiveQueueSnapshot(serviceId, sessionDate);

  res.status(200).json({
    success: true,
    data: snapshot,
  });
});

export const callNextToken = asyncHandler(async (req, res) => {
  const { counterId, serviceId } = req.body;

  let resolvedCounterId = counterId;
  if (!resolvedCounterId) {
    const myCounter = await Counter.findOne({
      assignedOperator: req.user._id,
      isActive: true,
    });
    if (!myCounter) {
      throw new ApiError(400, 'Please provide counterId or assign a counter to your operator account.');
    }
    resolvedCounterId = myCounter._id;
  }

  const token = await callNextTokenAtomic({
    counterId: resolvedCounterId,
    operatorUser: req.user,
    serviceId,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: `Token ${token.tokenNumber} called to ${token.counter?.counterNumber || 'counter'}.`,
    data: token,
  });
});

export const markTokenServing = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.id)
    .populate('service', 'name code')
    .populate('counter', 'counterNumber name');

  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  await verifyOperatorOwnership(token, req.user);

  if (token.status !== 'called') {
    throw new ApiError(400, `Only "called" tokens can be marked as serving. Current status: ${token.status}.`);
  }

  const updated = await Token.findOneAndUpdate(
    { _id: token._id, status: 'called' },
    { $set: { status: 'serving', servingStartedAt: new Date() } },
    { new: true }
  )
    .populate('customer', 'name email phone')
    .populate('service', 'name code')
    .populate('counter', 'counterNumber name');

  if (!updated) {
    throw new ApiError(409, 'Token status changed concurrently.');
  }

  await createNotification({
    userId: updated.customer._id,
    tokenId: updated._id,
    type: 'serving',
    title: `Now Serving ${updated.tokenNumber}`,
    message: `You are now being served at ${updated.counter?.counterNumber || 'the counter'} for ${updated.service?.name}.`,
    sendMail: false,
  });

  emitToService(updated.service._id, 'token:statusChanged', { token: updated });

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'QUEUE_MARK_SERVING',
    entityType: 'queue',
    entityId: updated._id,
    serviceCenter: updated.serviceCenter,
    service: updated.service._id,
    counter: updated.counter?._id,
    token: updated._id,
    details: { tokenNumber: updated.tokenNumber },
    ipAddress: req.ip,
  });

  await broadcastQueueUpdate(updated.service._id, updated.sessionDate);

  res.status(200).json({
    success: true,
    message: `Token ${updated.tokenNumber} is now serving.`,
    data: updated,
  });
});

export const completeToken = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.id);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  await verifyOperatorOwnership(token, req.user);

  if (!['called', 'serving'].includes(token.status)) {
    throw new ApiError(400, `Cannot complete a token with status "${token.status}".`);
  }

  const completedAt = new Date();
  const startTime = token.servingStartedAt || token.calledAt || token.createdAt;
  const actualServiceMinutes = Math.max(
    1,
    Math.round((completedAt.getTime() - startTime.getTime()) / 60000)
  );

  const updated = await Token.findOneAndUpdate(
    { _id: token._id, status: { $in: ['called', 'serving'] } },
    {
      $set: {
        status: 'completed',
        completedAt,
        actualServiceMinutes,
      },
    },
    { new: true }
  )
    .populate('customer', 'name email')
    .populate('service', 'name code')
    .populate('counter', 'counterNumber name');

  if (!updated) {
    throw new ApiError(409, 'Token was already updated concurrently.');
  }

  if (updated.counter) {
    await Counter.findOneAndUpdate(
      { _id: updated.counter._id, currentToken: updated._id },
      { $set: { currentToken: null } }
    );
  }

  // Update daily session completion & rolling average service duration
  const session = await QueueSession.findByIdAndUpdate(
    updated.session,
    {
      $inc: {
        completedTokens: 1,
        totalServiceDurationMinutes: actualServiceMinutes,
      },
    },
    { new: true }
  );

  if (session && session.completedTokens > 0) {
    const newAvg = Math.max(
      1,
      Math.round((session.totalServiceDurationMinutes / session.completedTokens) * 10) / 10
    );
    session.averageServiceMinutes = newAvg;
    await session.save();
  }

  await createNotification({
    userId: updated.customer._id,
    tokenId: updated._id,
    type: 'completed',
    title: `Service Completed (${updated.tokenNumber})`,
    message: `Your service for token ${updated.tokenNumber} (${updated.service?.name}) has been completed. Thank you for using Smart Queue!`,
    metadata: { tokenNumber: updated.tokenNumber, actualServiceMinutes },
  });

  emitToService(updated.service._id, 'token:statusChanged', { token: updated });

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'QUEUE_TOKEN_COMPLETED',
    entityType: 'queue',
    entityId: updated._id,
    serviceCenter: updated.serviceCenter,
    service: updated.service._id,
    counter: updated.counter?._id,
    token: updated._id,
    details: { tokenNumber: updated.tokenNumber, actualServiceMinutes },
    ipAddress: req.ip,
  });

  await broadcastQueueUpdate(updated.service._id, updated.sessionDate);

  res.status(200).json({
    success: true,
    message: `Token ${updated.tokenNumber} marked as completed.`,
    data: updated,
  });
});

export const skipToken = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.id);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  await verifyOperatorOwnership(token, req.user);

  if (!['waiting', 'called', 'serving'].includes(token.status)) {
    throw new ApiError(400, `Cannot skip a token with status "${token.status}".`);
  }

  const updated = await Token.findOneAndUpdate(
    { _id: token._id, status: { $in: ['waiting', 'called', 'serving'] } },
    {
      $set: {
        status: 'skipped',
        skippedAt: new Date(),
      },
    },
    { new: true }
  )
    .populate('customer', 'name email')
    .populate('service', 'name code')
    .populate('counter', 'counterNumber name');

  if (!updated) {
    throw new ApiError(409, 'Token was already updated concurrently.');
  }

  if (updated.counter) {
    await Counter.findOneAndUpdate(
      { _id: updated.counter._id, currentToken: updated._id },
      { $set: { currentToken: null } }
    );
  }

  await QueueSession.findByIdAndUpdate(updated.session, {
    $inc: { skippedTokens: 1 },
  });

  await createNotification({
    userId: updated.customer._id,
    tokenId: updated._id,
    type: 'skipped',
    title: `Token ${updated.tokenNumber} Skipped`,
    message: `Your token ${updated.tokenNumber} was skipped because you did not appear at the counter. Please contact the counter operator to recall your token.`,
    metadata: { tokenNumber: updated.tokenNumber },
  });

  emitToService(updated.service._id, 'token:statusChanged', { token: updated });

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'QUEUE_TOKEN_SKIPPED',
    entityType: 'queue',
    entityId: updated._id,
    serviceCenter: updated.serviceCenter,
    service: updated.service._id,
    counter: updated.counter?._id,
    token: updated._id,
    details: { tokenNumber: updated.tokenNumber },
    ipAddress: req.ip,
  });

  await broadcastQueueUpdate(updated.service._id, updated.sessionDate);

  res.status(200).json({
    success: true,
    message: `Token ${updated.tokenNumber} skipped.`,
    data: updated,
  });
});

export const recallToken = asyncHandler(async (req, res) => {
  const { counterId } = req.body;
  const token = await Token.findById(req.params.id);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  let targetCounter;
  if (counterId) {
    targetCounter = await Counter.findById(counterId);
  } else if (token.counter) {
    targetCounter = await Counter.findById(token.counter);
  } else {
    targetCounter = await Counter.findOne({ assignedOperator: req.user._id, isActive: true });
  }

  if (!targetCounter) {
    throw new ApiError(400, 'Counter not found for recalling token.');
  }

  const isAdmin = req.user.role === 'admin';
  const isCounterOwner =
    targetCounter.assignedOperator &&
    targetCounter.assignedOperator.toString() === req.user._id.toString();

  if (!isAdmin && !isCounterOwner) {
    throw new ApiError(403, 'You are not authorized to recall tokens at this counter.');
  }

  const activeOnCounter = await Token.findOne({
    counter: targetCounter._id,
    status: { $in: ['called', 'serving'] },
    sessionDate: token.sessionDate,
  });

  if (activeOnCounter) {
    throw new ApiError(
      409,
      `Counter ${targetCounter.counterNumber} currently has active token ${activeOnCounter.tokenNumber}. Complete or skip it first.`
    );
  }

  const updated = await Token.findOneAndUpdate(
    { _id: token._id, status: 'skipped' },
    {
      $set: {
        status: 'called',
        counter: targetCounter._id,
        operator: req.user._id,
        calledAt: new Date(),
      },
      $inc: { recallCount: 1 },
    },
    { new: true }
  )
    .populate('customer', 'name email phone')
    .populate('service', 'name code')
    .populate('counter', 'counterNumber name');

  if (!updated) {
    throw new ApiError(400, 'Only skipped tokens can be recalled (or token was recalled concurrently).');
  }

  await Counter.findByIdAndUpdate(targetCounter._id, {
    $set: { currentToken: updated._id, status: 'open' },
  });

  await createNotification({
    userId: updated.customer._id,
    tokenId: updated._id,
    type: 'recalled',
    title: `Token ${updated.tokenNumber} Recalled!`,
    message: `Your skipped token ${updated.tokenNumber} has been recalled to ${targetCounter.counterNumber}. Please proceed to the counter now.`,
    metadata: {
      tokenNumber: updated.tokenNumber,
      counterNumber: targetCounter.counterNumber,
    },
  });

  emitToService(updated.service._id, 'token:called', {
    token: updated,
    counter: targetCounter,
  });

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'QUEUE_TOKEN_RECALLED',
    entityType: 'queue',
    entityId: updated._id,
    serviceCenter: updated.serviceCenter,
    service: updated.service._id,
    counter: targetCounter._id,
    token: updated._id,
    details: { tokenNumber: updated.tokenNumber, recallCount: updated.recallCount },
    ipAddress: req.ip,
  });

  await broadcastQueueUpdate(updated.service._id, updated.sessionDate);

  res.status(200).json({
    success: true,
    message: `Token ${updated.tokenNumber} recalled to ${targetCounter.counterNumber}.`,
    data: updated,
  });
});

export const transferToken = asyncHandler(async (req, res) => {
  const { targetCounterId, targetServiceId, notes } = req.body;

  const token = await Token.findById(req.params.id);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  if (!['waiting', 'called', 'serving', 'skipped'].includes(token.status)) {
    throw new ApiError(400, `Cannot transfer a token with status "${token.status}".`);
  }

  const targetCounter = await Counter.findById(targetCounterId).populate('services', 'name code');
  if (!targetCounter || !targetCounter.isActive) {
    throw new ApiError(404, 'Target counter not found or inactive.');
  }

  const previousCounterId = token.counter;
  const previousServiceId = token.service;

  if (previousCounterId) {
    await Counter.findOneAndUpdate(
      { _id: previousCounterId, currentToken: token._id },
      { $set: { currentToken: null } }
    );
  }

  let newServiceId = token.service;
  let newSessionId = token.session;
  if (targetServiceId && targetServiceId.toString() !== token.service.toString()) {
    const newService = await Service.findById(targetServiceId);
    if (!newService) {
      throw new ApiError(404, 'Target service not found.');
    }
    const newSession = await getOrCreateDailySession(
      newService.serviceCenter,
      newService._id,
      token.sessionDate
    );
    newServiceId = newService._id;
    newSessionId = newSession._id;
    token.serviceCenter = newService.serviceCenter;
  }

  token.transferredFrom = previousCounterId;
  token.transferredAt = new Date();
  token.counter = targetCounter._id;
  token.service = newServiceId;
  token.session = newSessionId;
  token.status = 'waiting';
  token.operator = null;
  if (notes) token.notes = notes;
  await token.save();

  await token.populate([
    { path: 'customer', select: 'name email' },
    { path: 'service', select: 'name code' },
    { path: 'counter', select: 'counterNumber name' },
  ]);

  await createNotification({
    userId: token.customer._id,
    tokenId: token._id,
    type: 'transferred',
    title: `Token ${token.tokenNumber} Transferred`,
    message: `Your token ${token.tokenNumber} has been transferred to ${targetCounter.counterNumber} (${token.service?.name}).`,
    metadata: {
      tokenNumber: token.tokenNumber,
      targetCounter: targetCounter.counterNumber,
    },
  });

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'QUEUE_TOKEN_TRANSFERRED',
    entityType: 'queue',
    entityId: token._id,
    serviceCenter: token.serviceCenter,
    service: token.service._id,
    counter: targetCounter._id,
    token: token._id,
    details: {
      tokenNumber: token.tokenNumber,
      fromCounter: previousCounterId,
      toCounter: targetCounter._id,
    },
    ipAddress: req.ip,
  });

  await broadcastQueueUpdate(previousServiceId, token.sessionDate);
  if (newServiceId.toString() !== previousServiceId.toString()) {
    await broadcastQueueUpdate(newServiceId, token.sessionDate);
  }
  await notifyApproachingCustomers(newServiceId, token.sessionDate);

  res.status(200).json({
    success: true,
    message: `Token ${token.tokenNumber} transferred to ${targetCounter.counterNumber}.`,
    data: token,
  });
});

export const updateTokenPriority = asyncHandler(async (req, res) => {
  const { priority, priorityReason = '' } = req.body;
  if (!['normal', 'priority', 'emergency'].includes(priority)) {
    throw new ApiError(400, 'Invalid priority value.');
  }

  const token = await Token.findById(req.params.id);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  if (!['waiting', 'skipped'].includes(token.status)) {
    throw new ApiError(400, 'Priority can only be updated while token is waiting or skipped.');
  }

  token.priority = priority;
  token.priorityWeight = PRIORITY_WEIGHTS[priority];
  token.priorityAuthorizedBy = req.user._id;
  token.priorityReason = priorityReason;
  await token.save();

  await createNotification({
    userId: token.customer,
    tokenId: token._id,
    type: 'priority_updated',
    title: `Token ${token.tokenNumber} Priority Updated`,
    message: `Your token ${token.tokenNumber} has been updated to "${priority.toUpperCase()}" priority.`,
    sendMail: false,
  });

  await broadcastQueueUpdate(token.service, token.sessionDate);

  res.status(200).json({
    success: true,
    message: `Token priority updated to ${priority}.`,
    data: token,
  });
});

export const getDailyActivity = asyncHandler(async (req, res) => {
  const sessionDate = req.query.date || getSessionDateString();
  const { serviceId, serviceCenterId } = req.query;

  const filter = { sessionDate };
  if (serviceId) filter.service = serviceId;
  if (serviceCenterId) filter.serviceCenter = serviceCenterId;

  // If operator, scope to their counter's services/center if not specified
  if (req.user.role === 'operator' && !serviceId && !serviceCenterId) {
    const myCounter = await Counter.findOne({ assignedOperator: req.user._id });
    if (myCounter) {
      filter.serviceCenter = myCounter.serviceCenter;
      if (myCounter.services.length > 0) {
        filter.service = { $in: myCounter.services };
      }
    }
  }

  const [sessions, recentTokens] = await Promise.all([
    QueueSession.find(filter)
      .populate('serviceCenter', 'name code')
      .populate('service', 'name code')
      .lean(),
    Token.find(filter)
      .sort({ updatedAt: -1 })
      .limit(30)
      .populate('customer', 'name email')
      .populate('service', 'name code')
      .populate('counter', 'counterNumber name')
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      sessionDate,
      sessions,
      recentTokens,
    },
  });
});
