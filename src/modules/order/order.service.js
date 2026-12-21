import crypto from 'crypto';
import mongoose from 'mongoose';
import { Order } from './order.model.js';
import { Batch } from '../batch/batch.model.js';
import { User } from '../user/user.model.js';
import { Payment } from '../payment/payment.model.js';
import { initSslCommerzSession } from '../payment/payment.service.js';
import { ApiError } from '../../utils/apiError.js';
import { BANGLADESH_DISTRICTS } from '../../utils/districts.js';

function getDhakaTodayStart() {
  const now = new Date();
  const dhakaMs = now.getTime() + 6 * 60 * 60 * 1000;
  const dhakaDate = new Date(dhakaMs);
  dhakaDate.setUTCHours(0, 0, 0, 0);
  return new Date(dhakaDate.getTime() - 6 * 60 * 60 * 1000);
}

export async function createPreOrderAndInitPayment(buyerUser, payload) {
  const { batchId, buyerPhone, deliveryAddress, deliveryDistrict, quantityKg } = payload;

  if (!batchId || !mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(400, 'Valid batchId is required');
  }
  if (!buyerPhone?.trim() || !deliveryAddress?.trim() || !deliveryDistrict) {
    throw new ApiError(400, 'Phone, delivery address, and delivery district are required');
  }
  if (!BANGLADESH_DISTRICTS.includes(deliveryDistrict)) {
    throw new ApiError(400, 'Invalid delivery district selected');
  }

  const qty = Number(quantityKg);
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new ApiError(400, 'Quantity (kg) must be a positive whole number');
  }

  const batch = await Batch.findById(batchId).lean();
  if (!batch) {
    throw new ApiError(404, 'Harvest batch not found');
  }
  if (batch.status !== 'open') {
    throw new ApiError(400, 'This batch is no longer open for pre-orders');
  }
  if (new Date(batch.harvestDate) < getDhakaTodayStart()) {
    throw new ApiError(400, 'Harvest date has already passed for this batch');
  }

  const operator = await User.findOne({ email: batch.operatorEmail }).select('isVerified').lean();
  if (!operator?.isVerified) {
    throw new ApiError(400, 'This operator is currently not verified for new orders');
  }

  if (batch.availableKg <= 0) {
    throw new ApiError(400, 'This batch is sold out');
  }
  if (qty < batch.minOrderKg) {
    throw new ApiError(400, `Minimum order for this batch is ${batch.minOrderKg} kg`);
  }
  if (qty > batch.availableKg) {
    throw new ApiError(400, `Only ${batch.availableKg} kg is available in this batch`);
  }

  // Server-side authoritative total calculation
  const totalAmount = qty * batch.pricePerKg + batch.deliveryCharge;
  const tranId = `KH-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const order = await Order.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: buyerUser.name,
    buyerEmail: buyerUser.email,
    buyerPhone: buyerPhone.trim(),
    deliveryAddress: deliveryAddress.trim(),
    deliveryDistrict,
    quantityKg: qty,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: 'pending',
    paymentStatus: 'unpaid',
    tranId,
  });

  const gatewayUrl = await initSslCommerzSession(order);

  return {
    order: order.toObject(),
    gatewayUrl,
  };
}

export async function listMyOrders(buyerEmail, statusFilter) {
  const query = { buyerEmail };
  if (
    statusFilter &&
    ['pending', 'confirmed', 'dispatched', 'delivered', 'failed', 'cancelled'].includes(statusFilter)
  ) {
    query.status = statusFilter;
  }
  return Order.find(query).sort({ createdAt: -1 }).lean();
}

export async function getOrderByTranId(buyerEmail, tranId) {
  if (!tranId?.trim()) {
    throw new ApiError(400, 'Transaction ID is required');
  }
  const order = await Order.findOne({ tranId: tranId.trim(), buyerEmail }).lean();
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  return order;
}

export async function listOrdersForOperatorBatch(batchId, operatorEmail) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(400, 'Invalid batch ID');
  }

  const batch = await Batch.findById(batchId).lean();
  if (!batch) {
    throw new ApiError(404, 'Batch not found');
  }
  if (batch.operatorEmail !== operatorEmail) {
    throw new ApiError(403, 'Forbidden: You can only view orders for your own batches');
  }

  const [orders, revenueAgg] = await Promise.all([
    Order.find({ batchId: batch._id }).sort({ createdAt: -1 }).lean(),
    Payment.aggregate([
      { $match: { batchId: batch._id, status: 'VALID' } },
      { $group: { _id: null, revenue: { $sum: '$amount' } } },
    ]),
  ]);

  const paidOrders = orders.filter((o) =>
    ['confirmed', 'dispatched', 'delivered'].includes(o.status)
  );
  const totalKgSold = paidOrders.reduce((sum, o) => sum + o.quantityKg, 0);

  return {
    batch,
    orders,
    summary: {
      totalOrders: orders.length,
      totalKgSold,
      kgLeft: batch.availableKg,
      revenue: revenueAgg[0]?.revenue || 0,
    },
  };
}

export async function submitOrderReview(orderId, buyerEmail, payload) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new ApiError(400, 'Invalid order ID');
  }

  const rating = Number(payload.rating);
  const comment = String(payload.comment || '').trim();

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError(400, 'Rating must be a whole number between 1 and 5');
  }
  if (!comment) {
    throw new ApiError(400, 'Please write a short review comment');
  }
  if (comment.length > 500) {
    throw new ApiError(400, 'Review comment must be 500 characters or fewer');
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  if (order.buyerEmail !== buyerEmail) {
    throw new ApiError(403, 'Forbidden: You can only review your own orders');
  }
  if (order.status !== 'delivered') {
    throw new ApiError(400, 'You can only review an order after it is delivered');
  }
  if (order.review) {
    throw new ApiError(400, 'You have already reviewed this order');
  }

  order.review = { rating, comment, createdAt: new Date() };
  await order.save();

  const stats = await Order.aggregate([
    { $match: { batchId: order.batchId, 'review.rating': { $exists: true } } },
    {
      $group: {
        _id: '$batchId',
        averageRating: { $avg: '$review.rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  if (stats[0]) {
    await Batch.findByIdAndUpdate(order.batchId, {
      averageRating: Math.round(stats[0].averageRating * 10) / 10,
      reviewCount: stats[0].reviewCount,
    });
  }

  return order.toObject();
}

export async function getBatchReviews(batchId) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(400, 'Invalid batch ID');
  }
  const orders = await Order.find({
    batchId,
    'review.rating': { $exists: true },
  })
    .select('buyerName review createdAt')
    .sort({ 'review.createdAt': -1 })
    .lean();

  return orders.map((o) => ({
    buyerName: o.buyerName,
    rating: o.review.rating,
    comment: o.review.comment,
    createdAt: o.review.createdAt,
  }));
}