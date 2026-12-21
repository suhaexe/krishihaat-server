import { Router } from 'express';
import {
  verifyOperator,
  verifyToken,
  verifyUser,
} from '../../middlewares/auth.middleware.js';
import {
  addReview,
  createOrder,
  getBatchOrders,
  getBatchReviews,
  getMyOrders,
  getOrderByTranId,
} from './order.controller.js';

const router = Router();

router.post('/orders', verifyToken, verifyUser, createOrder);
router.get('/orders/my', verifyToken, verifyUser, getMyOrders);
router.get('/orders/by-tran/:tranId', verifyToken, verifyUser, getOrderByTranId);
router.post('/orders/:id/review', verifyToken, verifyUser, addReview);

router.get('/batches/:id/orders', verifyToken, verifyOperator, getBatchOrders);
router.get('/batches/:id/reviews', getBatchReviews);

export default router;