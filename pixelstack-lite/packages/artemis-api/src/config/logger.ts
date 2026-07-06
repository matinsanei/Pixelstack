/**
 * @fileoverview Structured Logging Configuration
 * @module config/logger
 * 
 * Production-grade logging with Pino for high-performance structured logs.
 */

import pino from 'pino';

const isDevelopment = process.env.NODE_ENV === 'development';
const usePrettyLogs = isDevelopment || process.env.PRETTY_LOGS === 'true';

export const logger = pino({
  level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
  
  // Performance: Disable in production unless explicitly requested, use pino-pretty in dev
  transport: usePrettyLogs
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname',
        },
      }
    : undefined,

  // Base context
  base: {
    service: 'artemis-api',
    version: process.env.npm_package_version || '0.1.0',
    environment: process.env.NODE_ENV || 'development',
  },

  // Timestamp format
  timestamp: pino.stdTimeFunctions.isoTime,

  // Serializers for common objects
  serializers: {
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
    err: pino.stdSerializers.err,
  },

  // Redact sensitive fields
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers["x-api-key"]',
      'password',
      'token',
      'secret',
      'apiKey',
    ],
    censor: '[REDACTED]',
  },
});

/**
 * Request logging middleware
 */
export function requestLogger() {
  return (req: any, res: any, next: any) => {
    const startTime = Date.now();
    const requestId = req.headers['x-request-id'] || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    req.id = requestId;
    req.log = logger.child({ requestId });

    // Log request
    req.log.info(
      {
        req: {
          method: req.method,
          url: req.url,
          headers: req.headers,
          query: req.query,
        },
      },
      'Incoming request'
    );

    // Log response
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      req.log.info(
        {
          res: {
            statusCode: res.statusCode,
            headers: res.getHeaders(),
          },
          duration,
        },
        'Request completed'
      );
    });

    next();
  };
}
