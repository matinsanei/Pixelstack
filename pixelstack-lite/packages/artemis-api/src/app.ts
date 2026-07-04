import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { deliveryRouter } from './features/delivery/delivery.router.js';
import { pluginsRouter } from './features/plugins/plugins.router.js';
import { dashboardRouter } from './features/dashboard/dashboard.router.js';

const app: any = express();
const PORT = process.env.PORT || 3100;

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(compression());
app.use(express.json({ limit: '10mb' }));

app.use((req: any, _res: any, next: any) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

app.get('/health', (_req: any, res: any) => {
  res.json({ status: 'ok', service: 'artemis-api', timestamp: new Date().toISOString() });
});

app.use('/api/publish', deliveryRouter);
app.use('/api/plugins', pluginsRouter);
app.use('/api/dashboard', dashboardRouter);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  const server = app.listen(PORT, () => {
    logger.info(`Artemis API running on http://localhost:${PORT}`);
  });

  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer();

export default app;
