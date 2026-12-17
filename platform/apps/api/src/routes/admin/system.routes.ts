import express from 'express';
import { exec as execCb, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { logger } from '../../utils/logger.js';
import { checkDatabaseHealth } from '../../config/drizzle.js';
import { redisClient } from '../../config/redis-sentinel.js';
import {
  DB_SECRET_KEYS,
  getSecretStatus,
  setSecret,
} from '../../services/secret-store.service.js';
import { getShop, listShops } from '../../config/shops.js';
import {
  AUTH_METHODS,
  TENANT_SECRET_BASES,
  normalizeAuthMethods,
  parseShopSecretKey,
  shopProfile,
  shopSetting,
} from '../../config/shop-settings.js';

const router = express.Router();

const PIXELSTACK_ROOT = process.env.PIXELSTACK_ROOT || '/opt/pixelstack';
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(PIXELSTACK_ROOT, 'backups');
const MAX_BACKUPS = parseInt(process.env.BACKUP_MAX || '10', 10);

// Direct TCP connection targets (same docker network — no docker socket required)
const PG_HOST = process.env.PG_HOST || 'postgres-primary';
const PG_PORT = parseInt(process.env.PG_PORT || '5432', 10);
const SALEOR_DB_HOST = process.env.SALEOR_DB_HOST || 'saleor-db';
const SALEOR_DB_PORT = parseInt(process.env.SALEOR_DB_PORT || '5432', 10);
const MINIO_ENDPOINT = process.env.MINIO_ENDPOINT || 'http://minio-lb:9000';

class InvalidParamError extends Error {}

function sanitizeIdentifier(param: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(param)) {
    throw new InvalidParamError(`Invalid parameter: "${param}" contains unsafe characters`);
  }
  return param;
}

function run(cmd: string, opts: { timeout?: number; env?: Record<string, string> } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    execCb(
      cmd,
      {
        timeout: opts.timeout || 30000,
        maxBuffer: 10 * 1024 * 1024,
        env: opts.env ? { ...process.env, ...opts.env } : process.env,
      },
      (err, stdout, stderr) => {
        if (err) reject(new Error(stderr || err.message));
        else resolve(stdout.trim());
      }
    );
  });
}

function dockerExec(container: string, cmd: string): Promise<string> {
  return run(`docker exec ${container} ${cmd}`, { timeout: 60000 });
}

/**
 * Spawn a binary directly with an argument array (no shell), so arguments containing
 * quotes/spaces/special chars are passed through verbatim.
 *
 * Replaces the old `run(\`bash -c "${args}"\`)` pattern, where nesting the SQL inside
 * double quotes caused /bin/sh to close the quotes early — truncating the SQL to
 * `-c DROP` (psql: "ERROR: syntax error at end of input LINE 1: DROP") and leaving an
 * empty token behind ("/bin/sh: : Permission denied"). Used for backup/restore.
 */
const ISO_TS_RE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})(?:\s|$)/;

function normalizeTimestampKey(line: string): string | null {
  const m = ISO_TS_RE.exec(line);
  if (!m) return null;
  const ms = Date.parse(`${m[1]}${m[3]}`);
  if (Number.isNaN(ms)) return null;
  const fracNs = (m[2] || '').padEnd(9, '0').slice(0, 9);
  return `${new Date(ms).toISOString().slice(0, 19)}.${fracNs}Z`;
}

/** Buffered-output ceiling for spawned commands (same bound as run()). */
const DEFAULT_MAX_OUTPUT_BYTES = 10 * 1024 * 1024;

