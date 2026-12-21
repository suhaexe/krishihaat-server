import app from './app.js';
import { env, validateEnv } from './config/env.js';
import { connectDB } from './config/db.js';

async function startServer() {
  validateEnv();
  await connectDB();
  console.log('Connected to MongoDB');

  app.listen(env.port, () => {
    console.log(`KrishiHaat server listening on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});