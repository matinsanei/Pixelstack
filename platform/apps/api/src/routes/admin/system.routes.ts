import express from 'express';
import { exec as execCb } from 'child_process';
import fs from 'fs';
import path from 'path';
import { logger } from '../../utils/logger.js';

const router = express.Router();

const PIXELSTACK_ROOT = process.env.PIXELSTACK_ROOT || '/opt/pixelstack';
const BACKUP_DIR = path.join(PIXELSTACK_ROOT, 'backups');
const MAX_BACKUPS = 10;

function sanitizeShellParam(param: string): string {
  if (!/^[a-zA-Z0-9_\-.\/: ]+$/.test(param)) {
    throw new Error(`Invalid parameter: "${param}" contains unsafe characters`);
  }
  return param;
}

function run(cmd: string, opts: { timeout?: number } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    execCb(cmd, { timeout: opts.timeout || 30000, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr || err.message));
      else resolve(stdout.trim());
    });
  });
}

function dockerExec(container: string, cmd: string): Promise<string> {
  return run(`docker exec ${container} ${cmd}`, { timeout: 60000 });
}

// =========================================================================
// SYSTEM STATUS
// =========================================================================

const SERVICES = [
  { name: 'postgres-primary', label: 'PostgreSQL', check: () => dockerExec('postgres-primary', 'pg_isready -U pixelstack -d pixelstack_db') },
  { name: 'redis-master', label: 'Redis', check: () => dockerExec('redis-master', 'redis-cli ping') },
  { name: 'minio-1', label: 'MinIO', check: () => run('curl -sf http://minio-lb:9000/minio/health/live') },
  { name: 'custom-api', label: 'Custom API', check: () => run('curl -sf http://custom-api:3000/health') },
  { name: 'strapi-enterprise', label: 'Strapi CMS', check: () => run('curl -sf http://strapi-enterprise:1337/_health') },
  { name: 'web-frontend', label: 'Web Frontend', check: () => run('curl -sf http://web-frontend:3001/health') },
  { name: 'artemis-api', label: 'Artemis API', check: () => run('curl -sf http://artemis-api:3100/api/health') },
  { name: 'traefik', label: 'Traefik', check: () => run('curl -sf http://traefik:8080/ping') },
];

router.get('/status', async (_req, res) => {
  const results = await Promise.allSettled(
    SERVICES.map(async (svc) => {
      const start = Date.now();
      try {
        await svc.check();
        return { name: svc.name, label: svc.label, status: 'online', latencyMs: Date.now() - start };
      } catch {
        return { name: svc.name, label: svc.label, status: 'offline', latencyMs: Date.now() - start };
      }
    })
  );
  return res.json(results.map((r) => r.status === 'fulfilled' ? r.value : { name: 'unknown', label: 'Unknown', status: 'error', latencyMs: 0 }));
});

