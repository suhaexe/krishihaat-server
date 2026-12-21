import mongoose from 'mongoose';
import { User } from './user.model.js';
import { ApiError } from '../../utils/apiError.js';
import { BANGLADESH_DISTRICTS } from '../../utils/districts.js';

export async function updateMyProfile(email, payload) {
  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const { name, image, phone, district, address, farmName } = payload;

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (!trimmed) throw new ApiError(400, 'Name cannot be empty');
    user.name = trimmed;
  }

  if (image !== undefined) {
    user.image = String(image).trim();
  }

  if (phone !== undefined) {
    user.phone = String(phone).trim();
  }

  if (district !== undefined && district !== '') {
    if (!BANGLADESH_DISTRICTS.includes(district)) {
      throw new ApiError(400, 'Invalid district selected');
    }
    user.district = district;
  }

  if (address !== undefined) {
    user.address = String(address).trim();
  }

  if (farmName !== undefined && user.role === 'operator') {
    const trimmedFarm = String(farmName).trim();
    if (!trimmedFarm) throw new ApiError(400, 'Farm name cannot be empty for operators');
    user.farmName = trimmedFarm;
  }

  await user.save();
  return user.toObject();
}

export async function listAllUsers(roleFilter) {
  const query = {};
  if (roleFilter && ['user', 'operator', 'admin'].includes(roleFilter)) {
    query.role = roleFilter;
  }
  return User.find(query).sort({ createdAt: -1 }).lean();
}

export async function setOperatorVerification(userId, isVerified) {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new ApiError(400, 'Invalid user ID');
  }
  if (typeof isVerified !== 'boolean') {
    throw new ApiError(400, 'isVerified must be a boolean');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  if (user.role !== 'operator') {
    throw new ApiError(400, 'Only operator accounts can be verified or unverified');
  }

  user.isVerified = isVerified;
  await user.save();
  return user.toObject();
}