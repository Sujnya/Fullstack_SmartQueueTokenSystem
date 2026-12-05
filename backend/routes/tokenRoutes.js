import express from 'express';
import { body } from 'express-validator';
import {
  cancelToken,
  generateToken,
  getMyTokens,
  getTokenById,
  verifyToken,
} from '../controllers/tokenController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.post(
  '/generate',
  protect,
  [
    body('serviceId').isMongoId().withMessage('Valid serviceId is required.'),
    body('priority')
      .optional()
      .isIn(['normal', 'priority', 'emergency'])
      .withMessage('Priority must be normal, priority, or emergency.'),
    body('priorityReason').optional().trim().isLength({ max: 200 }),
    body('notes').optional().trim().isLength({ max: 500 }),
    validate,
  ],
  generateToken
);

router.get('/my-tokens', protect, getMyTokens);
router.get('/verify/:tokenId', protect, verifyToken);
router.get('/:id', protect, getTokenById);
router.patch('/:id/cancel', protect, cancelToken);

export default router;
