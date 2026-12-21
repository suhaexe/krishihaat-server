import { Router } from 'express';
import {
  verifyAdmin,
  verifyToken,
  verifyUser,
} from '../../middlewares/auth.middleware.js';
import {
  getAdminPayments,
  getMyPayments,
  paymentCancel,
  paymentFail,
  paymentIpn,
  paymentSuccess,
} from './payment.controller.js';

const router = Router();

// SSLCommerz server-to-server/form POST callbacks (NO verifyToken)
router.post('/payment/success', paymentSuccess);
router.post('/payment/fail', paymentFail);
router.post('/payment/cancel', paymentCancel);
router.post('/payment/ipn', paymentIpn);

// Protected payment history endpoints
router.get('/payments/my', verifyToken, verifyUser, getMyPayments);
router.get('/admin/payments', verifyToken, verifyAdmin, getAdminPayments);

export default router;