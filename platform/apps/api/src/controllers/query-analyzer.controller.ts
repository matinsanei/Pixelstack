/**
 * Query Performance Analyzer Controller
 * Enterprise-grade database performance monitoring
 */

import { Request, Response, NextFunction } from 'express';
import { pool } from '../config/drizzle.js';
import { logger } from '../utils/logger.js';

/* ============================================================
 * GET /api/db/slow-queries
 * ============================================================ */
export const getSlowQueries = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const minDuration = parseInt(req.query.min_duration as string) || 100;

    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT * FROM analyze_slow_queries($1)`,
        [minDuration]
      );

      return res.json({
        success: true,
        minDuration: `${minDuration}ms`,
        count: result.rows.length,
        queries: result.rows.map((row) => ({
          query:
            row.query.substring(0, 200) +
            (row.query.length > 200 ? '...' : ''),
          fullQuery: row.query,
          calls: Number(row.calls),
          totalTime: `${Number(row.total_time).toFixed(2)}ms`,
          meanTime: `${Number(row.mean_time).toFixed(2)}ms`,
          maxTime: `${Number(row.max_time).toFixed(2)}ms`,
        })),
      });
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    logger.error('Failed to get slow queries:', error);
    return next(error instanceof Error ? error : new Error('Unknown error'));
  }
};

/* ============================================================
 * GET /api/db/index-usage
 * ============================================================ */
export const getIndexUsage = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const client = await pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM get_index_usage_stats()
        ORDER BY idx_scan DESC
        LIMIT 50
      `);

      const unusedIndexes = result.rows.filter(
        (row) => Number(row.idx_scan) === 0
      );

      return res.json({
        success: true,
        totalIndexes: result.rows.length,
        unusedIndexes: unusedIndexes.length,
        mostUsed: result.rows.slice(0, 10).map((row) => ({
          table: row.tablename,
          index: row.indexname,
          scans: Number(row.idx_scan),
          tupsRead: Number(row.idx_tup_read),
          tupsFetch: Number(row.idx_tup_fetch),
          efficiency:
            row.idx_tup_read > 0
              ? `${((row.idx_tup_fetch / row.idx_tup_read) * 100).toFixed(2)}%`
              : 'N/A',
        })),
        unused: unusedIndexes.map((row) => ({
          table: row.tablename,
          index: row.indexname,
        })),
      });
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    logger.error('Failed to get index usage:', error);
    return next(error instanceof Error ? error : new Error('Unknown error'));
  }
};

/* ============================================================
 * GET /api/db/table-stats
 * ============================================================ */
export const getTableStats = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const client = await pool.connect();
    try {
      const result = await client.query(`
        SELECT 
          schemaname,
          tablename,
          pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS total_size,
          pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) AS table_size,
          pg_size_pretty(pg_indexes_size(schemaname||'.'||tablename)) AS indexes_size,
          n_live_tup as row_count,
          n_dead_tup as dead_rows,
          last_vacuum,
          last_autovacuum,
          last_analyze,
          last_autoanalyze
        FROM pg_stat_user_tables
        ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
      `);

      return res.json({
        success: true,
        tables: result.rows.map((row) => {
          const rowCount = Number(row.row_count || 0);
          const deadRows = Number(row.dead_rows || 0);

          return {
            schema: row.schemaname,
            table: row.tablename,
            totalSize: row.total_size,
            tableSize: row.table_size,
            indexesSize: row.indexes_size,
            rowCount,
            deadRows,
            deadRowsPercent:
              rowCount > 0
                ? `${((deadRows / rowCount) * 100).toFixed(2)}%`
                : '0%',
            lastVacuum: row.last_vacuum,
            lastAutovacuum: row.last_autovacuum,
            lastAnalyze: row.last_analyze,
            lastAutoanalyze: row.last_autoanalyze,
            needsVacuum: deadRows > rowCount * 0.1,
          };
        }),
      });
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    logger.error('Failed to get table stats:', error);
    return next(error instanceof Error ? error : new Error('Unknown error'));
  }
};

