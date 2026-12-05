import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import { logActivity } from '../services/activityLogService.js';
import { verifyGoogleToken } from '../services/googleAuthService.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const signToken = (user) => {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
};

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role } = req.body;

  if (role && role !== 'customer') {
    throw new ApiError(
      403,
      'Self-registration is only permitted for customer accounts. Contact an administrator for operator or admin access.'
    );
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const user = await User.create({
    name,
    email,
    password,
    phone: phone || '',
    role: 'customer',
  });

  const token = signToken(user);

  await logActivity({
    actor: user._id,
    actorRole: user.role,
    action: 'USER_REGISTERED',
    entityType: 'auth',
    entityId: user._id,
    details: { email: user.email },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Registration successful.',
    data: {
      token,
      user,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() })
    .select('+password')
    .populate('assignedServiceCenter', 'name code type')
    .populate('assignedCounter', 'counterNumber name status');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Please contact support.');
  }

  if (!user.password) {
    throw new ApiError(
      401,
      'This account uses Google Sign-In. Please continue with Google or set a password in your profile.'
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signToken(user);

  await logActivity({
    actor: user._id,
    actorRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'auth',
    entityId: user._id,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: {
      token,
      user: user.toJSON(),
    },
  });
});

export const getAuthConfig = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      googleEnabled: Boolean(env.googleClientId),
      googleClientId: env.googleClientId || '',
    },
  });
});

export const googleAuth = asyncHandler(async (req, res) => {
  const { credential, accessToken } = req.body;
  const googleProfile = await verifyGoogleToken({ credential, accessToken });

  let user = await User.findOne({
    $or: [{ googleId: googleProfile.googleId }, { email: googleProfile.email }],
  })
    .select('+password')
    .populate('assignedServiceCenter', 'name code type')
    .populate('assignedCounter', 'counterNumber name status');

  let isNewUser = false;

  if (user) {
    if (!user.isActive) {
      throw new ApiError(403, 'Your account has been deactivated. Please contact support.');
    }

    let dirty = false;
    if (!user.googleId) {
      user.googleId = googleProfile.googleId;
      dirty = true;
    }
    const expectedProvider = user.password ? 'both' : 'google';
    if (user.authProvider !== expectedProvider) {
      user.authProvider = expectedProvider;
      dirty = true;
    }
    if (googleProfile.picture && !user.avatar) {
      user.avatar = googleProfile.picture;
      dirty = true;
    }
    if (dirty) {
      await user.save();
    }

    await logActivity({
      actor: user._id,
      actorRole: user.role,
      action: 'USER_GOOGLE_LOGIN',
      entityType: 'auth',
      entityId: user._id,
      details: { email: user.email },
      ipAddress: req.ip,
    });
  } else {
    isNewUser = true;
    user = await User.create({
      name: googleProfile.name,
      email: googleProfile.email,
      googleId: googleProfile.googleId,
      avatar: googleProfile.picture || '',
      authProvider: 'google',
      role: 'customer',
    });

    await logActivity({
      actor: user._id,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      entityType: 'auth',
      entityId: user._id,
      details: { email: user.email, provider: 'google' },
      ipAddress: req.ip,
    });
  }

  const token = signToken(user);

  res.status(isNewUser ? 201 : 200).json({
    success: true,
    message: isNewUser ? 'Account created with Google.' : 'Signed in with Google.',
    data: {
      token,
      user: user.toJSON(),
      isNewUser,
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, emailNotifications } = req.body;

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (emailNotifications !== undefined) user.emailNotifications = Boolean(emailNotifications);

  await user.save();
  await user.populate('assignedServiceCenter', 'name code type');
  await user.populate('assignedCounter', 'counterNumber name status');

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (user.password) {
    if (!currentPassword) {
      throw new ApiError(400, 'Current password is required.');
    }
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new ApiError(400, 'Current password is incorrect.');
    }
  }

  user.password = newPassword;
  if (user.googleId) {
    user.authProvider = 'both';
  }
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password updated successfully.',
    data: {
      hasPassword: true,
      authProvider: user.authProvider,
    },
  });
});
