import dotenv from 'dotenv';

dotenv.config();

const requiredVars = ['MONGODB_URI', 'BETTER_AUTH_SECRET', 'JWT_SECRET'];

export function validateEnv() {
  const missing = requiredVars.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  serverUrl: process.env.SERVER_URL || 'http://localhost:5000',
  betterAuthSecret: process.env.BETTER_AUTH_SECRET,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  sslcStoreId: process.env.SSLC_STORE_ID || '',
  sslcStorePassword: process.env.SSLC_STORE_PASSWORD || '',
  sslcIsLive: process.env.SSLC_IS_LIVE === 'true',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
};