router.get('/resources', async (_req, res) => {
  try {
    const cpuInfo = await run("top -bn1 | grep 'Cpu(s)' | awk '{print $2}'");
    const memRaw = await run("free -m | awk '/Mem:/ {printf \"%d %d %d\", $2, $3, $7}'");
    const memParts = memRaw.split(' ').map(Number);
    const memTotal = memParts[0] || 0;
    const memUsed = memParts[1] || 0;
    const memAvail = memParts[2] || 0;
    const diskRaw = await run("df -h / | awk 'NR==2 {print $2, $3, $4, $5}'");
    const [diskTotal, diskUsed, diskAvail, diskPercent] = diskRaw.split(' ');

    const containerStats = await run("docker stats --no-stream --format '{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}' 2>/dev/null | head -20");
    const containers = containerStats.split('\n').filter(Boolean).map((line) => {
      const [name, cpu, mem] = line.split('|');
      return { name, cpu, mem };
    });

    return res.json({
      cpu: { percent: parseFloat(cpuInfo) || 0 },
      memory: { totalMB: memTotal, usedMB: memUsed, availableMB: memAvail, percent: Math.round((memUsed / memTotal) * 100) },
      disk: { total: diskTotal, used: diskUsed, available: diskAvail, percent: parseInt(diskPercent || '0') || 0 },
      containers,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/restart/:service', async (req, res) => {
  const service = sanitizeShellParam(req.params.service);
  try {
    await run(`docker compose -f ${PIXELSTACK_ROOT}/docker-compose.yml restart ${service}`, { timeout: 60000 });
    logger.info(`[Admin] Service restarted: ${service}`);
    return res.json({ success: true, message: `${service} restarted` });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// BACKUPS
// =========================================================================

router.get('/backups', async (_req, res) => {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      return res.json([]);
    }
    const entries = fs.readdirSync(BACKUP_DIR, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .sort((a, b) => b.name.localeCompare(a.name));

    const backups = entries.map((entry) => {
      const dir = path.join(BACKUP_DIR, entry.name);
      const files = fs.readdirSync(dir);
      const stat = fs.statSync(dir);
      let totalSize = 0;
      files.forEach((f) => { totalSize += fs.statSync(path.join(dir, f)).size; });

      return {
        id: entry.name,
        name: entry.name,
        createdAt: stat.mtime.toISOString(),
        sizeBytes: totalSize,
        sizeHuman: formatBytes(totalSize),
        components: {
          pixelstack_db: files.includes('pixelstack_db.backup'),
          strapi_core_db: files.includes('strapi_core_db.backup'),
          saleor_db: files.includes('saleor_db.backup'),
          'minio-saleor-media': files.some((f) => f === 'minio-saleor-media' || f.startsWith('minio-saleor-media')),
          'minio-strapi-uploads': files.some((f) => f === 'minio-strapi-uploads' || f.startsWith('minio-strapi-uploads')),
        },
      };
    });

    return res.json(backups);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/backups', async (_req, res) => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const targetDir = path.join(BACKUP_DIR, timestamp);
    fs.mkdirSync(targetDir, { recursive: true });

    const PG_USER = process.env.POSTGRES_USER || 'pixelstack';
    const PG_PASS = process.env.POSTGRES_PASSWORD;
    const SALEOR_PASS = process.env.SALEOR_DB_PASSWORD;

    if (!PG_PASS || !SALEOR_PASS) {
      return res.status(500).json({ error: 'POSTGRES_PASSWORD or SALEOR_DB_PASSWORD not configured' });
    }

    const pgContainer = 'postgres-primary';
    const saleorContainer = 'saleor-db';
    const minioContainer = 'minio-1';

    const results: Record<string, string> = {};

const MINIO_ACCESS_KEY = process.env.MINIO_ROOT_USER || 'minioadmin';
const MINIO_SECRET_KEY = process.env.MINIO_ROOT_PASSWORD;
if (!MINIO_SECRET_KEY) {
  return res.status(500).json({ error: 'MINIO_ROOT_PASSWORD not configured' });
}
const MINIO_ALIAS_CMD = `mc alias set mycluster http://minio-lb:9000 ${MINIO_ACCESS_KEY} ${MINIO_SECRET_KEY}`;

    const backups = [
      {
        name: 'pixelstack_db',
        fn: async () => {
          await dockerExec(pgContainer, `bash -c "PGPASSWORD=${PG_PASS} pg_dump -U ${PG_USER} -d pixelstack_db --format=custom -f /tmp/backup.sql"`);
          await run(`docker cp ${pgContainer}:/tmp/backup.sql ${targetDir}/pixelstack_db.backup`);
          await dockerExec(pgContainer, 'rm -f /tmp/backup.sql');
        },
      },
      {
        name: 'strapi_core_db',
        fn: async () => {
          await dockerExec(pgContainer, `bash -c "PGPASSWORD=${PG_PASS} pg_dump -U ${PG_USER} -d strapi_core_db --format=custom -f /tmp/backup.sql"`);
          await run(`docker cp ${pgContainer}:/tmp/backup.sql ${targetDir}/strapi_core_db.backup`);
          await dockerExec(pgContainer, 'rm -f /tmp/backup.sql');
        },
      },
      {
        name: 'saleor_db',
        fn: async () => {
          await dockerExec(saleorContainer, `bash -c "PGPASSWORD=${SALEOR_PASS} pg_dump -U saleor -d saleor --format=custom -f /tmp/backup.sql"`);
          await run(`docker cp ${saleorContainer}:/tmp/backup.sql ${targetDir}/saleor_db.backup`);
          await dockerExec(saleorContainer, 'rm -f /tmp/backup.sql');
        },
      },
      {
        name: 'minio-saleor-media',
        fn: async () => {
          await dockerExec(minioContainer, MINIO_ALIAS_CMD);
          await dockerExec(minioContainer, 'mc mirror --overwrite mycluster/saleor-media/ /tmp/backup-saleor/');
          await run(`docker cp ${minioContainer}:/tmp/backup-saleor ${targetDir}/minio-saleor-media`);
          await dockerExec(minioContainer, 'rm -rf /tmp/backup-saleor');
        },
      },
      {
        name: 'minio-strapi-uploads',
        fn: async () => {
          await dockerExec(minioContainer, MINIO_ALIAS_CMD);
          await dockerExec(minioContainer, 'mc mirror --overwrite mycluster/strapi-uploads/ /tmp/backup-strapi/');
          await run(`docker cp ${minioContainer}:/tmp/backup-strapi ${targetDir}/minio-strapi-uploads`);
          await dockerExec(minioContainer, 'rm -rf /tmp/backup-strapi');
        },
      },
    ];

    await Promise.allSettled(backups.map(async (b) => {
      try {
        await b.fn();
        results[b.name] = 'success';
      } catch (e: any) {
        results[b.name] = `failed: ${e.message}`;
        logger.error(`[Backup] ${b.name} failed:`, e.message);
      }
    }));

    // Cleanup old backups
    cleanupOldBackups();

    logger.info(`[Admin] Backup created: ${timestamp}`);
    return res.json({ id: timestamp, results, targetDir });
  } catch (error: any) {
    logger.error('[Admin] Backup failed:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

router.post('/backups/:id/restore', async (req, res) => {
  const { id } = req.params;
  const backupDir = path.join(BACKUP_DIR, id);

  if (!fs.existsSync(backupDir)) {
    return res.status(404).json({ error: 'Backup not found' });
  }

  try {
    const PG_USER = process.env.POSTGRES_USER || 'pixelstack';
    const pgContainer = 'postgres-primary';
    const saleorContainer = 'saleor-db';
    const minioContainer = 'minio-1';

    // Restore pixelstack_db
    if (fs.existsSync(path.join(backupDir, 'pixelstack_db.backup'))) {
      await dockerExec(pgContainer, `psql -U ${PG_USER} -d postgres -c "DROP DATABASE IF EXISTS pixelstack_db;" -c "CREATE DATABASE pixelstack_db OWNER ${PG_USER};"`);
      await run(`docker cp ${backupDir}/pixelstack_db.backup ${pgContainer}:/tmp/restore.sql`);
      await dockerExec(pgContainer, `pg_restore -U ${PG_USER} -d pixelstack_db --clean --if-exists --no-owner /tmp/restore.sql || true`);
      await dockerExec(pgContainer, 'rm -f /tmp/restore.sql');
    }

    // Restore strapi_core_db
    if (fs.existsSync(path.join(backupDir, 'strapi_core_db.backup'))) {
      await dockerExec(pgContainer, `psql -U ${PG_USER} -d postgres -c "DROP DATABASE IF EXISTS strapi_core_db;" -c "CREATE DATABASE strapi_core_db OWNER ${PG_USER};"`);
      await run(`docker cp ${backupDir}/strapi_core_db.backup ${pgContainer}:/tmp/restore.sql`);
      await dockerExec(pgContainer, `pg_restore -U ${PG_USER} -d strapi_core_db --clean --if-exists --no-owner /tmp/restore.sql || true`);
      await dockerExec(pgContainer, 'rm -f /tmp/restore.sql');
    }

    // Restore saleor_db
    if (fs.existsSync(path.join(backupDir, 'saleor_db.backup'))) {
      await dockerExec(saleorContainer, `psql -U saleor -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='saleor' AND pid <> pg_backend_pid();" || true`);
      await dockerExec(saleorContainer, `psql -U saleor -d postgres -c "DROP DATABASE IF EXISTS saleor;" -c "CREATE DATABASE saleor OWNER saleor;"`);
      await run(`docker cp ${backupDir}/saleor_db.backup ${saleorContainer}:/tmp/restore.sql`);
      await dockerExec(saleorContainer, `pg_restore -U saleor -d saleor --clean --if-exists --no-owner /tmp/restore.sql || true`);
      await dockerExec(saleorContainer, 'rm -f /tmp/restore.sql');
    }

    const MINIO_ACCESS_KEY = process.env.MINIO_ROOT_USER || 'minioadmin';
    const MINIO_SECRET_KEY = process.env.MINIO_ROOT_PASSWORD;
    if (!MINIO_SECRET_KEY) {
      return res.status(500).json({ error: 'MINIO_ROOT_PASSWORD not configured' });
    }

    // Restore MinIO
    await dockerExec(minioContainer, `mc alias set mycluster http://minio-lb:9000 ${MINIO_ACCESS_KEY} ${MINIO_SECRET_KEY}`);

    if (fs.existsSync(path.join(backupDir, 'minio-saleor-media'))) {
      await run(`docker cp ${backupDir}/minio-saleor-media ${minioContainer}:/tmp/restore-saleor`);
      await dockerExec(minioContainer, 'mc mb mycluster/saleor-media || true');
      await dockerExec(minioContainer, 'mc mirror --overwrite /tmp/restore-saleor/ mycluster/saleor-media/');
      await dockerExec(minioContainer, 'rm -rf /tmp/restore-saleor');
    }

    if (fs.existsSync(path.join(backupDir, 'minio-strapi-uploads'))) {
      await run(`docker cp ${backupDir}/minio-strapi-uploads ${minioContainer}:/tmp/restore-strapi`);
      await dockerExec(minioContainer, 'mc mb mycluster/strapi-uploads || true');
      await dockerExec(minioContainer, 'mc mirror --overwrite /tmp/restore-strapi/ mycluster/strapi-uploads/');
      await dockerExec(minioContainer, 'rm -rf /tmp/restore-strapi');
    }

    logger.info(`[Admin] Backup restored: ${id}`);
    return res.json({ success: true, message: `Restored from ${id}` });
  } catch (error: any) {
    logger.error(`[Admin] Restore failed for ${id}:`, error.message);
    return res.status(500).json({ error: error.message });
  }
});

router.delete('/backups/:id', async (req, res) => {
  const { id } = req.params;
  const backupDir = path.join(BACKUP_DIR, id);
  if (!fs.existsSync(backupDir)) {
    return res.status(404).json({ error: 'Backup not found' });
  }
  fs.rmSync(backupDir, { recursive: true, force: true });
  logger.info(`[Admin] Backup deleted: ${id}`);
  return res.json({ success: true });
});

function cleanupOldBackups() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) return;
    const dirs = fs.readdirSync(BACKUP_DIR, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .sort((a, b) => b.name.localeCompare(a.name));

    if (dirs.length > MAX_BACKUPS) {
      dirs.slice(MAX_BACKUPS).forEach((d) => {
        fs.rmSync(path.join(BACKUP_DIR, d.name), { recursive: true, force: true });
        logger.info(`[Backup] Auto-deleted old backup: ${d.name}`);
      });
    }
  } catch {}
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// =========================================================================
// DATABASE
// =========================================================================

router.get('/db/status', async (_req, res) => {
  try {
    const result = await dockerExec('postgres-primary',
      "psql -U pixelstack -d pixelstack_db -t -c \"SELECT count(*) as total, count(*) FILTER (WHERE state='active') as active, count(*) FILTER (WHERE state='idle') as idle FROM pg_stat_activity WHERE datname='pixelstack_db';\""
    );
    const [total, active, idle] = result.replace(/\|/g, '').trim().split(/\s+/).map(Number);

    const dbSize = await dockerExec('postgres-primary',
      "psql -U pixelstack -d pixelstack_db -t -c \"SELECT pg_size_pretty(pg_database_size('pixelstack_db'));\""
    );

    return res.json({
      host: 'postgres-primary',
      port: 5432,
      database: 'pixelstack_db',
      connections: { total, active, idle },
      size: dbSize.replace('|', '').trim(),
      version: await dockerExec('postgres-primary', 'postgres --version'),
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.get('/db/tables', async (req, res) => {
  try {
    const db = sanitizeShellParam((req.query.db as string) || 'pixelstack_db');
    const result = await dockerExec('postgres-primary',
      `psql -U pixelstack -d ${db} -t -c "SELECT tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size FROM pg_tables WHERE schemaname='public' ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;"`
    );
    const tables = result.split('\n').filter(Boolean).map((line) => {
      const [name, size] = line.split('|').map((s) => s.trim());
      return { name, size };
    });
    return res.json({ database: db, tables });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.get('/db/connections', async (_req, res) => {
  try {
    const result = await dockerExec('postgres-primary',
      "psql -U pixelstack -d pixelstack_db -c \"SELECT pid, usename, application_name, client_addr, state, query_start, now() - query_start as duration, left(query, 80) as query FROM pg_stat_activity WHERE datname='pixelstack_db' ORDER BY query_start DESC NULLS LAST;\""
    );
    return res.json({ connections: result });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// REDIS
// =========================================================================

router.get('/redis/status', async (_req, res) => {
  try {
    const info = await dockerExec('redis-master', 'redis-cli info server memory keyspace stats | grep -E "^(redis_version|used_memory_human|connected_clients|total_commands_processed|keyspace_hits|keyspace_misses|db0)"');
    const lines = info.split('\n').filter(Boolean);
    const parsed: Record<string, string> = {};
    lines.forEach((line) => {
      const [key, val] = line.split(':');
      if (key && val) parsed[key.trim()] = val.trim();
    });

    const hitRate = parsed.keyspace_hits && parsed.keyspace_misses
      ? Math.round((parseInt(parsed.keyspace_hits) / (parseInt(parsed.keyspace_hits) + parseInt(parsed.keyspace_misses))) * 100)
      : 0;

    return res.json({
      version: parsed.redis_version,
      memory: parsed.used_memory_human,
      clients: parsed.connected_clients,
      commands: parsed.total_commands_processed,
      hitRate,
      keys: parsed.db0 || '0 keys',
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/redis/flush', async (req, res) => {
  const { pattern, confirm } = req.body;

  // Require explicit confirmation for any flush operation
  if (!confirm) {
    return res.status(400).json({
      error: 'You must send { confirm: true } to flush Redis.',
      hint: pattern ? `This will delete all keys matching "${pattern}"` : 'This will FLUSHALL — all cache and sessions will be lost',
    });
  }

  try {
    if (pattern && pattern !== '*') {
      const keys = await dockerExec('redis-master', `redis-cli keys "${pattern}"`);
      if (keys) {
        const count = keys.split('\n').filter(Boolean).length;
        await dockerExec('redis-master', `redis-cli DEL ${keys.split('\n').filter(Boolean).join(' ')}`);
        const adminId = (req as any).user?.userId || 'unknown';
        logger.warn(`[Admin] Redis pattern flush: ${pattern} (${count} keys) by admin ${adminId}`);
        return res.json({ success: true, deleted: count, pattern });
      } else {
        return res.json({ success: true, deleted: 0, pattern });
      }
    } else {
      const adminId = (req as any).user?.userId || 'unknown';
      logger.warn(`[Admin] Redis FLUSHALL by admin ${adminId} — all cache and sessions wiped`);
      await dockerExec('redis-master', 'redis-cli FLUSHALL');
      return res.json({ success: true, message: 'All cache flushed', pattern: '*' });
    }
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// WORKERS
// =========================================================================

router.get('/workers', async (_req, res) => {
  try {
    const result = await run("docker exec pixelstack_custom_api ps aux | grep 'node.*server' | grep -v grep | awk '{print $2, $3, $4, $6, $10, $11}'");
    const workers = result.split('\n').filter(Boolean).map((line) => {
      const [pid, cpu, mem, vsz, time, cmd] = line.split(' ');
      return { pid, cpu: `${cpu}%`, mem: `${mem}%`, memKB: vsz, uptime: time, command: cmd };
    });
    return res.json({ count: workers.length, workers });
  } catch (error: any) {
    return res.json({ count: 0, workers: [], error: error.message });
  }
});

router.post('/workers/scale', async (req, res) => {
  const { count } = req.body;
  if (!count || count < 1 || count > 16) {
    return res.status(400).json({ error: 'Worker count must be 1-16' });
  }
  try {
    await run(`docker compose -f ${PIXELSTACK_ROOT}/docker-compose.yml up -d --scale custom-api=${count}`, { timeout: 120000 });
    logger.info(`[Admin] Workers scaled to ${count}`);
    return res.json({ success: true, count });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// LOGS
// =========================================================================

router.get('/logs/:service', async (req, res) => {
  const service = sanitizeShellParam(req.params.service);
  const lines = parseInt(req.query.lines as string) || 100;
  try {
    const result = await run(`docker logs --tail ${lines} --timestamps ${service} 2>&1`);
    return res.json({ service, logs: result.split('\n') });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// CHAOS / FAILOVER
// =========================================================================

const BLOCKED_SERVICES = [
  'postgres-primary', 'postgres-replica-1', 'postgres-replica-2',
  'redis-master', 'redis-sentinel-1', 'redis-sentinel-2', 'redis-sentinel-3',
  'custom-api', 'traefik', 'minio-1', 'minio-2',
];

router.post('/chaos/kill/:service', async (req, res) => {
  const service = sanitizeShellParam(req.params.service);
  const { confirm } = req.body;

  // Block critical infrastructure services — never kill these
  if (BLOCKED_SERVICES.includes(service)) {
    logger.warn(`[Chaos] BLOCKED attempt to kill critical service: ${service} by admin ${(req as any).user?.userId}`);
    return res.status(403).json({
      error: `Killing "${service}" is not allowed — it is a critical infrastructure service.`,
      blockedServices: BLOCKED_SERVICES,
    });
  }

  // Require confirmation for any kill
  if (!confirm) {
    return res.status(400).json({
      error: 'You must send { confirm: true } to kill a service.',
      service,
      hint: 'This will stop the container. Auto-restart in 30s.',
    });
  }

  try {
    await run(`docker kill ${service}`);
    const adminId = (req as any).user?.userId || 'unknown';
    logger.warn(`[Chaos] Service killed: ${service} by admin ${adminId}`);
    // Auto-restart after 30s
    setTimeout(() => {
      run(`docker start ${service}`).then(() => {
        logger.info(`[Chaos] Service auto-restarted: ${service}`);
      }).catch(() => {});
    }, 30000);
    return res.json({ success: true, message: `${service} killed. Auto-restart in 30s.`, autoRestartAt: new Date(Date.now() + 30000).toISOString() });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/redis/failover', async (_req, res) => {
  try {
    await dockerExec('redis-master', 'redis-cli sentinel failover mymaster');
    logger.warn('[Chaos] Redis Sentinel failover triggered');
    return res.json({ success: true, message: 'Redis Sentinel failover triggered' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// AUDIT LOG
// =========================================================================

const auditLog: Array<{ timestamp: string; action: string; user: string; details: string }> = [];

export function logAdminAction(action: string, user: string, details: string) {
  auditLog.unshift({ timestamp: new Date().toISOString(), action, user, details });
  if (auditLog.length > 200) auditLog.length = 200;
}

router.get('/audit-log', (_req, res) => {
  return res.json(auditLog.slice(0, 100));
});

// =========================================================================
// INTEGRATIONS
// =========================================================================

router.get('/integrations', async (_req, res) => {
  const checks = [
    {
      name: 'Saleor GraphQL',
      check: async () => {
        const r = await run('curl -sf http://saleor-api:8000/graphql/ -H "Content-Type: application/json" -d \'{"query":"{ __typename }"}\'');
        return r.includes('query');
      },
    },
    {
      name: 'Strapi CMS',
      check: async () => {
        await run('curl -sf http://strapi-enterprise:1337/_health');
        return true;
      },
    },
    {
      name: 'MinIO S3',
      check: async () => {
        await run('curl -sf http://minio-lb:9000/minio/health/live');
        return true;
      },
    },
    {
      name: 'PostgreSQL',
      check: async () => {
        await dockerExec('postgres-primary', 'pg_isready -U pixelstack');
        return true;
      },
    },
    {
      name: 'Redis',
      check: async () => {
        const r = await dockerExec('redis-master', 'redis-cli ping');
        return r === 'PONG';
      },
    },
  ];

  const results = await Promise.allSettled(checks.map(async (c) => {
    try {
      await c.check();
      return { name: c.name, status: 'connected' };
    } catch {
      return { name: c.name, status: 'disconnected' };
    }
  }));

  return res.json(results.map((r) => r.status === 'fulfilled' ? r.value : { name: 'unknown', status: 'error' }));
});

export default router;
