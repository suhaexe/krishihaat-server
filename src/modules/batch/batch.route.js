import { Router } from 'express';
import {
  requireVerifiedOperator,
  verifyAdmin,
  verifyOperator,
  verifyToken,
} from '../../middlewares/auth.middleware.js';
import {
  createBatch,
  deleteBatch,
  getAdminBatches,
  getMyBatches,
  getPublicBatches,
  getSingleBatch,
  updateBatch,
  updateBatchStatus,
} from './batch.controller.js';

const router = Router();

router.get('/batches/operator/my', verifyToken, verifyOperator, getMyBatches);

router.get('/batches', getPublicBatches);
router.get('/batches/:id', getSingleBatch);

router.post('/batches', verifyToken, verifyOperator, requireVerifiedOperator, createBatch);
router.patch('/batches/:id', verifyToken, verifyOperator, requireVerifiedOperator, updateBatch);
router.delete('/batches/:id', verifyToken, verifyOperator, requireVerifiedOperator, deleteBatch);
router.patch(
  '/batches/:id/status',
  verifyToken,
  verifyOperator,
  requireVerifiedOperator,
  updateBatchStatus
);

router.get('/admin/batches', verifyToken, verifyAdmin, getAdminBatches);

export default router;