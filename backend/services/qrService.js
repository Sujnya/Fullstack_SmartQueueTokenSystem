import crypto from 'crypto';
import QRCode from 'qrcode';

export const generateVerificationCode = () => {
  return `SQ-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
};

export const generateTokenQRCode = async ({
  verificationCode,
  tokenNumber,
  serviceId,
  serviceCenterId,
  sessionDate,
}) => {
  const payload = JSON.stringify({
    verificationCode,
    tokenNumber,
    serviceId: serviceId.toString(),
    serviceCenterId: serviceCenterId.toString(),
    sessionDate,
  });

  const qrCodeDataUrl = await QRCode.toDataURL(payload, {
    width: 280,
    margin: 2,
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });

  return qrCodeDataUrl;
};
