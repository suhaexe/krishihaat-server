import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String, default: '' },
    role: {
      type: String,
      enum: ['user', 'operator', 'admin'],
      default: 'user',
    },
    phone: { type: String, default: '', trim: true },
    district: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    farmName: { type: String, default: '', trim: true },
    isVerified: { type: Boolean, default: false },
  },
  {
    collection: 'users',
    timestamps: true,
  }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);