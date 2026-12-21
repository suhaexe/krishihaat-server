import * as orderService from './order.service.js';

export async function createOrder(req, res, next) {
  try {
    const result = await orderService.createPreOrderAndInitPayment(req.dbUser, req.body);
    res.status(201).json({
      success: true,
      message: 'Order created. Redirecting to payment gateway.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyOrders(req, res, next) {
  try {
    const orders = await orderService.listMyOrders(req.dbUser.email, req.query.status);
    res.status(200).json({ success: true, orders });
  } catch (err) {
    next(err);
  }
}

export async function getOrderByTranId(req, res, next) {
  try {
    const order = await orderService.getOrderByTranId(req.dbUser.email, req.params.tranId);
    res.status(200).json({ success: true, order });
  } catch (err) {
    next(err);
  }
}

export async function getBatchOrders(req, res, next) {
  try {
    const result = await orderService.listOrdersForOperatorBatch(
      req.params.id,
      req.dbUser.email
    );
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function addReview(req, res, next) {
  try {
    const order = await orderService.submitOrderReview(
      req.params.id,
      req.dbUser.email,
      req.body
    );
    res.status(200).json({
      success: true,
      message: 'Thank you for your review!',
      order,
    });
  } catch (err) {
    next(err);
  }
}

export async function getBatchReviews(req, res, next) {
  try {
    const reviews = await orderService.getBatchReviews(req.params.id);
    res.status(200).json({ success: true, reviews });
  } catch (err) {
    next(err);
  }
}