function spawnCmd(
  bin: string,
  args: string[],
  opts: {
    timeout?: number;
    env?: Record<string, string>;
    tolerateErrors?: boolean;
    mergeStderr?: boolean;
    maxOutputBytes?: number;
    truncateOnLimit?: boolean;
  } = {}
): Promise<string> {
  return new Promise((resolve, reject) => {
    const timeout = opts.timeout || 60000;
    const child = spawn(bin, args, {
      env: { ...process.env, ...opts.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    let settled = false;
    let totalBytes = 0;
    let stdout = '';
    let stderr = '';
    let stdoutBuf = '';
    let stderrBuf = '';
    let seqCounter = 0;
    let lastStdoutTs: string | null = null;
    let lastStderrTs: string | null = null;
    const mergedRecords: Array<{ ts: string | null; seq: number; line: string }> = [];

    const pushLine = (line: string, isStderr: boolean) => {
      const parsed = normalizeTimestampKey(line);
      const ts = parsed !== null ? parsed : (isStderr ? lastStderrTs : lastStdoutTs);
      if (parsed !== null) {
        if (isStderr) lastStderrTs = parsed;
        else lastStdoutTs = parsed;
      }
      mergedRecords.push({ ts, seq: seqCounter++, line });
    };

    const consumeLines = (chunk: string, isStderr: boolean) => {
      if (isStderr) {
        stderrBuf += chunk;
        const parts = stderrBuf.split('\n');
        stderrBuf = parts.pop() ?? '';
        for (const line of parts) pushLine(line, true);
      } else {
        stdoutBuf += chunk;
        const parts = stdoutBuf.split('\n');
        stdoutBuf = parts.pop() ?? '';
        for (const line of parts) pushLine(line, false);
      }
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    };

    // Always cap the buffered output: a caller that reads all retained container
    // logs (lines=-1) can otherwise fill the worker heap. run() uses the same
    // 10 MiB bound.
    const maxOutputBytes = opts.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES;
    let outputTruncated = false;
    const checkOutputLimit = (chunk: string): boolean => {
      if (outputTruncated) return false;
      totalBytes += Buffer.byteLength(chunk, 'utf8');
      if (totalBytes > maxOutputBytes) {
        if (opts.truncateOnLimit) {
          outputTruncated = true;
          return false;
        }
        child.kill('SIGKILL');
        fail(new Error(`${bin} output exceeded ${maxOutputBytes} bytes`));
        return false;
      }
      return true;
    };

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      fail(new Error(`${bin} timed out after ${timeout}ms with args: ${args.join(' ')}`));
    }, timeout);

    child.stdout.on('data', (chunk: string) => {
      if (!checkOutputLimit(chunk)) return;
      if (opts.mergeStderr) {
        consumeLines(chunk, false);
      } else {
        stdout += chunk;
      }
    });
    child.stderr.on('data', (chunk: string) => {
      if (!checkOutputLimit(chunk)) return;
      if (opts.mergeStderr) {
        consumeLines(chunk, true);
      } else {
        stderr += chunk;
      }
    });
    child.on('error', (err) => {
      fail(err);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0 || opts.tolerateErrors) {
        // With mergeStderr the stderr text is response data, not a diagnostic:
        // logging it again would copy retrieved container errors back into the
        // same container log.
        if (!opts.mergeStderr && stderr.trim()) logger.warn(`[${bin}] ${stderr.trim()}`);
        if (opts.mergeStderr) {
          if (stdoutBuf.length > 0) pushLine(stdoutBuf, false);
          if (stderrBuf.length > 0) pushLine(stderrBuf, true);
          mergedRecords.sort((a, b) => {
            if (a.ts !== null && b.ts !== null) {
              if (a.ts < b.ts) return -1;
              if (a.ts > b.ts) return 1;
            } else if (a.ts !== null) {
              return -1;
            } else if (b.ts !== null) {
              return 1;
            }
            return a.seq - b.seq;
          });
          resolve(mergedRecords.map((r) => r.line).join('\n').trim());
        } else {
          resolve(stdout.trim());
        }
      } else {
        reject(new Error(stderr.trim() || `${bin} exited with code ${code}`));
      }
    });
  });
}

// =========================================================================
// SYSTEM STATUS
// =========================================================================

