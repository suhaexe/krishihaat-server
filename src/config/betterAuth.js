import mongoose from 'mongoose';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { env } from './env.js';

let authInstance = null;

export function getAuth() {
  if (authInstance) {
    return authInstance;
  }

  const client = mongoose.connection.getClient();
  const db = client.db();

  const trustedOrigins = env.clientUrl
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const socialProviders = {};
  if (env.googleClientId && env.googleClientSecret) {
    socialProviders.google = {
      clientId: env.googleClientId,
      clientSecret: env.googleClientSecret,
    };
  }

  authInstance = betterAuth({
    database: mongodbAdapter(db),
    secret: env.betterAuthSecret,
    baseURL: env.serverUrl,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
    },
    socialProviders,
    hooks: {
      // Password rule: at least 6 characters, one uppercase and one lowercase letter
      before: createAuthMiddleware(async (ctx) => {
        const fields = {
          '/sign-up/email': 'password',
          '/change-password': 'newPassword',
          '/reset-password': 'newPassword',
        };
        const field = fields[ctx.path];
        if (!field) return;
        const password = String(ctx.body?.[field] || '');
        if (password.length < 6 || !/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
          throw new APIError('BAD_REQUEST', {
            message: 'Password needs at least 6 characters, one uppercase and one lowercase letter',
          });
        }
      }),
    },
    user: {
      modelName: 'users',
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'user',
          input: true,
        },
        phone: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        district: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        address: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        farmName: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        isVerified: {
          type: 'boolean',
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        update: {
          // Nobody can change their own role through Better Auth
          before: async (data) => {
            if (data.role !== undefined) {
              throw new APIError('FORBIDDEN', { message: 'Role cannot be changed' });
            }
          },
        },
        create: {
          before: async (user) => {
            const safeRole =
              user.role === 'operator' ? 'operator' : 'user';
            return {
              data: {
                ...user,
                role: safeRole,
                isVerified: false,
                farmName: safeRole === 'operator' ? (user.farmName || '').trim() : '',
              },
            };
          },
        },
      },
    },
  });

  return authInstance;
}