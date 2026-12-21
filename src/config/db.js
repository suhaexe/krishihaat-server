import mongoose from 'mongoose';
import { env } from './env.js';

let cached = globalThis.__mongooseCache;

if (!cached) {
  cached = { conn: null, promise: null };
  globalThis.__mongooseCache = cached;
}

export async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(env.mongodbUri, {
        bufferCommands: false,
      })
      .then((mongooseInstance) => mongooseInstance);
  }

  cached.conn = await cached.promise;
  return cached.conn;
}