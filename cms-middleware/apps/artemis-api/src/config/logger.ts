import pino from 'pino';

const isDevelopment = process.env.NODE_ENV === 'development';
const usePrettyLogs = isDevelopment || process.env.PRETTY_LOGS === 'true';

export const logger = pino({
  level: process.env.LOG_LEVEL || (isDevelopment ? 'info' : 'warn'),

  transport: usePrettyLogs
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname,service,version,environment',
          singleLine: true,
        },
      }
    : undefined,

  // Base context
  base: {
    service: 'artemis-api',
    version: process.env.npm_package_version || '0.1.0',
    environment: process.env.NODE_ENV || 'development',
  },

  timestamp: false,

  serializers: {
    err: pino.stdSerializers.err,
  },

  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers["x-api-key"]',
      'req.headers.cookie',
      'password',
      'token',
      'secret',
      'apiKey',
    ],
    censor: '[REDACTED]',
  },
});

/**
 * Compact request logging — only errors and slow requests
 */
export function requestLogger() {
  return (req: any, res: any, next: any) => {
    const startTime = Date.now();
    const requestId = req.headers['x-request-id'] || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    req.id = requestId;

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      // Only log errors and slow requests (>1s)
      if (res.statusCode >= 400 || duration > 1000) {
        logger.warn({
          method: req.method,
          url: req.url,
          status: res.statusCode,
          duration: `${duration}ms`,
        });
      }
    });

    next();
  };
}
