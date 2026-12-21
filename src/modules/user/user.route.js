import { Router } from 'express';
import {
  attachDbUser,
  verifyAdmin,
  verifyToken,
} from '../../middlewares/auth.middleware.js';
import {
  getAdminUsers,
  getMe,
  toggleOperatorVerification,
  updateProfile,
} from './user.controller.js';

const router = Router();

router.get('/users/me', verifyToken, attachDbUser, getMe);
router.patch('/users/profile', verifyToken, attachDbUser, updateProfile);

router.get('/admin/users', verifyToken, verifyAdmin, getAdminUsers);
router.patch('/admin/users/:id/verify', verifyToken, verifyAdmin, toggleOperatorVerification);

export default router;