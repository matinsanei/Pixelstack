/**
 * Query Performance Analyzer Controller
 * Enterprise-grade database performance monitoring
 */

import { pool } from '../config/drizzle.js';
import { logger } from '../utils/logger.js';

/**
 * Get slow queries from pg_stat_statements
 * GET /api/db/slow-queries?min_duration=100
 */
export const getSlowQueries = async (req, res, next) => {
  try {
    const minDuration = parseInt(req.query.min_duration) || 100; // ms

    const client = await pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM analyze_slow_queries($1)
      `, [minDuration]);

      res.json({
        success: true,
        minDuration: `${minDuration}ms`,
        count: result.rows.length,
        queries: result.rows.map(row => ({
          query: row.query.substring(0, 200) + (row.query.length > 200 ? '...' : ''),
          fullQuery: row.query,
          calls: parseInt(row.calls),
          totalTime: parseFloat(row.total_time).toFixed(2) + 'ms',
          meanTime: parseFloat(row.mean_time).toFixed(2) + 'ms',
          maxTime: parseFloat(row.max_time).toFixed(2) + 'ms',
        }))
      });
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Failed to get slow queries:', error);
    next(error);
  }
};

/**
 * Get index usage statistics
 * GET /api/db/index-usage
 */
export const getIndexUsage = async (req, res, next) => {
  try {
    const client = await pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM get_index_usage_stats()
        ORDER BY idx_scan DESC
        LIMIT 50
      `);

      // Find unused indexes
      const unusedIndexes = result.rows.filter(row => parseInt(row.idx_scan) === 0);

      res.json({
        success: true,
        totalIndexes: result.rows.length,
        unusedIndexes: unusedIndexes.length,
        mostUsed: result.rows.slice(0, 10).map(row => ({
          table: row.tablename,
          index: row.indexname,
          scans: parseInt(row.idx_scan),
          tupsRead: parseInt(row.idx_tup_read),
          tupsFetch: parseInt(row.idx_tup_fetch),
          efficiency: row.idx_tup_read > 0 
            ? ((row.idx_tup_fetch / row.idx_tup_read) * 100).toFixed(2) + '%'
            : 'N/A'
        })),
        unused: unusedIndexes.map(row => ({
          table: row.tablename,
          index: row.indexname,
        }))
      });
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Failed to get index usage:', error);
    next(error);
  }
};

/**
 * Get table statistics
 * GET /api/db/table-stats
 */
export const getTableStats = async (req, res, next) => {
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

      res.json({
        success: true,
        tables: result.rows.map(row => ({
          schema: row.schemaname,
          table: row.tablename,
          totalSize: row.total_size,
          tableSize: row.table_size,
          indexesSize: row.indexes_size,
          rowCount: parseInt(row.row_count || 0),
          deadRows: parseInt(row.dead_rows || 0),
          deadRowsPercent: row.row_count > 0 
            ? ((row.dead_rows / row.row_count) * 100).toFixed(2) + '%'
            : '0%',
          lastVacuum: row.last_vacuum,
          lastAutovacuum: row.last_autovacuum,
          lastAnalyze: row.last_analyze,
          lastAutoanalyze: row.last_autoanalyze,
          needsVacuum: row.dead_rows > row.row_count * 0.1,
        }))
      });
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Failed to get table stats:', error);
    next(error);
  }
};

/**
 * Explain query plan
 * POST /api/db/explain
 * Body: { query: "SELECT * FROM users WHERE email = 'test@example.com'" }
 */
export const explainQuery = async (req, res, next) => {
  try {
    const { query } = req.body;

    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Query is required'
      });
    }

    // Security: Only allow SELECT queries
    if (!query.trim().toUpperCase().startsWith('SELECT')) {
      return res.status(400).json({
        success: false,
        error: 'Only SELECT queries are allowed'
      });
    }

    const client = await pool.connect();
    try {
      // Get EXPLAIN ANALYZE
      const explainResult = await client.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${query}`);
      const plan = explainResult.rows[0]['QUERY PLAN'][0];

      res.json({
        success: true,
        query,
        executionTime: plan['Execution Time'] + 'ms',
        planningTime: plan['Planning Time'] + 'ms',
        totalTime: (plan['Execution Time'] + plan['Planning Time']).toFixed(2) + 'ms',
        plan: plan.Plan,
        insights: {
          usesIndex: JSON.stringify(plan).includes('Index Scan'),
          usesSeqScan: JSON.stringify(plan).includes('Seq Scan'),
          bufferHits: plan['Buffers']?.['Shared Hit Blocks'] || 0,
          bufferReads: plan['Buffers']?.['Shared Read Blocks'] || 0,
        }
      });
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Failed to explain query:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Get cache hit ratio
 * GET /api/db/cache-stats
 */
export const getCacheStats = async (req, res, next) => {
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

      res.json({
        success: true,
        cacheStats: {
          tableCacheHitRatio: parseFloat(stats.cache_hit_ratio || 0).toFixed(2) + '%',
          indexCacheHitRatio: parseFloat(stats.idx_cache_hit_ratio || 0).toFixed(2) + '%',
          heapBlocksRead: parseInt(stats.heap_read || 0),
          heapBlocksHit: parseInt(stats.heap_hit || 0),
          indexBlocksRead: parseInt(stats.idx_read || 0),
          indexBlocksHit: parseInt(stats.idx_hit || 0),
        },
        health: {
          status: stats.cache_hit_ratio > 90 ? 'excellent' : 
                  stats.cache_hit_ratio > 80 ? 'good' : 
                  stats.cache_hit_ratio > 70 ? 'fair' : 'poor',
          recommendation: stats.cache_hit_ratio < 90 
            ? 'Consider increasing shared_buffers in PostgreSQL configuration'
            : 'Cache performance is optimal'
        }
      });
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Failed to get cache stats:', error);
    next(error);
  }
};

/**
 * Refresh materialized views
 * POST /api/db/refresh-views
 */
export const refreshMaterializedViews = async (req, res, next) => {
  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT refresh_analytics_views()');

      res.json({
        success: true,
        message: 'Materialized views refreshed successfully',
        views: ['mv_popular_products', 'mv_click_heatmap', 'mv_user_engagement'],
        timestamp: new Date().toISOString()
      });
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Failed to refresh views:', error);
    next(error);
  }
};
