import express from 'express';
import { body } from 'express-validator';
import {
  getActivityLogs,
  getAllTokens,
  getDashboardStats,
  getOperatorsAndUsers,
  updateUserAccess,
} from '../controllers/adminController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/stats', getDashboardStats);
router.get('/tokens', getAllTokens);
router.get('/users', getOperatorsAndUsers);
router.patch(
  '/users/:id',
  [
    body('role').optional().isIn(['customer', 'operator', 'admin']),
    body('isPriorityEligible').optional().isBoolean(),
    body('isActive').optional().isBoolean(),
    validate,
  ],
  updateUserAccess
);
router.get('/activity-logs', getActivityLogs);

export default router;
