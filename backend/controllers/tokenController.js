import mongoose from 'mongoose';
import Counter from '../models/Counter.js';
import QueueSession from '../models/QueueSession.js';
import Service from '../models/Service.js';
import ServiceCenter from '../models/ServiceCenter.js';
import Token, { PRIORITY_WEIGHTS } from '../models/Token.js';
import { logActivity } from '../services/activityLogService.js';
import { createNotification } from '../services/notificationService.js';
import { generateTokenQRCode, generateVerificationCode } from '../services/qrService.js';
import { broadcastQueueUpdate, getOrCreateDailySession } from '../services/queueService.js';
import { calculateEstimatedWait } from '../services/waitTimeService.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getSessionDateString } from '../utils/dateUtils.js';

export const generateToken = asyncHandler(async (req, res) => {
  const { serviceId, priority = 'normal', priorityReason = '', notes = '' } = req.body;
  const sessionDate = getSessionDateString();

  const service = await Service.findById(serviceId).populate('serviceCenter');
  if (!service || !service.isActive) {
    throw new ApiError(404, 'Service not found or currently unavailable.');
  }

  const serviceCenter = service.serviceCenter;
  if (!serviceCenter || !serviceCenter.isActive) {
    throw new ApiError(404, 'Service center is currently unavailable.');
  }

  // Validate priority authorization
  const requestedPriority = priority || 'normal';
  if (!['normal', 'priority', 'emergency'].includes(requestedPriority)) {
    throw new ApiError(400, 'Invalid priority level.');
  }

  let priorityAuthorizedBy = null;
  if (requestedPriority !== 'normal') {
    if (!service.priorityEnabled) {
      throw new ApiError(400, 'Priority queue is not enabled for this service.');
    }

    const isAuthorized =
      ['admin', 'operator'].includes(req.user.role) || req.user.isPriorityEligible;

    if (!isAuthorized) {
      throw new ApiError(
        403,
        'Priority or emergency tokens require authorized priority status or operator/admin approval.'
      );
    }

    priorityAuthorizedBy = req.user._id;
  }

  // Prevent duplicate active token per customer + service + daily session
  const existingActiveToken = await Token.findOne({
    customer: req.user._id,
    service: service._id,
    sessionDate,
    status: { $in: ['waiting', 'called', 'serving'] },
  });

  if (existingActiveToken) {
    throw new ApiError(
      409,
      `You already have an active token (${existingActiveToken.tokenNumber}) for ${service.name} today.`
    );
  }

  // Ensure daily session exists
  const session = await getOrCreateDailySession(
    serviceCenter._id,
    service._id,
    sessionDate
  );

  if (session.status !== 'active') {
    throw new ApiError(400, 'Daily queue session is closed for this service.');
  }

  if (session.lastSequenceNumber >= service.maxDailyTokens) {
    throw new ApiError(400, 'Daily token limit reached for this service.');
  }

  // Atomically increment sequence number for the daily session
  const updatedSession = await QueueSession.findOneAndUpdate(
    {
      _id: session._id,
      lastSequenceNumber: { $lt: service.maxDailyTokens },
    },
    {
      $inc: { lastSequenceNumber: 1, totalTokens: 1 },
    },
    { new: true }
  );

  if (!updatedSession) {
    throw new ApiError(400, 'Daily token limit reached for this service.');
  }

  const sequenceNumber = updatedSession.lastSequenceNumber;
  const tokenNumber = `${service.code}-${String(sequenceNumber).padStart(3, '0')}`;
  const verificationCode = generateVerificationCode();

  const qrCodeDataUrl = await generateTokenQRCode({
    verificationCode,
    tokenNumber,
    serviceId: service._id,
    serviceCenterId: serviceCenter._id,
    sessionDate,
  });

  const priorityWeight = PRIORITY_WEIGHTS[requestedPriority] ?? 0;
  const waitInfo = await calculateEstimatedWait({
    serviceId: service._id,
    sessionDate,
    priorityWeight,
    sequenceNumber,
  });

  let token;
  try {
    token = await Token.create({
      tokenNumber,
      sequenceNumber,
      serviceCenter: serviceCenter._id,
      service: service._id,
      session: updatedSession._id,
      sessionDate,
      customer: req.user._id,
      priority: requestedPriority,
      priorityWeight,
      priorityAuthorizedBy,
      priorityReason,
      status: 'waiting',
      verificationCode,
      qrCodeDataUrl,
      estimatedWaitMinutes: waitInfo.estimatedWaitMinutes,
      notes,
    });
  } catch (err) {
    // Rollback totalTokens if unique active-token constraint hit in race condition
    await QueueSession.findByIdAndUpdate(updatedSession._id, {
      $inc: { totalTokens: -1 },
    });
    throw err;
  }

  await token.populate([
    { path: 'serviceCenter', select: 'name code type city address' },
    { path: 'service', select: 'name code averageServiceMinutes' },
    { path: 'customer', select: 'name email phone' },
  ]);

  await createNotification({
    userId: req.user._id,
    tokenId: token._id,
    type: 'token_generated',
    title: `Token ${token.tokenNumber} Generated`,
    message: `Your token ${token.tokenNumber} for ${service.name} at ${serviceCenter.name} is confirmed. Estimated wait time: ${waitInfo.estimatedWaitMinutes} min(s) (${waitInfo.peopleAhead} ahead).`,
    metadata: {
      tokenNumber: token.tokenNumber,
      peopleAhead: waitInfo.peopleAhead,
      estimatedWaitMinutes: waitInfo.estimatedWaitMinutes,
    },
  });

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'TOKEN_GENERATED',
    entityType: 'token',
    entityId: token._id,
    serviceCenter: serviceCenter._id,
    service: service._id,
    token: token._id,
    details: {
      tokenNumber: token.tokenNumber,
      priority: token.priority,
      peopleAhead: waitInfo.peopleAhead,
    },
    ipAddress: req.ip,
  });

  await broadcastQueueUpdate(service._id, sessionDate);

  res.status(201).json({
    success: true,
    message: 'Digital token generated successfully.',
    data: {
      token,
      queueInfo: waitInfo,
    },
  });
});

