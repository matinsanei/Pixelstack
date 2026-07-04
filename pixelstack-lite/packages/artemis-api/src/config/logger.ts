import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV !== 'production' ? { target: 'pino-pretty' } : undefined,
});

export function requestLogger() {
  return (req: any, _res: any, next: any) => {
    logger.info(`${req.method} ${req.path}`);
    next();
  };
}
