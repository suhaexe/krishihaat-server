import mongoose from 'mongoose';
import { Crop, CROP_CATEGORIES } from './crop.model.js';
import { Batch } from '../batch/batch.model.js';
import { ApiError } from '../../utils/apiError.js';

export async function listCrops({ includeInactive = false } = {}) {
  const query = includeInactive ? {} : { isActive: true };
  return Crop.find(query).sort({ createdAt: -1 }).lean();
}

export async function createCrop(payload) {
  const { name, category, image, season, description, isActive } = payload;

  if (!name?.trim() || !category || !image?.trim() || !season?.trim() || !description?.trim()) {
    throw new ApiError(400, 'Name, category, image, season, and description are required');
  }
  if (!CROP_CATEGORIES.includes(category)) {
    throw new ApiError(400, `Category must be one of: ${CROP_CATEGORIES.join(', ')}`);
  }

  const existing = await Crop.findOne({
    name: { $regex: `^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  });
  if (existing) {
    throw new ApiError(409, 'A crop with this name already exists');
  }

  const crop = await Crop.create({
    name: name.trim(),
    category,
    image: image.trim(),
    season: season.trim(),
    description: description.trim(),
    isActive: typeof isActive === 'boolean' ? isActive : true,
  });

  return crop.toObject();
}

export async function updateCrop(cropId, payload) {
  if (!mongoose.Types.ObjectId.isValid(cropId)) {
    throw new ApiError(400, 'Invalid crop ID');
  }

  const crop = await Crop.findById(cropId);
  if (!crop) {
    throw new ApiError(404, 'Crop not found');
  }

  const { name, category, image, season, description, isActive } = payload;

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (!trimmed) throw new ApiError(400, 'Crop name cannot be empty');
    const duplicate = await Crop.findOne({
      _id: { $ne: crop._id },
      name: { $regex: `^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });
    if (duplicate) throw new ApiError(409, 'Another crop with this name already exists');
    crop.name = trimmed;
  }

  if (category !== undefined) {
    if (!CROP_CATEGORIES.includes(category)) {
      throw new ApiError(400, `Category must be one of: ${CROP_CATEGORIES.join(', ')}`);
    }
    crop.category = category;
  }

  if (image !== undefined) {
    const trimmed = String(image).trim();
    if (!trimmed) throw new ApiError(400, 'Image URL cannot be empty');
    crop.image = trimmed;
  }

  if (season !== undefined) {
    const trimmed = String(season).trim();
    if (!trimmed) throw new ApiError(400, 'Season cannot be empty');
    crop.season = trimmed;
  }

  if (description !== undefined) {
    const trimmed = String(description).trim();
    if (!trimmed) throw new ApiError(400, 'Description cannot be empty');
    crop.description = trimmed;
  }

  if (typeof isActive === 'boolean') {
    crop.isActive = isActive;
  }

  await crop.save();
  return crop.toObject();
}

export async function deleteCrop(cropId) {
  if (!mongoose.Types.ObjectId.isValid(cropId)) {
    throw new ApiError(400, 'Invalid crop ID');
  }

  const crop = await Crop.findById(cropId);
  if (!crop) {
    throw new ApiError(404, 'Crop not found');
  }

  const usedInBatch = await Batch.exists({ cropId: crop._id });
  if (usedInBatch) {
    throw new ApiError(
      400,
      'This crop is used by existing harvest batches and cannot be deleted. Make it inactive instead.'
    );
  }

  await crop.deleteOne();
  return { deletedId: cropId };
}