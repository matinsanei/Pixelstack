// Performance monitor stub - simplified for lite mode
export function performanceMiddleware(req: any, _res: any, next: any) {
  const start = Date.now();
  _res.on('finish', () => {
    const duration = Date.now() - start;
    if (duration > 1000) {
      console.warn(`[SLOW] ${req.method} ${req.path} took ${duration}ms`);
    }
  });
  next();
}

export const performanceMonitor = {
  recordRequest(_duration: number, _isError: boolean) {},
  getMetrics() { return {}; },
};

export async function executeRead(sql: string, params?: any[]) {
  const { pool } = await import('../config/drizzle.js');
  return pool.query(sql, params);
}

export function updateDbPoolMetrics() {}
