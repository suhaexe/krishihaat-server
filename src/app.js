import express from 'express';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { getAuth } from './config/betterAuth.js';
import authRoutes from './modules/auth/auth.route.js';
import userRoutes from './modules/user/user.route.js';
import cropRoutes from './modules/crop/crop.route.js';
import batchRoutes from './modules/batch/batch.route.js';
import orderRoutes from './modules/order/order.route.js';
import paymentRoutes from './modules/payment/payment.route.js';
import statsRoutes from './modules/stats/stats.route.js';
import aiRoutes from './modules/ai/ai.route.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';

const app = express();

const allowedOrigins = env.clientUrl
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsMiddleware = cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
});

// SSLCommerz posts to these from its own origin, so the CORS allow-list must not apply
const gatewayCallback = /^\/api\/payment\/(success|fail|cancel|ipn)\/?$/i;
app.use((req, res, next) =>
  gatewayCallback.test(req.path) ? next() : corsMiddleware(req, res, next)
);

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth/token', express.json(), authRoutes);

app.all('/api/auth/*splat', (req, res, next) => {
  const auth = getAuth();
  return toNodeHandler(auth)(req, res, next);
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to KrishiHaat API',
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'KrishiHaat API is running',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', userRoutes);
app.use('/api', cropRoutes);
app.use('/api', batchRoutes);
app.use('/api', orderRoutes);
app.use('/api', paymentRoutes);
app.use('/api', statsRoutes);
app.use('/api', aiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;