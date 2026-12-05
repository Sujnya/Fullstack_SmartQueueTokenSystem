import ActivityLog from '../models/ActivityLog.js';

export const logActivity = async ({
  actor = null,
  actorRole = 'system',
  action,
  entityType,
  entityId = null,
  serviceCenter = null,
  service = null,
  counter = null,
  token = null,
  details = {},
  ipAddress = '',
}) => {
  try {
    await ActivityLog.create({
      actor,
      actorRole,
      action,
      entityType,
      entityId,
      serviceCenter,
      service,
      counter,
      token,
      details,
      ipAddress,
    });
  } catch (error) {
    console.error('Failed to write activity log:', error.message);
  }
};
