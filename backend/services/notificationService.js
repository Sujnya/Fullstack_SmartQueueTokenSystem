import env from '../config/env.js';
import { sendEmail } from '../config/mailer.js';
import Notification from '../models/Notification.js';
import Token from '../models/Token.js';
import User from '../models/User.js';
import { emitToUser } from '../socket/index.js';
import { getSessionDateString } from '../utils/dateUtils.js';

export const createNotification = async ({
  userId,
  tokenId = null,
  type,
  title,
  message,
  metadata = {},
  sendMail = true,
}) => {
  const notification = await Notification.create({
    user: userId,
    token: tokenId,
    type,
    title,
    message,
    metadata,
  });

  emitToUser(userId, 'notification:new', notification);

  if (sendMail) {
    const user = await User.findById(userId).select('name email emailNotifications');
    if (user && user.emailNotifications && user.email) {
      const emailResult = await sendEmail({
        to: user.email,
        subject: `[Smart Queue] ${title}`,
        text: `Hello ${user.name},\n\n${message}\n\nThank you,\nSmart Queue Token System`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a; margin-top: 0;">${title}</h2>
            <p style="color: #334155; font-size: 15px; line-height: 1.6;">Hello ${user.name},</p>
            <p style="color: #334155; font-size: 15px; line-height: 1.6;">${message}</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="color: #64748b; font-size: 12px;">Smart Queue Token System — Real-time Digital Queue Management</p>
          </div>
        `,
      });

      if (emailResult.sent) {
        notification.emailSent = true;
        await notification.save();
      }
    }
  }

  return notification;
};

export const notifyApproachingCustomers = async (
  serviceId,
  sessionDate = getSessionDateString()
) => {
  const threshold = Math.max(1, env.approachingThreshold);
  const upcomingTokens = await Token.find({
    service: serviceId,
    sessionDate,
    status: 'waiting',
  })
    .sort({ priorityWeight: -1, sequenceNumber: 1 })
    .limit(threshold)
    .populate('service', 'name')
    .populate('serviceCenter', 'name');

  for (let i = 0; i < upcomingTokens.length; i += 1) {
    const candidate = upcomingTokens[i];
    if (candidate.approachingNotified) continue;

    const locked = await Token.findOneAndUpdate(
      { _id: candidate._id, approachingNotified: false, status: 'waiting' },
      { $set: { approachingNotified: true } },
      { new: true }
    );

    if (!locked) continue;

    const position = i + 1;
    await createNotification({
      userId: candidate.customer,
      tokenId: candidate._id,
      type: 'approaching',
      title: `Your turn is approaching (${candidate.tokenNumber})`,
      message: `Token ${candidate.tokenNumber} for ${candidate.service?.name || 'your service'} at ${
        candidate.serviceCenter?.name || 'the service center'
      } is now #${position} in the waiting queue. Please proceed toward the service area.`,
      metadata: {
        tokenNumber: candidate.tokenNumber,
        position,
        serviceId: serviceId.toString(),
      },
    });
  }
};
