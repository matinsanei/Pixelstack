/**
 * Replica Health & Lag Monitoring Service
 * Purpose: Track replica lag and health to avoid stale reads
 */

import { Pool } from 'pg';
import { lookup } from 'node:dns/promises';
import { logger } from '../utils/logger.js';

interface ReplicaHealth {
  host: string;
  port: number;
  isHealthy: boolean;
  lagBytes: number;
  lagSeconds: number;
  lastCheck: number;
  consecutiveFailures: number;
}

interface ReplicaLagThresholds {
  maxLagBytes: number;      // Max acceptable lag in bytes
  maxLagSeconds: number;    // Max acceptable lag in seconds
  maxFailures: number;      // Max consecutive failures before marking unhealthy
}

class ReplicaHealthMonitor {
  private replicas: Map<string, ReplicaHealth> = new Map();
  private primaryPool: Pool;
  private thresholds: ReplicaLagThresholds;
  private checkInterval: NodeJS.Timeout | null = null;

  constructor(
    primaryPool: Pool,
    thresholds: Partial<ReplicaLagThresholds> = {}
  ) {
    this.primaryPool = primaryPool;
    this.thresholds = {
      maxLagBytes: thresholds.maxLagBytes || 1024 * 1024 * 10, // 10MB
      maxLagSeconds: thresholds.maxLagSeconds || 5,             // 5 seconds
      maxFailures: thresholds.maxFailures || 3,
    };
  }

  /**
   * Register a replica for monitoring
   */
  registerReplica(host: string, port: number): void {
    const key = `${host}:${port}`;
    
    if (!this.replicas.has(key)) {
      this.replicas.set(key, {
        host,
        port,
        isHealthy: true, // Assume healthy until proven otherwise
        lagBytes: 0,
        lagSeconds: 0,
        lastCheck: Date.now(),
        consecutiveFailures: 0,
      });
      
      logger.info(`[ReplicaHealth] Registered replica: ${key}`);
    }
  }

  /**
   * Check replica lag from primary
   */
  async checkReplicaLag(replicaKey: string): Promise<void> {
    const replica = this.replicas.get(replicaKey);
    if (!replica) return;

    try {
      const replicaAddress = await this.resolveReplicaAddress(replica.host);

      // Query replication status on primary
      const primaryResult = await this.primaryPool.query(`
        SELECT 
          client_addr,
          state,
          sent_lsn,
          write_lsn,
          flush_lsn,
          replay_lsn,
          COALESCE(write_lag, '0 seconds'::interval) AS write_lag,
          COALESCE(flush_lag, '0 seconds'::interval) AS flush_lag,
          (EXTRACT(EPOCH FROM COALESCE(replay_lag, '0 seconds'::interval)) * 1000) AS replay_lag_ms,
          sync_state
        FROM pg_stat_replication
        WHERE client_addr = $1::inet
      `, [replicaAddress]);

      if (primaryResult.rows.length === 0) {
        // Replica not connected to primary
        logger.warn(`[ReplicaHealth] Replica ${replicaKey} not found in pg_stat_replication`);
        this.markReplicaUnhealthy(replicaKey, 'Not connected to primary');
        return;
      }

      const replicationStat = primaryResult.rows[0];

      // Calculate lag in bytes
      const sentLSN = this.parseLSN(replicationStat.sent_lsn);
      const replayLSN = this.parseLSN(replicationStat.replay_lsn);
      const lagBytes = sentLSN - replayLSN;

      // Calculate lag in seconds
      const replayLagMs = Number(replicationStat.replay_lag_ms) || 0;
      const lagSeconds = replayLagMs / 1000;

      // Update replica health
      replica.lagBytes = lagBytes;
      replica.lagSeconds = lagSeconds;
      replica.lastCheck = Date.now();

      // Check if lag exceeds thresholds
      if (
        lagBytes > this.thresholds.maxLagBytes ||
        lagSeconds > this.thresholds.maxLagSeconds
      ) {
        replica.consecutiveFailures++;
        
        if (replica.consecutiveFailures >= this.thresholds.maxFailures) {
          this.markReplicaUnhealthy(
            replicaKey,
            `Lag too high: ${lagBytes} bytes, ${lagSeconds.toFixed(2)}s`
          );
        } else {
          logger.warn(
            `[ReplicaHealth] ${replicaKey} lag warning (${replica.consecutiveFailures}/${this.thresholds.maxFailures}): ` +
            `${lagBytes} bytes, ${lagSeconds.toFixed(2)}s`
          );
        }
      } else {
        // Lag is acceptable, mark as healthy
        if (replica.consecutiveFailures > 0 || !replica.isHealthy) {
          logger.info(`[ReplicaHealth] ${replicaKey} recovered, lag: ${lagBytes} bytes, ${lagSeconds.toFixed(2)}s`);
        }
        
        replica.isHealthy = true;
        replica.consecutiveFailures = 0;
      }
    } catch (error) {
      logger.error(`[ReplicaHealth] Failed to check lag for ${replicaKey}:`, error);
      this.markReplicaUnhealthy(replicaKey, 'Health check failed');
    }
  }

