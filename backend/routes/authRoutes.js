import express from 'express';
import { body } from 'express-validator';
import {
  changePassword,
  getAuthConfig,
  getMe,
  googleAuth,
  login,
  register,
  updateProfile,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters long.'),
    body('phone').optional().trim(),
    validate,
  ],
  register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
    validate,
  ],
  login
);

router.get('/config', getAuthConfig);

router.post(
  '/google',
  authLimiter,
  [
    body().custom((value) => {
      if (!value?.credential && !value?.accessToken) {
        throw new Error('Google credential or accessToken is required.');
      }
      return true;
    }),
    validate,
  ],
  googleAuth
);

router.get('/me', protect, getMe);

router.put(
  '/profile',
  protect,
  [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be 2-100 characters.'),
    body('phone').optional().trim(),
    body('emailNotifications').optional().isBoolean(),
    validate,
  ],
  updateProfile
);

router.put(
  '/password',
  protect,
  [
    body('currentPassword').optional().isString(),
    body('newPassword')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters long.'),
    validate,
  ],
  changePassword
);

export default router;
