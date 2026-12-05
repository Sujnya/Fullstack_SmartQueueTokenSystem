import Counter from '../models/Counter.js';
import QueueSession from '../models/QueueSession.js';
import Service from '../models/Service.js';
import Token from '../models/Token.js';
import { getSessionDateString } from '../utils/dateUtils.js';

export const calculateEstimatedWait = async ({
  serviceId,
  sessionDate = getSessionDateString(),
  priorityWeight = 0,
  sequenceNumber = null,
}) => {
  const [service, session, openCounters] = await Promise.all([
    Service.findById(serviceId).lean(),
    QueueSession.findOne({ service: serviceId, sessionDate }).lean(),
    Counter.find({
      services: serviceId,
      isActive: true,
      status: 'open',
    })
      .select('currentToken')
      .lean(),
  ]);

  const avgMinutes =
    session && session.completedTokens >= 2
      ? Math.max(1, Math.round(session.averageServiceMinutes))
      : service?.averageServiceMinutes || 10;

  const aheadFilter = {
    service: serviceId,
    sessionDate,
    status: 'waiting',
  };

  if (sequenceNumber !== null) {
    aheadFilter.$or = [
      { priorityWeight: { $gt: priorityWeight } },
      { priorityWeight, sequenceNumber: { $lt: sequenceNumber } },
    ];
  }

  const peopleAhead = await Token.countDocuments(aheadFilter);
  const totalOpenCounters = openCounters.length;
  const busyCounters = openCounters.filter((c) => Boolean(c.currentToken)).length;
  const freeCounters = Math.max(0, totalOpenCounters - busyCounters);

  let estimatedWaitMinutes = 0;
  if (peopleAhead < freeCounters) {
    estimatedWaitMinutes = 0;
  } else {
    const effectiveCounters = Math.max(1, totalOpenCounters);
    estimatedWaitMinutes = Math.ceil(
      ((peopleAhead - freeCounters + 1) * avgMinutes) / effectiveCounters
    );
  }

  return {
    peopleAhead,
    estimatedWaitMinutes,
    averageServiceMinutes: avgMinutes,
    openCountersCount: totalOpenCounters,
  };
};
