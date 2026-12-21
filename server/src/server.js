import app from './app.js';
import env, { validateEnv } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';

const startServer = async () => {
  validateEnv();
  await connectDatabase();
  console.log('[CyberTrace] Connected to MongoDB.');

  const server = app.listen(env.port, () => {
    console.log(`[CyberTrace] API server listening on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`[CyberTrace] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

startServer().catch((err) => {
  console.error('[CyberTrace] Failed to start server:', err.message);
  process.exit(1);
});
