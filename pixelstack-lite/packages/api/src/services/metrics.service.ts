import { Request, Response, NextFunction } from 'express';

// Stub metrics service - no prom-client dependency in lite mode

export function metricsMiddleware() {
  return (_req: Request, _res: Response, next: NextFunction) => {
    next();
  };
}

export async function metricsHandler(_req: Request, res: Response) {
  res.json({ status: 'metrics disabled', message: 'Prometheus metrics disabled in lite mode' });
}

export function trackOrder(_status?: string) {}
export function trackRevenue(_amount?: number, _currency?: string) {}
export function updateDbPoolMetrics(_active?: number, _idle?: number, _waiting?: number) {}
export function updateCacheHitRate(_hit?: boolean, _operation?: string) {}
export function trackCacheOperation(_operation: string, _hit?: string, _details?: any) {}
export function trackError(_service: string, _level?: string, _error?: any) {}
export function updateRedisConnectionStatus(_instance: string, _connected: boolean) {}
