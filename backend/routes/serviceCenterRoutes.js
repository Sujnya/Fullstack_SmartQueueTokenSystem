import express from 'express';
import { body } from 'express-validator';
import {
  createServiceCenter,
  deleteServiceCenter,
  getServiceCenterById,
  getServiceCenters,
  updateServiceCenter,
} from '../controllers/serviceCenterController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.get('/', getServiceCenters);
router.get('/:id', getServiceCenterById);

router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Service center name is required.'),
    body('code').trim().notEmpty().withMessage('Service center code is required.'),
    body('address').trim().notEmpty().withMessage('Address is required.'),
    body('city').trim().notEmpty().withMessage('City is required.'),
    body('type')
      .optional()
      .isIn(['hospital', 'bank', 'college', 'government', 'other'])
      .withMessage('Invalid service center type.'),
    validate,
  ],
  createServiceCenter
);

router.put('/:id', protect, authorize('admin'), updateServiceCenter);
router.delete('/:id', protect, authorize('admin'), deleteServiceCenter);

export default router;
