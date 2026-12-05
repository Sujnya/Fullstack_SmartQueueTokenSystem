import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const defaultVerifyGoogleToken = async ({ credential, accessToken }) => {
  if (!env.googleClientId) {
    throw new ApiError(
      503,
      'Google Sign-In is not configured on the server. Set GOOGLE_CLIENT_ID in backend/.env.'
    );
  }

  if (credential) {
    const response = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!response.ok) {
      throw new ApiError(401, 'Invalid or expired Google ID token.');
    }

    const payload = await response.json();
    if (payload.aud !== env.googleClientId) {
      throw new ApiError(401, 'Google token audience mismatch.');
    }

    const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
    if (!payload.email || !emailVerified || !payload.sub) {
      throw new ApiError(401, 'Google account email must be verified.');
    }

    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name || payload.email.split('@')[0],
      picture: payload.picture || '',
    };
  }

  if (accessToken) {
    const tokenInfoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!tokenInfoRes.ok) {
      throw new ApiError(401, 'Invalid or expired Google access token.');
    }

    const tokenInfo = await tokenInfoRes.json();
    const audience = tokenInfo.aud || tokenInfo.azp;
    if (audience !== env.googleClientId) {
      throw new ApiError(401, 'Google access token client ID mismatch.');
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!userInfoRes.ok) {
      throw new ApiError(401, 'Could not retrieve Google user profile.');
    }

    const profile = await userInfoRes.json();
    const emailVerified = profile.email_verified === true || profile.email_verified === 'true';
    if (!profile.email || !emailVerified || !profile.sub) {
      throw new ApiError(401, 'Google account email must be verified.');
    }

    return {
      googleId: profile.sub,
      email: profile.email.toLowerCase(),
      name: profile.name || profile.email.split('@')[0],
      picture: profile.picture || '',
    };
  }

  throw new ApiError(400, 'Google credential or accessToken is required.');
};

let activeVerifier = defaultVerifyGoogleToken;

export const setGoogleTokenVerifier = (verifierFn) => {
  activeVerifier = typeof verifierFn === 'function' ? verifierFn : defaultVerifyGoogleToken;
};

export const verifyGoogleToken = async (tokens) => {
  return activeVerifier(tokens);
};