/* ============================================================
 * POST /api/db/explain
 * ============================================================ */
export const explainQuery = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { query } = req.body;

    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Query is required',
      });
    }

    if (!query.trim().toUpperCase().startsWith('SELECT')) {
      return res.status(400).json({
        success: false,
        error: 'Only SELECT statements are allowed',
      });
    }

    const client = await pool.connect();
    try {
      const explainResult = await client.query(
        `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${query}`
      );

      const plan = explainResult.rows[0]['QUERY PLAN'][0];

      return res.json({
        success: true,
        query,
        executionTime: `${plan['Execution Time']}ms`,
        planningTime: `${plan['Planning Time']}ms`,
        totalTime: `${(
          plan['Execution Time'] + plan['Planning Time']
        ).toFixed(2)}ms`,
        plan: plan.Plan,
        insights: {
          usesIndex: JSON.stringify(plan).includes('Index Scan'),
          usesSeqScan: JSON.stringify(plan).includes('Seq Scan'),
          bufferHits: plan['Buffers']?.['Shared Hit Blocks'] || 0,
          bufferReads: plan['Buffers']?.['Shared Read Blocks'] || 0,
        },
      });
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    logger.error('Failed to explain query:', error);
    return next(error instanceof Error ? error : new Error('Unknown error'));
  }
};

/* ============================================================
 * GET /api/db/cache-stats
 * ============================================================ */
export const getCacheStats = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const client = await pool.connect();
    try {
      const result = await client.query(`
        SELECT 
          sum(heap_blks_read) as heap_read,
          sum(heap_blks_hit) as heap_hit,
          sum(heap_blks_hit) / nullif(sum(heap_blks_hit) + sum(heap_blks_read), 0) * 100 as cache_hit_ratio,
          sum(idx_blks_read) as idx_read,
          sum(idx_blks_hit) as idx_hit,
          sum(idx_blks_hit) / nullif(sum(idx_blks_hit) + sum(idx_blks_read), 0) * 100 as idx_cache_hit_ratio
        FROM pg_statio_user_tables;
      `);

      const stats = result.rows[0];

      return res.json({
        success: true,
        cacheStats: {
          tableCacheHitRatio: `${Number(stats.cache_hit_ratio || 0).toFixed(
            2
          )}%`,
          indexCacheHitRatio: `${Number(stats.idx_cache_hit_ratio || 0).toFixed(
            2
          )}%`,
          heapBlocksRead: Number(stats.heap_read || 0),
          heapBlocksHit: Number(stats.heap_hit || 0),
          indexBlocksRead: Number(stats.idx_read || 0),
          indexBlocksHit: Number(stats.idx_hit || 0),
        },
        health: {
          status:
            stats.cache_hit_ratio > 90
              ? 'excellent'
              : stats.cache_hit_ratio > 80
              ? 'good'
              : stats.cache_hit_ratio > 70
              ? 'fair'
              : 'poor',
          recommendation:
            stats.cache_hit_ratio < 90
              ? 'Increase shared_buffers in Postgres config'
              : 'Cache performance is optimal',
        },
      });
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    logger.error('Failed to get cache stats:', error);
    return next(error instanceof Error ? error : new Error('Unknown error'));
  }
};

/* ============================================================
 * POST /api/db/refresh-views
 * ============================================================ */
export const refreshMaterializedViews = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT refresh_analytics_views()');

      return res.json({
        success: true,
        message: 'Materialized views refreshed successfully',
        views: [
          'mv_popular_products',
          'mv_click_heatmap',
          'mv_user_engagement',
        ],
        timestamp: new Date().toISOString(),
      });
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    logger.error('Failed to refresh views:', error);
    return next(error instanceof Error ? error : new Error('Unknown error'));
  }
};
