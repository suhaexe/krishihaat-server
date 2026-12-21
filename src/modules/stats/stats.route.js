import { Router } from 'express';
import {
  verifyAdmin,
  verifyOperator,
  verifyToken,
  verifyUser,
} from '../../middlewares/auth.middleware.js';
import {
  getAdminStats,
  getOperatorStats,
  getUserStats,
} from './stats.controller.js';

const router = Router();

router.get('/user/stats', verifyToken, verifyUser, getUserStats);
router.get('/operator/stats', verifyToken, verifyOperator, getOperatorStats);
router.get('/admin/stats', verifyToken, verifyAdmin, getAdminStats);

export default router;