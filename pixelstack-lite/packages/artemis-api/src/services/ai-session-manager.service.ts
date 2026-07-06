// src/services/ai-session-manager.service.ts
import fs from 'fs/promises';
import path from 'path';
import { randomBytes } from 'crypto';

const SESSIONS_DIR = path.join(process.cwd(), '.artemis', 'ai-sessions');

export interface SessionInfo {
  id: string;
  deployToken: string;
  createdAt: string;
  files: string[];
}

export class AiSessionManager {
  private async ensureSessionsDir() {
    await fs.mkdir(SESSIONS_DIR, { recursive: true });
  }

  async createSession(): Promise<SessionInfo> {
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
    };
    await fs.writeFile(path.join(dir, 'metadata.json'), JSON.stringify(info, null, 2));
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
  }

  async listFiles(sessionId: string): Promise<string[]> {
    const metaPath = path.join(SESSIONS_DIR, sessionId, 'metadata.json');
    const meta = JSON.parse(await fs.readFile(metaPath, 'utf-8'));
    return meta.files;
  }

  async validateDeployToken(sessionId: string, token: string): Promise<boolean> {
    const metaPath = path.join(SESSIONS_DIR, sessionId, 'metadata.json');
    const meta = JSON.parse(await fs.readFile(metaPath, 'utf-8'));
    return meta.deployToken === token;
  }

  getSessionDir(sessionId: string): string {
    return path.join(SESSIONS_DIR, sessionId);
  }

  async deleteSession(sessionId: string): Promise<void> {
    const dir = path.join(SESSIONS_DIR, sessionId);
    await fs.rm(dir, { recursive: true, force: true });
  }
}

export const sessionManager = new AiSessionManager();