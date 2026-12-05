import express from 'express';
import { body } from 'express-validator';
import {
  callNextToken,
  completeToken,
  getDailyActivity,
  getLiveQueue,
  markTokenServing,
  recallToken,
  skipToken,
  transferToken,
  updateTokenPriority,
} from '../controllers/queueController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.get('/live/:serviceId', getLiveQueue);

router.get('/daily-activity', protect, authorize('operator', 'admin'), getDailyActivity);

router.post(
  '/call-next',
  protect,
  authorize('operator', 'admin'),
  [
    body('counterId').optional().isMongoId().withMessage('Invalid counterId.'),
    body('serviceId').optional().isMongoId().withMessage('Invalid serviceId.'),
    validate,
  ],
  callNextToken
);

router.patch('/:id/serve', protect, authorize('operator', 'admin'), markTokenServing);
router.patch('/:id/complete', protect, authorize('operator', 'admin'), completeToken);
router.patch('/:id/skip', protect, authorize('operator', 'admin'), skipToken);

router.post(
  '/:id/recall',
  protect,
  authorize('operator', 'admin'),
  [body('counterId').optional().isMongoId().withMessage('Invalid counterId.'), validate],
  recallToken
);

router.post(
  '/:id/transfer',
  protect,
  authorize('operator', 'admin'),
  [
    body('targetCounterId').isMongoId().withMessage('Valid targetCounterId is required.'),
    body('targetServiceId').optional().isMongoId().withMessage('Invalid targetServiceId.'),
    validate,
  ],
  transferToken
);

router.patch(
  '/:id/priority',
  protect,
  authorize('operator', 'admin'),
  [
    body('priority')
      .isIn(['normal', 'priority', 'emergency'])
      .withMessage('Priority must be normal, priority, or emergency.'),
    validate,
  ],
  updateTokenPriority
);

export default router;