const SERVICES = [
  { name: 'postgres-primary', label: 'PostgreSQL', check: async () => {
    await checkDatabaseHealth();
    return 'ok';
  }},
  { name: 'redis-master', label: 'Redis', check: async () => {
    const r = await redisClient.ping();
    return r === 'PONG' ? 'ok' : 'failed';
  }},
  { name: 'minio-1', label: 'MinIO', check: () => run('curl -sf http://minio-1:9000/minio/health/live') },
  { name: 'custom-api', label: 'Custom API', check: () => run('curl -sf http://custom-api:3000/health') },
  { name: 'strapi-enterprise', label: 'Strapi CMS', check: () => run('curl -sf http://strapi-enterprise:1337/_health') },
  { name: 'web-frontend', label: 'Web Frontend', check: () => run('curl -sf http://web-frontend:3000/health') },
  { name: 'artemis-api', label: 'Artemis API', check: () => run('curl -sf http://artemis-api:3100/health') },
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
  try {
    const service = sanitizeIdentifier(req.params.service);
    await spawnCmd('docker', ['compose', '-f', `${PIXELSTACK_ROOT}/docker-compose.yml`, 'restart', service], { timeout: 60000 });
    logger.info(`[Admin] Service restarted: ${service}`);
    return res.json({ success: true, message: `${service} restarted` });
  } catch (error: any) {
    if (error instanceof InvalidParamError) {
      return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// BACKUPS
// =========================================================================

function resolveBackupDir(rawId: string): string | null {
  if (!rawId || !rawId.trim() || rawId === '.' || rawId === '..' || rawId.startsWith('-')) {
    return null;
  }
  if (!/^[a-zA-Z0-9._ -]+$/.test(rawId)) {
    return null;
  }
  const base = path.resolve(BACKUP_DIR);
  const resolved = path.resolve(base, rawId);
  if (!resolved.startsWith(base + path.sep)) {
    return null;
  }
  return resolved;
}

router.get('/backups', async (_req, res) => {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      return res.json([]);
    }
    const entries = fs.readdirSync(BACKUP_DIR, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .sort((a, b) => b.name.localeCompare(a.name));

    const backups: any[] = [];
    for (const entry of entries) {
      const dir = path.join(BACKUP_DIR, entry.name);
      let files: string[];
      try {
        files = fs.readdirSync(dir);
      } catch {
        continue; // unreadable dir (e.g. host-owned, wrong perms) — skip it
      }
      const known = files.filter((f) =>
        f.endsWith('.backup') || f.startsWith('minio-saleor-media') || f.startsWith('minio-strapi-uploads')
      );
      if (known.length === 0) continue; // not a backup directory — skip

      const stat = fs.statSync(dir);
      let totalSize = 0;
      known.forEach((f) => {
        try { totalSize += fs.statSync(path.join(dir, f)).size; } catch {}
      });

      backups.push({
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
      });
    }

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
    const MINIO_ACCESS_KEY = process.env.MINIO_ROOT_USER || 'minioadmin';
    const MINIO_SECRET_KEY = process.env.MINIO_ROOT_PASSWORD;

    if (!PG_PASS || !SALEOR_PASS || !MINIO_SECRET_KEY) {
      return res.status(500).json({ error: 'POSTGRES_PASSWORD, SALEOR_DB_PASSWORD or MINIO_ROOT_PASSWORD not configured' });
    }

    const results: Record<string, string> = {};

    // Parallel backup of all components via direct TCP connections (pg_dump/mc inside this container)
    const tasks = [
      { name: 'pixelstack_db', fn: () => pgDump(PG_HOST, PG_PORT, PG_USER, PG_PASS, 'pixelstack_db', path.join(targetDir, 'pixelstack_db.backup')) },
      { name: 'strapi_core_db', fn: () => pgDump(PG_HOST, PG_PORT, PG_USER, PG_PASS, 'strapi_core_db', path.join(targetDir, 'strapi_core_db.backup')) },
      { name: 'saleor_db', fn: () => pgDump(SALEOR_DB_HOST, SALEOR_DB_PORT, 'saleor', SALEOR_PASS, 'saleor', path.join(targetDir, 'saleor_db.backup')) },
      { name: 'minio-saleor-media', fn: () => mcMirror(MINIO_ENDPOINT, MINIO_ACCESS_KEY, MINIO_SECRET_KEY, 'saleor-media', path.join(targetDir, 'minio-saleor-media')) },
      { name: 'minio-strapi-uploads', fn: () => mcMirror(MINIO_ENDPOINT, MINIO_ACCESS_KEY, MINIO_SECRET_KEY, 'strapi-uploads', path.join(targetDir, 'minio-strapi-uploads')) },
    ];

    await Promise.all(tasks.map(async (b) => {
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

// Upload a tar.gz backup (from the download endpoint or CLI) and import it into BACKUP_DIR.
// Accepts multipart/form-data with a single "file" field.
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, BACKUP_DIR),
    filename: (_req, file, cb) => {
      const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `upload-${Date.now()}-${safe}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 * 1024 }, // 50 GB ceiling
});

router.post('/backups/upload', upload.single('file'), async (req, res) => {
  const file = (req as any).file;
  if (!file) {
    return res.status(400).json({ error: 'No file uploaded — send multipart/form-data with a "file" field' });
  }
  if (!file.originalname.endsWith('.tar.gz') && !file.originalname.endsWith('.tgz')) {
    fs.unlinkSync(file.path);
    return res.status(400).json({ error: 'Invalid file type — expected a .tar.gz backup archive' });
  }

  const staging = path.join(BACKUP_DIR, `.staging-${Date.now()}`);
  fs.mkdirSync(staging, { recursive: true });

  try {
    // Extract into a staging dir first (prevents partial junk in BACKUP_DIR on corrupt archives)
    await new Promise<void>((resolve, reject) => {
      const tar = spawn('tar', ['-xzf', file.path, '-C', staging], { stdio: ['ignore', 'pipe', 'pipe'] });
      tar.stderr.on('data', (d) => logger.warn('[Backup upload] tar: ' + d.toString()));
      tar.on('error', reject);
      tar.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`tar exited with code ${code}`))));
    });

    // The archive may contain a single top-level dir (download endpoint) or loose files (CLI dir zipped manually).
    const entries = fs.readdirSync(staging);
    if (entries.length === 0) {
      throw new Error('Archive is empty — not a valid backup');
    }

    const fallbackId = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const allocateUniqueBackupDir = (baseId: string): string => {
      const safeBase = resolveBackupDir(baseId) ? baseId : fallbackId();
      let candidate = resolveBackupDir(safeBase) ?? path.join(BACKUP_DIR, fallbackId());
      let suffix = 1;
      while (fs.existsSync(candidate)) {
        const nextId = `${safeBase}-${suffix++}`;
        candidate = resolveBackupDir(nextId) ?? path.join(BACKUP_DIR, `${fallbackId()}-${suffix}`);
      }
      return candidate;
    };

    let targetDir: string;
    const firstEntry = entries[0] as string;
    const onlyOneDir = entries.length === 1 && fs.statSync(path.join(staging, firstEntry)).isDirectory();
    if (onlyOneDir) {
      // e.g. pixelstack-backup-2026-08-01T15-47-49.tar.gz → contains <id>/
      const sanitized = firstEntry.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
      const importId = sanitized || fallbackId();
      targetDir = allocateUniqueBackupDir(importId);
    } else {
      // Loose files — create a timestamped dir for them
      targetDir = allocateUniqueBackupDir(fallbackId());
    }

    fs.renameSync(onlyOneDir ? path.join(staging, firstEntry) : staging, targetDir);

    const id = path.basename(targetDir);
    logger.info(`[Admin] Backup uploaded & imported: ${id}`);
    return res.json({ id, name: id, imported: true, message: `Backup imported as ${id}` });
  } catch (error: any) {
    logger.error('[Admin] Backup upload failed:', error.message);
    fs.rmSync(staging, { recursive: true, force: true });
    return res.status(500).json({ error: error.message });
  } finally {
    try { fs.unlinkSync(file.path); } catch {}
  }
});

/**
 * pg_dump a database over TCP into a custom-format file (no docker socket needed).
 * Password is passed via PGPASSWORD env var — no shell-quoting issues.
 */
async function pgDump(host: string, port: number, user: string, pass: string, db: string, outFile: string): Promise<void> {
  await spawnCmd(
    'pg_dump',
    ['-h', host, '-p', String(port), '-U', user, '-d', db, '--format=custom', '-f', outFile],
    { timeout: 600000, env: { PGPASSWORD: pass } }
  );
}

/**
 * Mirror a MinIO bucket into a local directory using AWS SDK for S3.
 * This is the enterprise-grade solution using official AWS SDK.
 */
async function mcMirror(endpoint: string, accessKey: string, secretKey: string, bucket: string, outDir: string): Promise<void> {
  // Create output directory first
  fs.mkdirSync(outDir, { recursive: true });
  
  try {
    // Import AWS SDK dynamically
    const { S3Client, ListObjectsV2Command, GetObjectCommand } = await import('@aws-sdk/client-s3');
    const { createWriteStream } = await import('fs');
    const { pipeline } = await import('stream/promises');
    
    // Configure S3 client for MinIO
    const s3Client = new S3Client({
      endpoint: endpoint,
      region: 'us-east-1',
      credentials: {
        accessKeyId: accessKey,
        secretAccessKey: secretKey,
      },
      forcePathStyle: true, // Required for MinIO
    });
    
    logger.info(`[Backup] Starting AWS SDK backup for bucket: ${bucket}`);
    
    // List all objects in the bucket
    let continuationToken: string | undefined;
    let totalObjects = 0;
    let totalSize = 0;
    
    do {
      const listCommand = new ListObjectsV2Command({
        Bucket: bucket,
        ContinuationToken: continuationToken,
        MaxKeys: 1000,
      });
      
      const listResult = await s3Client.send(listCommand);
      const objects = listResult.Contents || [];
      
      // Download each object
      for (const object of objects) {
        if (!object.Key) continue;
        
        const getCommand = new GetObjectCommand({
          Bucket: bucket,
          Key: object.Key,
        });
        
        try {
          const getResult = await s3Client.send(getCommand);
          const objectPath = path.join(outDir, object.Key);
          const objectDir = path.dirname(objectPath);
          
          // Create directory structure
          fs.mkdirSync(objectDir, { recursive: true });
          
          // Download file
          if (getResult.Body) {
            const writeStream = createWriteStream(objectPath);
            await pipeline(getResult.Body as any, writeStream);
            totalObjects++;
            totalSize += object.Size || 0;
            
            if (totalObjects % 100 === 0) {
              logger.info(`[Backup] Downloaded ${totalObjects} objects from ${bucket}...`);
            }
          }
        } catch (error: any) {
          logger.warn(`[Backup] Failed to download ${object.Key}: ${error.message}`);
        }
      }
      
      continuationToken = listResult.NextContinuationToken;
    } while (continuationToken);
    
    logger.info(`[Backup] MinIO bucket ${bucket} mirrored successfully: ${totalObjects} objects, ${formatBytes(totalSize)}`);
    
    // Create success marker
    fs.writeFileSync(
      path.join(outDir, '.backup-success.txt'),
      `Bucket: ${bucket}\nObjects: ${totalObjects}\nSize: ${formatBytes(totalSize)}\nTimestamp: ${new Date().toISOString()}\n`
    );
    
  } catch (error: any) {
    logger.error(`[Backup] MinIO backup failed for ${bucket}:`, error.message);
    
    // Create error marker
    fs.writeFileSync(
      path.join(outDir, '.backup-error.txt'),
      `Bucket: ${bucket}\nError: ${error.message}\nTimestamp: ${new Date().toISOString()}\n`
    );
    
    throw error;
  }
}

router.post('/backups/:id/restore', async (req, res) => {
  const { id } = req.params;
  const backupDir = resolveBackupDir(id);
  if (!backupDir) {
    return res.status(400).json({ error: 'Invalid backup id' });
  }

  if (!fs.existsSync(backupDir)) {
    return res.status(404).json({ error: 'Backup not found' });
  }

  try {
    const PG_USER = process.env.POSTGRES_USER || 'pixelstack';
    const PG_PASS = process.env.POSTGRES_PASSWORD;
    const SALEOR_PASS = process.env.SALEOR_DB_PASSWORD;
    const MINIO_ACCESS_KEY = process.env.MINIO_ROOT_USER || 'minioadmin';
    const MINIO_SECRET_KEY = process.env.MINIO_ROOT_PASSWORD;

    if (!PG_PASS || !SALEOR_PASS || !MINIO_SECRET_KEY) {
      return res.status(500).json({ error: 'POSTGRES_PASSWORD, SALEOR_DB_PASSWORD or MINIO_ROOT_PASSWORD not configured' });
    }

    // Restore pixelstack_db (terminate active connections first)
    if (fs.existsSync(path.join(backupDir, 'pixelstack_db.backup'))) {
      await psql(PG_HOST, PG_PORT, PG_USER, PG_PASS, 'postgres',
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='pixelstack_db' AND pid <> pg_backend_pid();");
      await pgDropCreate(PG_HOST, PG_PORT, PG_USER, PG_PASS, 'pixelstack_db');
      await pgRestore(PG_HOST, PG_PORT, PG_USER, PG_PASS, 'pixelstack_db', path.join(backupDir, 'pixelstack_db.backup'));
    }

    // Restore strapi_core_db (terminate active connections first)
    if (fs.existsSync(path.join(backupDir, 'strapi_core_db.backup'))) {
      await psql(PG_HOST, PG_PORT, PG_USER, PG_PASS, 'postgres',
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='strapi_core_db' AND pid <> pg_backend_pid();");
      await pgDropCreate(PG_HOST, PG_PORT, PG_USER, PG_PASS, 'strapi_core_db');
      await pgRestore(PG_HOST, PG_PORT, PG_USER, PG_PASS, 'strapi_core_db', path.join(backupDir, 'strapi_core_db.backup'));
    }

    // Restore saleor_db (terminate active connections first)
    if (fs.existsSync(path.join(backupDir, 'saleor_db.backup'))) {
      await psql(SALEOR_DB_HOST, SALEOR_DB_PORT, 'saleor', SALEOR_PASS, 'postgres',
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='saleor' AND pid <> pg_backend_pid();");
      await pgDropCreate(SALEOR_DB_HOST, SALEOR_DB_PORT, 'saleor', SALEOR_PASS, 'saleor');
      await pgRestore(SALEOR_DB_HOST, SALEOR_DB_PORT, 'saleor', SALEOR_PASS, 'saleor', path.join(backupDir, 'saleor_db.backup'));
    }

    // Restore MinIO buckets using AWS SDK
    const restoreBucket = async (bucket: string, backupPath: string) => {
      const backupExists = fs.existsSync(backupPath);
      if (!backupExists) {
        logger.warn(`[Restore] Backup path does not exist: ${backupPath}`);
        return;
      }
      
      // Check if directory has actual files (not just marker files)
      const files = fs.readdirSync(backupPath);
      const hasRealFiles = files.some(f => !f.startsWith('.') && !f.endsWith('.txt'));
      
      if (!hasRealFiles) {
        logger.warn(`[Restore] Bucket ${bucket} backup appears to be empty or marker-only, skipping`);
        return;
      }
      
      try {
        // Import AWS SDK dynamically
        const { S3Client, PutObjectCommand, CreateBucketCommand, HeadBucketCommand } = await import('@aws-sdk/client-s3');
        const { readdirSync, statSync, createReadStream } = await import('fs');
        const { join } = await import('path');
        
        // Configure S3 client for MinIO
        const s3Client = new S3Client({
          endpoint: MINIO_ENDPOINT,
          region: 'us-east-1',
          credentials: {
            accessKeyId: MINIO_ACCESS_KEY,
            secretAccessKey: MINIO_SECRET_KEY,
          },
          forcePathStyle: true, // Required for MinIO
        });
        
        logger.info(`[Restore] Starting AWS SDK restore for bucket: ${bucket}`);
        
        // Check if bucket exists, create if not
        try {
          await s3Client.send(new HeadBucketCommand({ Bucket: bucket }));
          logger.info(`[Restore] Bucket ${bucket} already exists`);
        } catch (error: any) {
          logger.info(`[Restore] Creating bucket ${bucket}`);
          await s3Client.send(new CreateBucketCommand({ Bucket: bucket }));
        }
        
        // Upload all files recursively
        const uploadFilesRecursively = async (dirPath: string, prefix = '') => {
          const entries = readdirSync(dirPath, { withFileTypes: true });
          let uploadedCount = 0;
          
          for (const entry of entries) {
            const fullPath = join(dirPath, entry.name);
            const key = prefix ? `${prefix}/${entry.name}` : entry.name;
            
            if (entry.isDirectory()) {
              await uploadFilesRecursively(fullPath, key);
            } else if (entry.isFile()) {
              // Skip marker files
              if (entry.name.startsWith('.') || entry.name.endsWith('.txt')) {
                continue;
              }
              
              try {
                const fileStream = createReadStream(fullPath);
                const stat = statSync(fullPath);
                
                await s3Client.send(new PutObjectCommand({
                  Bucket: bucket,
                  Key: key,
                  Body: fileStream,
                  ContentLength: stat.size,
                }));
                
                uploadedCount++;
                if (uploadedCount % 100 === 0) {
                  logger.info(`[Restore] Uploaded ${uploadedCount} files to ${bucket}...`);
                }
              } catch (error: any) {
                logger.warn(`[Restore] Failed to upload ${key}: ${error.message}`);
              }
            }
          }
          
          return uploadedCount;
        };
        
        const totalUploaded = await uploadFilesRecursively(backupPath);
        logger.info(`[Restore] Successfully restored ${totalUploaded} files to bucket ${bucket}`);
        
      } catch (error: any) {
        logger.error(`[Restore] Failed to restore bucket ${bucket}:`, error.message);
        throw error;
      }
    };
    
    // Restore both buckets
    await restoreBucket('saleor-media', path.join(backupDir, 'minio-saleor-media'));
    await restoreBucket('strapi-uploads', path.join(backupDir, 'minio-strapi-uploads'));

    logger.info(`[Admin] Backup restored: ${id}`);
    return res.json({ success: true, message: `Restored from ${id}` });
  } catch (error: any) {
    logger.error(`[Admin] Restore failed for ${id}:`, error.message);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * psql over TCP — password via PGPASSWORD env var.
 */
async function psql(host: string, port: number, user: string, pass: string, db: string, sql: string): Promise<void> {
  await spawnCmd(
    'psql',
    ['-h', host, '-p', String(port), '-U', user, '-d', db, '-t', '-c', sql],
    { timeout: 120000, env: { PGPASSWORD: pass } }
  );
}

/**
 * DROP + CREATE a database over TCP.
 */
async function pgDropCreate(host: string, port: number, user: string, pass: string, db: string): Promise<void> {
  await psql(host, port, user, pass, 'postgres', `DROP DATABASE IF EXISTS ${db};`);
  await psql(host, port, user, pass, 'postgres', `CREATE DATABASE ${db} OWNER ${user};`);
}

/**
 * pg_restore a custom-format backup into an existing database over TCP.
 */
async function pgRestore(host: string, port: number, user: string, pass: string, db: string, file: string): Promise<void> {
  await spawnCmd(
    'pg_restore',
    ['-h', host, '-p', String(port), '-U', user, '-d', db, '--clean', '--if-exists', '--no-owner', file],
    { timeout: 600000, env: { PGPASSWORD: pass }, tolerateErrors: true, truncateOnLimit: true }
  );
}



router.delete('/backups/:id', async (req, res) => {
  const { id } = req.params;
  const backupDir = resolveBackupDir(id);
  if (!backupDir) {
    return res.status(400).json({ error: 'Invalid backup id' });
  }
  if (!fs.existsSync(backupDir)) {
    return res.status(404).json({ error: 'Backup not found' });
  }
  fs.rmSync(backupDir, { recursive: true, force: true });
  logger.info(`[Admin] Backup deleted: ${id}`);
  return res.json({ success: true });
});

router.get('/backups/:id/download', (req, res) => {
  const { id } = req.params;
  const backupDir = resolveBackupDir(id);
  if (!backupDir) {
    res.status(400).json({ error: 'Invalid backup id' });
    return;
  }

  if (!fs.existsSync(backupDir)) {
    res.status(404).json({ error: 'Backup not found' });
    return;
  }

  const safeId = path.basename(backupDir);
  const archiveName = `pixelstack-backup-${safeId}.tar.gz`;
  res.setHeader('Content-Type', 'application/gzip');
  res.setHeader('Content-Disposition', `attachment; filename="${archiveName}"`);

  const tar = spawn('tar', ['-czf', '-', '-C', BACKUP_DIR, '--', safeId], { stdio: ['ignore', 'pipe', 'pipe'] });
  tar.stdout.pipe(res);

  tar.on('error', (err: Error) => {
    logger.error(`[Admin] Backup download failed for ${id}:`, err.message);
    res.destroy();
  });
  tar.on('close', (code: number) => {
    if (code !== 0) {
      logger.error(`[Admin] tar exited with code ${code} for backup ${id}`);
      res.destroy();
    }
  });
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
    const db = sanitizeIdentifier((req.query.db as string) || 'pixelstack_db');
    const result = await spawnCmd('docker', [
      'exec',
      'postgres-primary',
      'psql',
      '-U',
      'pixelstack',
      '-d',
      db,
      '-t',
      '-c',
      "SELECT tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size FROM pg_tables WHERE schemaname='public' ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;",
    ]);
    const tables = result.split('\n').filter(Boolean).map((line) => {
      const [name, size] = line.split('|').map((s) => s.trim());
      return { name, size };
    });
    return res.json({ database: db, tables });
  } catch (error: any) {
    if (error instanceof InvalidParamError) {
      return res.status(400).json({ error: error.message });
    }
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
    const infoRaw = await redisClient.info();
    const parse = (key: string): string | undefined => {
      const match = infoRaw.match(new RegExp(`^${key}:(.+)$`, 'm'));
      return match && match[1] ? match[1].trim() : undefined;
    };

    const hits = parseInt(parse('keyspace_hits') || '0', 10) || 0;
    const misses = parseInt(parse('keyspace_misses') || '0', 10) || 0;
    const hitRate = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0;
    const keys = await redisClient.dbsize();

    return res.json({
      version: parse('redis_version'),
      memory: parse('used_memory_human'),
      clients: parse('connected_clients'),
      commands: parse('total_commands_processed'),
      hitRate,
      keys: `${keys} keys`,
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
      const keys = await redisClient.keys(pattern);
      const count = keys.length;
      if (count > 0) {
        await redisClient.del(...keys);
      }
      const adminId = (req as any).user?.userId || 'unknown';
      logger.warn(`[Admin] Redis pattern flush: ${pattern} (${count} keys) by admin ${adminId}`);
      return res.json({ success: true, deleted: count, pattern });
    } else {
      const adminId = (req as any).user?.userId || 'unknown';
      logger.warn(`[Admin] Redis FLUSHALL by admin ${adminId} — all cache and sessions wiped`);
      await redisClient.flushall();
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

const MAX_LOG_LINES = 5000;
const MAX_LOG_OUTPUT_BYTES = 10 * 1024 * 1024;

router.get('/logs/:service', async (req, res) => {
  try {
    const service = sanitizeIdentifier(req.params.service);
    const rawLines = req.query.lines;
    let lines = 100;
    if (rawLines !== undefined && rawLines !== '') {
      const parsed = Number(rawLines);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LOG_LINES) {
        return res.status(400).json({ error: `Invalid lines parameter: must be an integer between 1 and ${MAX_LOG_LINES}` });
      }
      lines = parsed;
    }
    const result = await spawnCmd(
      'docker',
      ['logs', '--tail', String(lines), '--timestamps', service],
      { mergeStderr: true, maxOutputBytes: MAX_LOG_OUTPUT_BYTES }
    );
    return res.json({ service, logs: result.split('\n') });
  } catch (error: any) {
    if (error instanceof InvalidParamError) {
      return res.status(400).json({ error: error.message });
    }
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
  try {
    const service = sanitizeIdentifier(req.params.service);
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

    await spawnCmd('docker', ['kill', service]);
    const adminId = (req as any).user?.userId || 'unknown';
    logger.warn(`[Chaos] Service killed: ${service} by admin ${adminId}`);
    // Auto-restart after 30s
    setTimeout(() => {
      spawnCmd('docker', ['start', service]).then(() => {
        logger.info(`[Chaos] Service auto-restarted: ${service}`);
      }).catch(() => {});
    }, 30000);
    return res.json({ success: true, message: `${service} killed. Auto-restart in 30s.`, autoRestartAt: new Date(Date.now() + 30000).toISOString() });
  } catch (error: any) {
    if (error instanceof InvalidParamError) {
      return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({ error: error.message });
  }
});

router.post('/redis/failover', async (_req, res) => {
  try {
    if (!process.env.REDIS_SENTINEL_HOSTS) {
      return res.status(400).json({ error: 'Redis Sentinel is not configured.' });
    }
    const masterName = process.env.REDIS_MASTER_NAME || 'mymaster';
    const result = await redisClient.call('sentinel', 'failover', masterName);
    logger.warn(`[Chaos] Redis Sentinel failover triggered: ${result}`);
    return res.json({ success: true, message: 'Redis Sentinel failover triggered' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// ENVIRONMENT SECRETS (DB-backed)
// =========================================================================

router.get('/environment', (_req, res) => {
  // Masked — only status, never the token value.
  return res.json(DB_SECRET_KEYS.map(k => getSecretStatus(k)));
});

router.put('/environment/:key', async (req, res) => {
  const key = req.params.key;
  const shopScoped = parseShopSecretKey(key);
  if (!(DB_SECRET_KEYS as readonly string[]).includes(key) && !shopScoped) {
    return res.status(400).json({ error: `Unknown or disallowed key: ${key}` });
  }
  const { value } = req.body || {};
  if (typeof value !== 'string' || !value.trim()) {
    return res.status(400).json({ error: 'A non-empty string `value` is required' });
  }
  try {
    await setSecret(key, value);
    logAdminAction('settings.update', (req as any).user?.email || 'admin', `Secret ${key} updated`);
    return res.json({ success: true, message: `${key} updated` });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// =========================================================================
// FLEET SHOP SETTINGS (per-seller overrides, masked)
// =========================================================================

router.get('/shops', (_req, res) => {
  return res.json(listShops().map((s) => shopProfile(s.id)));
});

router.get('/shops/:id/settings', (req, res) => {
  const shop = getShop(req.params.id);
  if (!shop) return res.status(404).json({ error: 'Unknown shop' });
  // Masked — status only, never values (same contract as /environment).
  return res.json(
    TENANT_SECRET_BASES.map((base) => getSecretStatus(`${base}_${shop.id.toUpperCase()}`)),
  );
});

// -------------------------------------------------------------------------
// SIGN-IN METHODS (ordered — the storefront/app render the first entry first)
// -------------------------------------------------------------------------
// Stored inside the shop's SHOP_SETTINGS JSON next to currency/themePreset,
// so it is read by shopProfile() on every request and needs no restart.

function authMethodsKey(shopId: string): string {
  // The default shop reads the base key; every other shop reads its override.
  return shopId === 'default' ? 'SHOP_SETTINGS' : `SHOP_SETTINGS_${shopId.toUpperCase()}`;
}

function readShopSettingsRaw(shopId: string): Record<string, unknown> {
  const raw = shopSetting('SHOP_SETTINGS', '', shopId);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

router.get('/shops/:id/auth-methods', (req, res) => {
  const shop = getShop(req.params.id);
  if (!shop) return res.status(404).json({ error: 'Unknown shop' });
  return res.json({
    shopId: shop.id,
    authMethods: shopProfile(shop.id).settings.authMethods,
    available: AUTH_METHODS,
  });
});

router.put('/shops/:id/auth-methods', async (req, res) => {
  const shop = getShop(req.params.id);
  if (!shop) return res.status(404).json({ error: 'Unknown shop' });

  const input = req.body?.authMethods;
  if (!Array.isArray(input) || input.length === 0) {
    return res.status(400).json({ error: '`authMethods` must be a non-empty array.' });
  }
  const invalid = input.filter(
    (m: unknown) => !AUTH_METHODS.includes(String(m).toLowerCase() as any),
  );
  if (invalid.length) {
    return res.status(400).json({
      error: `Unknown sign-in method(s): ${invalid.join(', ')}. Allowed: ${AUTH_METHODS.join(', ')}.`,
    });
  }

  const ordered = normalizeAuthMethods(input);
  const merged = { ...readShopSettingsRaw(shop.id), authMethods: ordered };

  try {
    const key = authMethodsKey(shop.id);
    await setSecret(key, JSON.stringify(merged));
    logAdminAction(
      'settings.auth-methods',
      (req as any).user?.email || 'admin',
      `${shop.id}: ${ordered.join(' > ')}`,
    );
    return res.json({ success: true, shopId: shop.id, authMethods: ordered });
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
        await run('curl -sf http://minio-1:9000/minio/health/live');
        return true;
      },
    },
    {
      name: 'PostgreSQL',
      check: async () => {
        await checkDatabaseHealth();
        return true;
      },
    },
    {
      name: 'Redis',
      check: async () => {
        const r = await redisClient.ping();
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
