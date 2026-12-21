import { Order } from '../order/order.model.js';
import { Batch } from '../batch/batch.model.js';
import { Payment } from '../payment/payment.model.js';
import { User } from '../user/user.model.js';

export async function getUserStats(buyerEmail) {
  const [orderAgg, spentAgg] = await Promise.all([
    Order.aggregate([
      { $match: { buyerEmail } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          activeOrders: {
            $sum: {
              $cond: [{ $in: ['$status', ['confirmed', 'dispatched']] }, 1, 0],
            },
          },
          totalKgPurchased: {
            $sum: {
              $cond: [
                { $in: ['$status', ['confirmed', 'dispatched', 'delivered']] },
                '$quantityKg',
                0,
              ],
            },
          },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { buyerEmail, status: 'VALID' } },
      { $group: { _id: null, totalSpent: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    totalOrders: orderAgg[0]?.totalOrders || 0,
    activeOrders: orderAgg[0]?.activeOrders || 0,
    totalKgPurchased: orderAgg[0]?.totalKgPurchased || 0,
    totalSpent: spentAgg[0]?.totalSpent || 0,
  };
}

export async function getOperatorStats(operatorEmail) {
  const [batchAgg, revenueAgg] = await Promise.all([
    Batch.aggregate([
      { $match: { operatorEmail } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: {
            $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] },
          },
          totalKgSold: {
            $sum: { $subtract: ['$totalKg', '$availableKg'] },
          },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { operatorEmail, status: 'VALID' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    totalBatches: batchAgg[0]?.totalBatches || 0,
    openBatches: batchAgg[0]?.openBatches || 0,
    totalKgSold: batchAgg[0]?.totalKgSold || 0,
    totalRevenue: revenueAgg[0]?.totalRevenue || 0,
  };
}

export async function getAdminStats() {
  const [userAgg, totalBatches, revenueAgg, revenueByCategory] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          totalOperators: {
            $sum: { $cond: [{ $eq: ['$role', 'operator'] }, 1, 0] },
          },
          pendingOperators: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$role', 'operator'] }, { $eq: ['$isVerified', false] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Batch.countDocuments(),
    Payment.aggregate([
      { $match: { status: 'VALID' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      { $match: { status: 'VALID' } },
      {
        $lookup: {
          from: 'batches',
          localField: 'batchId',
          foreignField: '_id',
          as: 'batch',
        },
      },
      { $unwind: { path: '$batch', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ['$batch.category', 'Other'] },
          revenue: { $sum: '$amount' },
          orders: { $sum: 1 },
        },
      },
      { $project: { _id: 0, category: '$_id', revenue: 1, orders: 1 } },
      { $sort: { revenue: -1 } },
    ]),
  ]);

  return {
    totalUsers: userAgg[0]?.totalUsers || 0,
    totalOperators: userAgg[0]?.totalOperators || 0,
    pendingOperators: userAgg[0]?.pendingOperators || 0,
    totalBatches,
    totalRevenue: revenueAgg[0]?.totalRevenue || 0,
    revenueByCategory,
  };
}