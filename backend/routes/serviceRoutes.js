import express from 'express';
import { body } from 'express-validator';
import {
  createService,
  deleteService,
  getServiceById,
  getServices,
  updateService,
} from '../controllers/serviceController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.get('/', getServices);
router.get('/:id', getServiceById);

router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('serviceCenter').isMongoId().withMessage('Valid serviceCenter ID is required.'),
    body('name').trim().notEmpty().withMessage('Service name is required.'),
    body('code')
      .trim()
      .isLength({ min: 1, max: 10 })
      .withMessage('Service code (1-10 chars) is required.'),
    body('averageServiceMinutes').optional().isInt({ min: 1, max: 240 }),
    body('maxDailyTokens').optional().isInt({ min: 1, max: 5000 }),
    validate,
  ],
  createService
);

router.put('/:id', protect, authorize('admin'), updateService);
router.delete('/:id', protect, authorize('admin'), deleteService);

export default router;