export const getMyTokens = asyncHandler(async (req, res) => {
  const { status, scope } = req.query;
  const filter = { customer: req.user._id };

  if (status) {
    filter.status = status;
  } else if (scope === 'active') {
    filter.status = { $in: ['waiting', 'called', 'serving'] };
  } else if (scope === 'history') {
    filter.status = { $in: ['completed', 'cancelled', 'skipped'] };
  }

  const tokens = await Token.find(filter)
    .populate('serviceCenter', 'name code type city address')
    .populate('service', 'name code averageServiceMinutes')
    .populate('counter', 'counterNumber name status')
    .sort({ createdAt: -1 })
    .lean();

  const today = getSessionDateString();
  const enrichedTokens = await Promise.all(
    tokens.map(async (t) => {
      if (t.status === 'waiting' && t.sessionDate === today) {
        const waitInfo = await calculateEstimatedWait({
          serviceId: t.service._id,
          sessionDate: t.sessionDate,
          priorityWeight: t.priorityWeight,
          sequenceNumber: t.sequenceNumber,
        });
        return {
          ...t,
          peopleAhead: waitInfo.peopleAhead,
          estimatedWaitMinutes: waitInfo.estimatedWaitMinutes,
        };
      }
      return {
        ...t,
        peopleAhead: 0,
      };
    })
  );

  res.status(200).json({
    success: true,
    count: enrichedTokens.length,
    data: enrichedTokens,
  });
});

