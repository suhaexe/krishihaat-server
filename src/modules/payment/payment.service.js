import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/apiError.js';
import { Order } from '../order/order.model.js';
import { Batch } from '../batch/batch.model.js';
import { Payment } from './payment.model.js';

function getSslcBaseUrl() {
  return env.sslcIsLive
    ? 'https://securepay.sslcommerz.com'
    : 'https://sandbox.sslcommerz.com';
}

function getPrimaryClientUrl() {
  return env.clientUrl.split(',')[0].trim().replace(/\/$/, '');
}

export async function initSslCommerzSession(order) {
  if (!env.sslcStoreId || !env.sslcStorePassword) {
    throw new ApiError(
      500,
      'SSLCommerz credentials are not configured on the server'
    );
  }

  const serverBase = env.serverUrl.replace(/\/$/, '');
  const formBody = new URLSearchParams({
    store_id: env.sslcStoreId,
    store_passwd: env.sslcStorePassword,
    total_amount: String(order.totalAmount),
    currency: 'BDT',
    tran_id: order.tranId,
    success_url: `${serverBase}/api/payment/success`,
    fail_url: `${serverBase}/api/payment/fail`,
    cancel_url: `${serverBase}/api/payment/cancel`,
    ipn_url: `${serverBase}/api/payment/ipn`,
    shipping_method: 'Courier',
    product_name: order.batchTitle.slice(0, 100),
    product_category: order.cropName.slice(0, 100),
    product_profile: 'physical-goods',
    cus_name: order.buyerName,
    cus_email: order.buyerEmail,
    cus_add1: order.deliveryAddress,
    cus_city: order.deliveryDistrict,
    cus_country: 'Bangladesh',
    cus_phone: order.buyerPhone,
    ship_name: order.buyerName,
    ship_add1: order.deliveryAddress,
    ship_city: order.deliveryDistrict,
    ship_postcode: '1000',
    ship_country: 'Bangladesh',
  });

  const response = await fetch(`${getSslcBaseUrl()}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody.toString(),
  });

  const data = await response.json();
  if (!response.ok || !data?.GatewayPageURL) {
    throw new ApiError(
      502,
      data?.failedreason || 'Failed to initialize SSLCommerz payment session'
    );
  }

  return data.GatewayPageURL;
}

async function validateWithSslCommerz(valId) {
  const params = new URLSearchParams({
    val_id: valId,
    store_id: env.sslcStoreId,
    store_passwd: env.sslcStorePassword,
    format: 'json',
  });

  const response = await fetch(
    `${getSslcBaseUrl()}/validator/api/validationserverAPI.php?${params.toString()}`
  );
  if (!response.ok) {
    return null;
  }
  return response.json();
}

function paymentRecord(order, extra) {
  return {
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    amount: order.totalAmount,
    currency: 'BDT',
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
    ...extra,
  };
}

// Marks an unpaid order failed and logs it once. A paid order is never touched.
async function markUnpaidOrderFailed(tranId, status, extra) {
  const order = await Order.findOneAndUpdate(
    { tranId, paymentStatus: 'unpaid', status: 'pending' },
    { $set: { status: 'failed' } },
    { returnDocument: 'after' }
  );
  if (order) {
    await Payment.create(paymentRecord(order, { status, ...extra }));
  }
}

// Claims the order, takes the stock and logs the payment as one transaction
async function settlePaidOrder(tranId, extra) {
  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { tranId, paymentStatus: 'unpaid' },
      { $set: { status: 'confirmed', paymentStatus: 'paid' } },
      { returnDocument: 'after', session }
    );
    if (!order) return; // another callback already handled it

    // Challenge 4: conditional update, so stock never goes below zero
    const batch = await Batch.findOneAndUpdate(
      { _id: order.batchId, status: 'open', availableKg: { $gte: order.quantityKg } },
      { $inc: { availableKg: -order.quantityKg } },
      { returnDocument: 'after', session }
    );
    if (!batch) {
      order.status = 'cancelled';
      order.paymentStatus = 'refund_pending';
      await order.save({ session });
    }

    await Payment.create([paymentRecord(order, { status: 'VALID', ...extra })], { session });
  });
}

export async function handlePaymentSuccess(payload) {
  const clientUrl = getPrimaryClientUrl();
  const { tran_id: tranId, val_id: valId, card_type: cardType } = payload || {};

  if (typeof tranId !== 'string' || typeof valId !== 'string' || !tranId || !valId) {
    return `${clientUrl}/payment/fail?reason=missing_params`;
  }

  const successUrl = (status) =>
    `${clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&status=${status}`;
  const resultUrl = (order) =>
    successUrl(order.paymentStatus === 'refund_pending' ? 'refund_pending' : 'confirmed');

  const order = await Order.findOne({ tranId });
  if (!order) {
    return `${clientUrl}/payment/fail?reason=order_not_found`;
  }
  if (order.paymentStatus !== 'unpaid') {
    return resultUrl(order);
  }

  let validation = null;
  try {
    validation = await validateWithSslCommerz(valId);
  } catch (err) {
    console.error('[SSLCommerz validation]', err.message);
  }
  // No answer is not the same as "invalid": leave the order pending
  if (!validation?.status) {
    return successUrl('pending');
  }

  const validStatus = validation.status === 'VALID' || validation.status === 'VALIDATED';
  const amountMatches = Math.abs(Number(validation.amount) - Number(order.totalAmount)) < 0.01;
  const tranMatches = validation.tran_id === order.tranId;
  const extra = { valId, cardType: String(validation.card_type || cardType || '') };

  if (!validStatus || !amountMatches || !tranMatches) {
    await markUnpaidOrderFailed(tranId, 'FAILED', extra);
    return `${clientUrl}/payment/fail?tranId=${encodeURIComponent(tranId)}&reason=validation_failed`;
  }

  await settlePaidOrder(tranId, extra);
  return resultUrl(await Order.findOne({ tranId }));
}

async function closeUnpaid(payload, status, page) {
  const clientUrl = getPrimaryClientUrl();
  const { tran_id: tranId, card_type: cardType } = payload || {};
  if (typeof tranId !== 'string' || !tranId) {
    return `${clientUrl}/payment/${page}`;
  }
  await markUnpaidOrderFailed(tranId, status, { cardType: String(cardType || '') });
  return `${clientUrl}/payment/${page}?tranId=${encodeURIComponent(tranId)}`;
}

export function handlePaymentFail(payload) {
  return closeUnpaid(payload, 'FAILED', 'fail');
}

export function handlePaymentCancel(payload) {
  return closeUnpaid(payload, 'CANCELLED', 'cancel');
}

export async function listMyPayments(buyerEmail) {
  return Payment.find({ buyerEmail })
    .populate('batchId', 'title cropName image')
    .sort({ createdAt: -1 })
    .lean();
}

export async function listAdminPayments(statusFilter) {
  const query = {};
  if (statusFilter && ['VALID', 'FAILED', 'CANCELLED'].includes(statusFilter)) {
    query.status = statusFilter;
  }

  const [payments, revenueAgg] = await Promise.all([
    Payment.find(query).sort({ createdAt: -1 }).lean(),
    Payment.aggregate([
      { $match: { status: 'VALID' } },
      { $group: { _id: null, totalValidRevenue: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    payments,
    totalValidRevenue: revenueAgg[0]?.totalValidRevenue || 0,
  };
}