import nodemailer from 'nodemailer';
import env from './env.js';

let transporter = null;

export const getTransporter = () => {
  if (!env.emailEnabled) {
    return null;
  }

  if (!transporter && env.smtpUser && env.smtpPass) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }

  return transporter;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const activeTransporter = getTransporter();
  if (!activeTransporter) {
    return { sent: false, skipped: true, reason: 'Email disabled or SMTP credentials not configured' };
  }

  try {
    const info = await activeTransporter.sendMail({
      from: env.emailFrom,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error(`Email send failed to ${to}: ${error.message}`);
    return { sent: false, error: error.message };
  }
};