export const getTokenById = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.id)
    .populate('serviceCenter', 'name code type city address phone')
    .populate('service', 'name code averageServiceMinutes')
    .populate('counter', 'counterNumber name status')
    .populate('operator', 'name email')
    .populate('customer', 'name email phone');

  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  const isOwner = token.customer._id.toString() === req.user._id.toString();
  const isStaff = ['operator', 'admin'].includes(req.user.role);

  if (!isOwner && !isStaff) {
    throw new ApiError(403, 'You are not authorized to view this token.');
  }

  let waitInfo = { peopleAhead: 0, estimatedWaitMinutes: token.estimatedWaitMinutes };
  if (token.status === 'waiting') {
    waitInfo = await calculateEstimatedWait({
      serviceId: token.service._id,
      sessionDate: token.sessionDate,
      priorityWeight: token.priorityWeight,
      sequenceNumber: token.sequenceNumber,
    });
  }

  res.status(200).json({
    success: true,
    data: {
      ...token.toObject(),
      peopleAhead: waitInfo.peopleAhead,
      estimatedWaitMinutes: waitInfo.estimatedWaitMinutes,
    },
  });
});

export const cancelToken = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.id)
    .populate('service', 'name')
    .populate('serviceCenter', 'name');

  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  const isOwner = token.customer.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'You are not authorized to cancel this token.');
  }

  if (!['waiting', 'called', 'skipped'].includes(token.status)) {
    throw new ApiError(400, `Cannot cancel a token with status "${token.status}".`);
  }

  const previousStatus = token.status;
  token.status = 'cancelled';
  token.cancelledAt = new Date();
  await token.save();

  if (previousStatus === 'called' && token.counter) {
    await Counter.findOneAndUpdate(
      { _id: token.counter, currentToken: token._id },
      { $set: { currentToken: null } }
    );
  }

  await QueueSession.findByIdAndUpdate(token.session, {
    $inc: { cancelledTokens: 1 },
  });

  await createNotification({
    userId: token.customer,
    tokenId: token._id,
    type: 'cancelled',
    title: `Token ${token.tokenNumber} Cancelled`,
    message: `Your token ${token.tokenNumber} for ${token.service?.name || 'the service'} has been cancelled.`,
    metadata: { tokenNumber: token.tokenNumber },
  });

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'TOKEN_CANCELLED',
    entityType: 'token',
    entityId: token._id,
    serviceCenter: token.serviceCenter?._id,
    service: token.service?._id,
    token: token._id,
    details: { tokenNumber: token.tokenNumber, previousStatus },
    ipAddress: req.ip,
  });

  await broadcastQueueUpdate(token.service._id, token.sessionDate);

  res.status(200).json({
    success: true,
    message: `Token ${token.tokenNumber} cancelled successfully.`,
    data: token,
  });
});

export const verifyToken = asyncHandler(async (req, res) => {
  const { tokenId } = req.params;
  let query;

  if (mongoose.Types.ObjectId.isValid(tokenId)) {
    query = { _id: tokenId };
  } else if (tokenId.toUpperCase().startsWith('SQ-')) {
    query = { verificationCode: tokenId.toUpperCase() };
  } else {
    query = {
      tokenNumber: tokenId.toUpperCase(),
      sessionDate: getSessionDateString(),
    };
  }

  const token = await Token.findOne(query)
    .populate('serviceCenter', 'name code type city address')
    .populate('service', 'name code')
    .populate('counter', 'counterNumber name')
    .populate('customer', 'name email phone');

  if (!token) {
    throw new ApiError(404, 'Token not found or invalid verification code.');
  }

  const isOwner = token.customer._id.toString() === req.user._id.toString();
  const isStaff = ['operator', 'admin'].includes(req.user.role);

  if (!isOwner && !isStaff) {
    throw new ApiError(403, 'You are not authorized to verify this token.');
  }

  const isToday = token.sessionDate === getSessionDateString();
  const isValid = isToday && ['waiting', 'called', 'serving'].includes(token.status);

  await logActivity({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'TOKEN_VERIFIED',
    entityType: 'token',
    entityId: token._id,
    serviceCenter: token.serviceCenter?._id,
    service: token.service?._id,
    token: token._id,
    details: { tokenNumber: token.tokenNumber, isValid },
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    data: {
      valid: isValid,
      isToday,
      status: token.status,
      token,
    },
  });
});
