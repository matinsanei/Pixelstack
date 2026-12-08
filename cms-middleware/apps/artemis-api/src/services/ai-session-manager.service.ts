// src/services/ai-session-manager.service.ts
import fs from 'fs/promises';
import path from 'path';
import { randomBytes, createHash } from 'crypto';
import { db, getConnectionInfo } from '../db/connection.js';
import { artemisAiSessions } from '../db/schema.js';
import { eq } from 'drizzle-orm';

const SESSIONS_DIR = path.join(process.cwd(), '.artemis', 'ai-sessions');

export interface SessionInfo {
  id: string;
  deployToken: string;
  createdAt: string;
  files: string[];
  /** Owner id (multitenancy). Deploy-token possession still gates access. */
  owner?: string;
}

export class AiSessionManager {
  private async ensureSessionsDir() {
    await fs.mkdir(SESSIONS_DIR, { recursive: true });
  }

  private isDbReady(): boolean {
    try {
      return getConnectionInfo().connected === true;
    } catch {
      return false;
    }
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /**
   * Best-effort mirror of session metadata into PostgreSQL.
   * Never throws — disk remains the fallback.
   * NOTE: raw deploy token is mirrored (same secrecy posture as the
   * on-disk metadata.json it replaces on restore).
   */
  private async mirrorToDb(info: SessionInfo): Promise<void> {
    if (!this.isDbReady()) return;
    try {
      const row = {
        id: info.id,
        deployTokenHash: this.hashToken(info.deployToken),
        owner: info.owner ?? 'admin',
        metadata: { ...info },
        createdAt: info.createdAt,
      };
      const { id, ...rest } = row;
      await db
        .insert(artemisAiSessions)
        .values(row)
        .onConflictDoUpdate({ target: artemisAiSessions.id, set: rest });
    } catch {
      // best-effort only
    }
  }

  async createSession(owner = 'admin'): Promise<SessionInfo> {
    await this.ensureSessionsDir();
    const id = randomBytes(8).toString('hex');
    const deployToken = randomBytes(16).toString('hex');
    const dir = path.join(SESSIONS_DIR, id);
    await fs.mkdir(dir, { recursive: true });

    const info: SessionInfo = {
      id,
      deployToken,
      createdAt: new Date().toISOString(),
      files: [],
      owner,
    };
    await fs.writeFile(path.join(dir, 'metadata.json'), JSON.stringify(info, null, 2));
    await this.mirrorToDb(info);
    return info;
  }

  async writeFile(sessionId: string, filePath: string, content: string): Promise<void> {
    const dir = path.join(SESSIONS_DIR, sessionId);
    const fullPath = path.join(dir, filePath);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, content, 'utf-8');

    // Update file list in metadata
    const metaPath = path.join(dir, 'metadata.json');
    const meta = JSON.parse(await fs.readFile(metaPath, 'utf-8'));
    if (!meta.files.includes(filePath)) {
      meta.files.push(filePath);
      await fs.writeFile(metaPath, JSON.stringify(meta, null, 2));
    }
    await this.mirrorToDb(meta);
  }

  async listFiles(sessionId: string): Promise<string[]> {
    try {
      const metaPath = path.join(SESSIONS_DIR, sessionId, 'metadata.json');
      const meta = JSON.parse(await fs.readFile(metaPath, 'utf-8'));
      return meta.files;
    } catch {
      // Disk copy missing (e.g. fresh container) — fall back to DB index
      if (!this.isDbReady()) throw new Error(`Session ${sessionId} not found`);
      const rows = await db.select().from(artemisAiSessions).where(eq(artemisAiSessions.id, sessionId));
      const meta = rows[0]?.metadata as unknown as SessionInfo | undefined;
      if (!meta) throw new Error(`Session ${sessionId} not found`);
      return meta.files ?? [];
    }
  }

