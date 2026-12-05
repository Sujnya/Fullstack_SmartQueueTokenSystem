import express from 'express';
import { body } from 'express-validator';
import {
  createCounter,
  deleteCounter,
  getCounters,
  getMyCounter,
  updateCounter,
  updateCounterStatus,
} from '../controllers/counterController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.get('/', getCounters);
router.get('/my-counter', protect, authorize('operator', 'admin'), getMyCounter);

router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('serviceCenter').isMongoId().withMessage('Valid serviceCenter ID is required.'),
    body('counterNumber').trim().notEmpty().withMessage('Counter number is required.'),
    body('services').optional().isArray(),
    body('assignedOperator').optional({ nullable: true }).isMongoId(),
    validate,
  ],
  createCounter
);

router.put('/:id', protect, authorize('admin'), updateCounter);

router.patch(
  '/:id/status',
  protect,
  authorize('operator', 'admin'),
  [
    body('status').isIn(['open', 'paused', 'closed']).withMessage('Invalid counter status.'),
    validate,
  ],
  updateCounterStatus
);

router.delete('/:id', protect, authorize('admin'), deleteCounter);

export default router;
