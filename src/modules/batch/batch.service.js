import mongoose from "mongoose";
import { Batch } from "./batch.model.js";
import { Crop } from "../crop/crop.model.js";
import { User } from "../user/user.model.js";
import { Order } from "../order/order.model.js";
import { ApiError } from "../../utils/apiError.js";
import { BANGLADESH_DISTRICTS } from "../../utils/districts.js";

function getDhakaTodayStart() {
  const now = new Date();
  const dhakaMs = now.getTime() + 6 * 60 * 60 * 1000;
  const dhakaDate = new Date(dhakaMs);
  dhakaDate.setUTCHours(0, 0, 0, 0);
  return new Date(dhakaDate.getTime() - 6 * 60 * 60 * 1000);
}

export async function listPublicBatches(queryParams) {
  const {
    search = "",
    category = "",
    district = "",
    sort = "latest",
    home = "",
  } = queryParams;

  const page = Math.max(1, Number(queryParams.page) || 1);
  const limit =
    home === "true"
      ? 6
      : Math.min(50, Math.max(1, Number(queryParams.limit) || 9));

  const verifiedOperatorEmails = await User.find({
    role: "operator",
    isVerified: true,
  }).distinct("email");

  const query = {
    status: "open",
    operatorEmail: { $in: verifiedOperatorEmails },
  };

  if (home === "true") {
    query.availableKg = { $gt: 0 };
    query.harvestDate = { $gte: getDhakaTodayStart() };
  }

  if (search && search.trim()) {
    const safeRegex = new RegExp(
      search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
    query.$or = [{ title: safeRegex }, { cropName: safeRegex }];
  }

  if (category && category.trim()) {
    query.category = category.trim();
  }

  if (district && district.trim()) {
    query.district = district.trim();
  }

  let sortBy = { createdAt: -1 };
  if (sort === "price-asc") sortBy = { pricePerKg: 1 };
  else if (sort === "price-desc") sortBy = { pricePerKg: -1 };
  else if (sort === "harvest-soonest") sortBy = { harvestDate: 1 };

  const [batches, total] = await Promise.all([
    Batch.find(query)
      .sort(sortBy)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Batch.countDocuments(query),
  ]);

  return {
    batches,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getBatchById(batchId) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(404, "Batch not found");
  }

  const batch = await Batch.findById(batchId).lean();
  if (!batch) {
    throw new ApiError(404, "Batch not found");
  }

  const operator = await User.findOne({ email: batch.operatorEmail })
    .select("isVerified")
    .lean();
  const isOperatorVerified = Boolean(operator?.isVerified);
  const isHarvestDatePassed =
    new Date(batch.harvestDate) < getDhakaTodayStart();

  return {
    batch,
    isOperatorVerified,
    isHarvestDatePassed,
  };
}

export async function createBatch(operatorUser, payload) {
  const {
    cropId,
    title,
    description,
    image,
    district,
    harvestDate,
    totalKg,
    pricePerKg,
    minOrderKg,
    deliveryCharge,
  } = payload;

  if (!cropId || !mongoose.Types.ObjectId.isValid(cropId)) {
    throw new ApiError(400, "Valid cropId is required");
  }

  const crop = await Crop.findById(cropId).lean();
  if (!crop) {
    throw new ApiError(404, "Selected crop not found");
  }
  if (!crop.isActive) {
    throw new ApiError(400, "Cannot create a batch for an inactive crop");
  }

  if (!title?.trim() || !description?.trim() || !image?.trim()) {
    throw new ApiError(400, "Title, description, and image are required");
  }

  if (!district || !BANGLADESH_DISTRICTS.includes(district)) {
    throw new ApiError(400, "Valid Bangladesh district is required");
  }

  const parsedDate = new Date(harvestDate);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
    throw new ApiError(400, "Harvest date must be a valid future date");
  }

  const numTotalKg = Number(totalKg);
  const numPricePerKg = Number(pricePerKg);
  const numMinOrderKg = Number(minOrderKg);
  const numDeliveryCharge = Number(deliveryCharge);

  if (
    !Number.isInteger(numTotalKg) ||
    numTotalKg <= 0 ||
    !Number.isFinite(numPricePerKg) ||
    numPricePerKg <= 0 ||
    !Number.isInteger(numMinOrderKg) ||
    numMinOrderKg <= 0 ||
    !Number.isFinite(numDeliveryCharge) ||
    numDeliveryCharge < 0
  ) {
    throw new ApiError(
      400,
      "Total kg and min order must be positive whole numbers; price > 0 and delivery charge >= 0",
    );
  }

  if (numMinOrderKg > numTotalKg) {
    throw new ApiError(400, "Minimum order kg cannot exceed total kg");
  }

  const batch = await Batch.create({
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title: title.trim(),
    description: description.trim(),
    image: image.trim(),
    district,
    harvestDate: parsedDate,
    totalKg: numTotalKg,
    availableKg: numTotalKg,
    pricePerKg: numPricePerKg,
    minOrderKg: numMinOrderKg,
    deliveryCharge: numDeliveryCharge,
    status: "open",
    operatorName: operatorUser.name,
    operatorEmail: operatorUser.email,
    farmName: operatorUser.farmName || operatorUser.name,
  });

  return batch.toObject();
}

