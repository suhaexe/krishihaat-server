import * as paymentService from './payment.service.js';

export async function paymentSuccess(req, res, next) {
  try {
    const redirectUrl = await paymentService.handlePaymentSuccess(req.body);
    res.redirect(303, redirectUrl);
  } catch (err) {
    next(err);
  }
}

export async function paymentFail(req, res, next) {
  try {
    const redirectUrl = await paymentService.handlePaymentFail(req.body);
    res.redirect(303, redirectUrl);
  } catch (err) {
    next(err);
  }
}

export async function paymentCancel(req, res, next) {
  try {
    const redirectUrl = await paymentService.handlePaymentCancel(req.body);
    res.redirect(303, redirectUrl);
  } catch (err) {
    next(err);
  }
}

export async function paymentIpn(req, res, next) {
  try {
    if (req.body?.status === 'VALID' || req.body?.status === 'VALIDATED') {
      await paymentService.handlePaymentSuccess(req.body);
    }
    res.status(200).json({ received: true });
  } catch (err) {
    next(err);
  }
}

export async function getMyPayments(req, res, next) {
  try {
    const payments = await paymentService.listMyPayments(req.dbUser.email);
    res.status(200).json({ success: true, payments });
  } catch (err) {
    next(err);
  }
}

export async function getAdminPayments(req, res, next) {
  try {
    const result = await paymentService.listAdminPayments(req.query.status);
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}