  /**
   * Owner/metadata read for owner-scoped publish flows. DB fallback uses
   * the stored SHA-256 hash only — publish decisions never trust it for
   * owner equality, so keep both paths out of contrast-hiding paths.
   */
  async readSessionInfo(sessionId: string): Promise<SessionInfo | null> {
    try {
      const raw = await fs.readFile(path.join(SESSIONS_DIR, sessionId, 'metadata.json'), 'utf-8');
      const meta = JSON.parse(raw);
      if (!meta || meta.id !== sessionId) return null;
      return meta as SessionInfo;
    } catch {
      // Disk copy missing — DB mirror (owner is stored in plaintext, it is
      // an email id, not a secret).
      if (!this.isDbReady()) return null;
      try {
        const rows = await db
          .select()
          .from(artemisAiSessions)
          .where(eq(artemisAiSessions.id, sessionId));
        const meta = rows[0]?.metadata as unknown as SessionInfo | undefined;
        if (!meta || meta.id !== sessionId) return null;
        return { ...meta, owner: rows[0].owner };
      } catch {
        return null;
      }
    }
  }

  async validateDeployToken(sessionId: string, token: string): Promise<boolean> {
    try {
      const metaPath = path.join(SESSIONS_DIR, sessionId, 'metadata.json');
      const meta = JSON.parse(await fs.readFile(metaPath, 'utf-8'));
      return meta.deployToken === token;
    } catch {
      // Disk copy missing — compare against DB hash
      try {
        if (!this.isDbReady()) return false;
        const rows = await db.select().from(artemisAiSessions).where(eq(artemisAiSessions.id, sessionId));
        if (rows.length === 0) return false;
        return rows[0].deployTokenHash === this.hashToken(token);
      } catch {
        return false;
      }
    }
  }

  getSessionDir(sessionId: string): string {
    return path.join(SESSIONS_DIR, sessionId);
  }

  async deleteSession(sessionId: string): Promise<void> {
    const dir = path.join(SESSIONS_DIR, sessionId);
    await fs.rm(dir, { recursive: true, force: true });
    if (this.isDbReady()) {
      try {
        await db.delete(artemisAiSessions).where(eq(artemisAiSessions.id, sessionId));
      } catch {
        // best-effort only
      }
    }
  }

  /**
   * Deploy a session as a plugin (ensure manifest + local load).
   * Shared by the HTTP deploy route and the MCP deploy_session tool.
   */
  async deploySession(sessionId: string, displayName?: string): Promise<Record<string, unknown>> {
    const { pluginLoader } = await import('./plugin-loader.service.js');
    const sessionDir = this.getSessionDir(sessionId);
    const manifestPath = path.join(sessionDir, 'plugin.json');

    try {
      await fs.access(manifestPath);
    } catch {
      const basicManifest = {
        id: `ai-${sessionId}`,
        name: `ai-${sessionId}`,
        displayName: displayName || 'AI Plugin',
        version: '1.0.0',
        type: 'custom',
        context: 'client',
        artemisVersion: '0.1.0',
        props: {},
      };
      await fs.writeFile(manifestPath, JSON.stringify(basicManifest, null, 2));
    }

    const manifest = await pluginLoader.loadFromLocal(manifestPath);
    return manifest as unknown as Record<string, unknown>;
  }

  /**
   * Restore session dirs + metadata.json from the DB index.
   * Called on boot AFTER the DB connection is ready (see app.ts).
   * File *contents* are not in the DB (metadata only) — restored
   * sessions keep id/token/file-list; missing blobs are re-uploaded
   * on next writeFile.
   */
  async restoreFromDatabase(): Promise<number> {
    if (!this.isDbReady()) return 0;
    try {
      await this.ensureSessionsDir();
      const rows = await db.select().from(artemisAiSessions);
      let restored = 0;
      for (const row of rows) {
        const metaPath = path.join(SESSIONS_DIR, row.id, 'metadata.json');
        try {
          await fs.access(metaPath);
          continue; // disk copy exists — authoritative
        } catch {
          const meta = row.metadata as unknown as SessionInfo;
          await fs.mkdir(path.join(SESSIONS_DIR, row.id), { recursive: true });
          await fs.writeFile(metaPath, JSON.stringify(meta, null, 2));
          restored++;
        }
      }
      return restored;
    } catch {
      return 0;
    }
  }
}

export const sessionManager = new AiSessionManager();