export async function updateBatch(batchId, operatorEmail, payload) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(400, "Invalid batch ID");
  }

  const batch = await Batch.findById(batchId);
  if (!batch) {
    throw new ApiError(404, "Batch not found");
  }
  if (batch.operatorEmail !== operatorEmail) {
    throw new ApiError(403, "Forbidden: You can only edit your own batches");
  }
  if (batch.status !== "open") {
    throw new ApiError(400, "Only open batches can be edited");
  }

  const soldKg = batch.totalKg - batch.availableKg;

  if (payload.title !== undefined) {
    const trimmed = String(payload.title).trim();
    if (!trimmed) throw new ApiError(400, "Title cannot be empty");
    batch.title = trimmed;
  }
  if (payload.description !== undefined) {
    const trimmed = String(payload.description).trim();
    if (!trimmed) throw new ApiError(400, "Description cannot be empty");
    batch.description = trimmed;
  }
  if (payload.image !== undefined) {
    const trimmed = String(payload.image).trim();
    if (!trimmed) throw new ApiError(400, "Image cannot be empty");
    batch.image = trimmed;
  }
  if (payload.district !== undefined) {
    if (!BANGLADESH_DISTRICTS.includes(payload.district)) {
      throw new ApiError(400, "Invalid district");
    }
    batch.district = payload.district;
  }
  if (payload.harvestDate !== undefined) {
    const parsedDate = new Date(payload.harvestDate);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
      throw new ApiError(400, "Harvest date must be a valid future date");
    }
    batch.harvestDate = parsedDate;
  }
  if (payload.totalKg !== undefined) {
    const newTotal = Number(payload.totalKg);
    if (!Number.isInteger(newTotal) || newTotal <= 0) {
      throw new ApiError(400, "totalKg must be a positive whole number");
    }
    if (newTotal < soldKg) {
      throw new ApiError(
        400,
        `totalKg cannot be less than already sold kg (${soldKg})`,
      );
    }
    batch.totalKg = newTotal;
    batch.availableKg = newTotal - soldKg;
  }
  if (payload.pricePerKg !== undefined) {
    const price = Number(payload.pricePerKg);
    if (!Number.isFinite(price) || price <= 0)
      throw new ApiError(400, "pricePerKg must be > 0");
    batch.pricePerKg = price;
  }
  if (payload.minOrderKg !== undefined) {
    const minKg = Number(payload.minOrderKg);
    if (!Number.isInteger(minKg) || minKg <= 0) {
      throw new ApiError(400, "minOrderKg must be a positive whole number");
    }
    if (minKg > batch.totalKg) {
      throw new ApiError(400, "minOrderKg cannot exceed totalKg");
    }
    batch.minOrderKg = minKg;
  }
  if (payload.deliveryCharge !== undefined) {
    const charge = Number(payload.deliveryCharge);
    if (!Number.isFinite(charge) || charge < 0) {
      throw new ApiError(400, "deliveryCharge must be >= 0");
    }
    batch.deliveryCharge = charge;
  }

  await batch.save();
  return batch.toObject();
}

export async function deleteBatch(batchId, operatorEmail) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(400, "Invalid batch ID");
  }

  const batch = await Batch.findById(batchId);
  if (!batch) {
    throw new ApiError(404, "Batch not found");
  }
  if (batch.operatorEmail !== operatorEmail) {
    throw new ApiError(403, "Forbidden: You can only delete your own batches");
  }

  const hasConfirmedOrder = await Order.exists({
    batchId: batch._id,
    status: { $in: ["confirmed", "dispatched", "delivered"] },
  });
  if (hasConfirmedOrder || batch.availableKg < batch.totalKg) {
    throw new ApiError(
      400,
      "Cannot delete a batch that already has confirmed orders",
    );
  }

  await batch.deleteOne();
  return { deletedId: batchId };
}

export async function updateBatchStatus(batchId, operatorEmail, nextStatus) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(400, "Invalid batch ID");
  }

  const batch = await Batch.findById(batchId);
  if (!batch) {
    throw new ApiError(404, "Batch not found");
  }
  if (batch.operatorEmail !== operatorEmail) {
    throw new ApiError(403, "Forbidden: You can only update your own batches");
  }

  const allowedTransitions = {
    open: ["dispatched", "cancelled"],
    dispatched: ["delivered"],
    delivered: [],
    cancelled: [],
  };

  if (!allowedTransitions[batch.status]?.includes(nextStatus)) {
    throw new ApiError(
      400,
      `Invalid status transition from '${batch.status}' to '${nextStatus}'`,
    );
  }

  batch.status = nextStatus;
  await batch.save();

  if (nextStatus === "dispatched") {
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed" },
      { $set: { status: "dispatched" } },
    );
  } else if (nextStatus === "delivered") {
    await Order.updateMany(
      { batchId: batch._id, status: "dispatched" },
      { $set: { status: "delivered" } },
    );
  } else if (nextStatus === "cancelled") {
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed", paymentStatus: "paid" },
      { $set: { status: "cancelled", paymentStatus: "refund_pending" } },
    );
  }

  return batch.toObject();
}

export async function listOperatorBatches(operatorEmail) {
  return Batch.find({ operatorEmail }).sort({ createdAt: -1 }).lean();
}

export async function listAdminBatches(statusFilter) {
  const query = {};
  if (
    statusFilter &&
    ["open", "dispatched", "delivered", "cancelled"].includes(statusFilter)
  ) {
    query.status = statusFilter;
  }
  return Batch.find(query).sort({ createdAt: -1 }).lean();
}