  /**
   * Resolve a replica hostname to an IP address for inet comparisons.
   */
  private async resolveReplicaAddress(host: string): Promise<string> {
    try {
      const result = await lookup(host);
      return result.address;
    } catch {
      return host;
    }
  }

  /**
   * Mark replica as unhealthy
   */
  private markReplicaUnhealthy(replicaKey: string, reason: string): void {
    const replica = this.replicas.get(replicaKey);
    if (!replica) return;

    if (replica.isHealthy) {
      logger.error(`[ReplicaHealth] Marking ${replicaKey} as UNHEALTHY: ${reason}`);
    }

    replica.isHealthy = false;
  }

  /**
   * Get all healthy replicas
   */
  getHealthyReplicas(): ReplicaHealth[] {
    return Array.from(this.replicas.values()).filter(r => r.isHealthy);
  }

  /**
   * Get replica by key
   */
  getReplica(host: string, port: number): ReplicaHealth | undefined {
    return this.replicas.get(`${host}:${port}`);
  }

  /**
   * Get all replica stats
   */
  getAllStats(): ReplicaHealth[] {
    return Array.from(this.replicas.values());
  }

  /**
   * Check if query should use replica based on freshness requirement
   */
  shouldUseReplica(maxLagSeconds: number = 5): boolean {
    const healthyReplicas = this.getHealthyReplicas();
    
    if (healthyReplicas.length === 0) {
      return false; // No healthy replicas, use primary
    }

    // Check if any replica has acceptable lag
    return healthyReplicas.some(r => r.lagSeconds <= maxLagSeconds);
  }

  /**
   * Start periodic health checks
   */
  startMonitoring(intervalMs: number = 10000): void {
    if (this.checkInterval) {
      logger.warn('[ReplicaHealth] Monitoring already started');
      return;
    }

    logger.info(`[ReplicaHealth] Starting monitoring (interval: ${intervalMs}ms)`);

    this.checkInterval = setInterval(async () => {
      for (const [key] of this.replicas) {
        // We don't have direct access to replica pools here,
        // so we'll rely on external calls to checkReplicaLag
        // This interval just logs current status
        const replica = this.replicas.get(key);
        if (replica && !replica.isHealthy) {
          logger.warn(
            `[ReplicaHealth] ${key} still UNHEALTHY, ` +
            `lag: ${replica.lagBytes} bytes, ${replica.lagSeconds.toFixed(2)}s`
          );
        }
      }
    }, intervalMs);
  }

  /**
   * Stop monitoring
   */
  stopMonitoring(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
      logger.info('[ReplicaHealth] Monitoring stopped');
    }
  }

  /**
   * Parse PostgreSQL LSN to numeric value
   */
  private parseLSN(lsn: string): number {
    if (!lsn) return 0;
    
    const parts = lsn.split('/');
    if (parts.length !== 2) return 0;
    
    const [highPart, lowPart] = parts;
    if (!highPart || !lowPart) return 0;

    const high = parseInt(highPart, 16);
    const low = parseInt(lowPart, 16);
    
    return high * 0x100000000 + low;
  }

}

// ═══════════════════════════════════════════════════════════════════════════
// Export singleton instance
// ═══════════════════════════════════════════════════════════════════════════

let replicaHealthMonitor: ReplicaHealthMonitor | null = null;

export function initializeReplicaHealthMonitor(primaryPool: Pool): ReplicaHealthMonitor {
  if (!replicaHealthMonitor) {
    replicaHealthMonitor = new ReplicaHealthMonitor(primaryPool, {
      maxLagBytes: parseInt(process.env.REPLICA_MAX_LAG_BYTES || '10485760'), // 10MB
      maxLagSeconds: parseInt(process.env.REPLICA_MAX_LAG_SECONDS || '5'),    // 5s
      maxFailures: parseInt(process.env.REPLICA_MAX_FAILURES || '3'),
    });
    
    logger.info('[ReplicaHealth] Monitor initialized');
  }
  
  return replicaHealthMonitor;
}

export function getReplicaHealthMonitor(): ReplicaHealthMonitor {
  if (!replicaHealthMonitor) {
    throw new Error('ReplicaHealthMonitor not initialized. Call initializeReplicaHealthMonitor first.');
  }
  
  return replicaHealthMonitor;
}

export { ReplicaHealthMonitor };
export type { ReplicaHealth, ReplicaLagThresholds };
