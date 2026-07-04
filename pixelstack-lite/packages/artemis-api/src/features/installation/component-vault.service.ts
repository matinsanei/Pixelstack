import fs from 'fs/promises';
import path from 'path';
import { logger } from '../../config/logger.js';
import { DependencyManifest } from './manifest.types.js';

const VAULT_ROOT = path.join(process.cwd(), '.artemis', 'components');

async function ensureVaultDir(): Promise<void> {
  await fs.mkdir(VAULT_ROOT, { recursive: true });
}

export interface ComponentVaultPayload {
  code: string;
  css?: string;
  manifest?: DependencyManifest;
}

class VaultService {
  async store(componentId: string, code: string, css?: string, manifest?: DependencyManifest): Promise<void> {
    await ensureVaultDir();
    const codePath = path.join(VAULT_ROOT, `${componentId}.js`);
    await fs.writeFile(codePath, code, 'utf-8');
    
    if (css) {
      const cssPath = path.join(VAULT_ROOT, `${componentId}.css`);
      await fs.writeFile(cssPath, css, 'utf-8');
    }
    
    if (manifest) {
      const manifestPath = path.join(VAULT_ROOT, `${componentId}.manifest.json`);
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
    }
    
    logger.info({ componentId }, 'Component stored in vault');
  }

  async retrieve(componentId: string): Promise<ComponentVaultPayload | null> {
    const codePath = path.join(VAULT_ROOT, `${componentId}.js`);
    try {
      const code = await fs.readFile(codePath, 'utf-8');
      let css: string | undefined;
      let manifest: DependencyManifest | undefined;

      try {
        const cssPath = path.join(VAULT_ROOT, `${componentId}.css`);
        css = await fs.readFile(cssPath, 'utf-8');
      } catch {}

      try {
        const manifestPath = path.join(VAULT_ROOT, `${componentId}.manifest.json`);
        const content = await fs.readFile(manifestPath, 'utf-8');
        manifest = JSON.parse(content);
      } catch {}

      return { code, css, manifest };
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  async exists(componentId: string): Promise<boolean> {
    const data = await this.retrieve(componentId);
    return data !== null;
  }

  async delete(componentId: string): Promise<boolean> {
    const codePath = path.join(VAULT_ROOT, `${componentId}.js`);
    try {
      await fs.unlink(codePath);
      try { await fs.unlink(path.join(VAULT_ROOT, `${componentId}.css`)); } catch {}
      try { await fs.unlink(path.join(VAULT_ROOT, `${componentId}.manifest.json`)); } catch {}
      return true;
    } catch (error: any) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  }
}

export const componentVaultService = new VaultService();
