import fs from 'fs/promises';
import path from 'path';
import { logger } from '../../config/logger.js';

const VAULT_ROOT = path.join(process.cwd(), '.artemis', 'components');

/**
 * Ensure vault directory exists
 */
async function ensureVaultDir(): Promise<void> {
  try {
    await fs.mkdir(VAULT_ROOT, { recursive: true });
  } catch (error) {
    logger.error({ error }, 'Failed to create vault directory');
    throw error;
  }
}

// ═══════════════════════════════════════════════════════════════
// JavaScript
// ═══════════════════════════════════════════════════════════════

/**
 * Store component code in vault
 */
export async function storeComponent(componentId: string, code: string): Promise<void> {
  await ensureVaultDir();
  const filePath = path.join(VAULT_ROOT, `${componentId}.js`);
  await fs.writeFile(filePath, code, 'utf-8');
  logger.info({ componentId, filePath }, 'Component stored in vault');
}

/**
 * Retrieve component code from vault
 */
export async function getComponentCode(componentId: string): Promise<string | null> {
  const filePath = path.join(VAULT_ROOT, `${componentId}.js`);
  try {
    const code = await fs.readFile(filePath, 'utf-8');
    return code;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return null;
    }
    logger.error({ error, componentId }, 'Failed to read component code');
    throw error;
  }
}

/**
 * Delete component code from vault
 */
export async function deleteComponent(componentId: string): Promise<boolean> {
  const filePath = path.join(VAULT_ROOT, `${componentId}.js`);
  try {
    await fs.unlink(filePath);
    // همچنین CSS رو هم حذف کن (اگر وجود داره)
    await deleteComponentCss(componentId);
    logger.info({ componentId }, 'Component deleted from vault');
    return true;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return false;
    }
    logger.error({ error, componentId }, 'Failed to delete component');
    throw error;
  }
}

/**
 * Store component manifest in vault
 */
export async function storeComponentManifest(componentId: string, manifest: any): Promise<void> {
  await ensureVaultDir();
  const filePath = path.join(VAULT_ROOT, `${componentId}.manifest.json`);
  await fs.writeFile(filePath, JSON.stringify(manifest, null, 2), 'utf-8');
  logger.info({ componentId, filePath }, 'Component manifest stored in vault');
}

/**
 * Retrieve component manifest from vault
 */
export async function getComponentManifest(componentId: string): Promise<any | null> {
  const filePath = path.join(VAULT_ROOT, `${componentId}.manifest.json`);
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return null;
    }
    logger.error({ error, componentId }, 'Failed to read component manifest');
    throw error;
  }
}

/**
 * Check if component exists in vault
 */
export async function componentExists(componentId: string): Promise<boolean> {
  const code = await getComponentCode(componentId);
  return code !== null;
}

// ═══════════════════════════════════════════════════════════════
// CSS
// ═══════════════════════════════════════════════════════════════

/**
 * Store component CSS in vault
 */
export async function storeComponentCss(componentId: string, css: string): Promise<void> {
  await ensureVaultDir();
  const filePath = path.join(VAULT_ROOT, `${componentId}.css`);
  await fs.writeFile(filePath, css, 'utf-8');
  logger.info({ componentId, filePath, cssLength: css.length }, 'Component CSS stored in vault');
}

/**
 * Retrieve component CSS from vault
 */
export async function getComponentCss(componentId: string): Promise<string | null> {
  const filePath = path.join(VAULT_ROOT, `${componentId}.css`);
  try {
    const css = await fs.readFile(filePath, 'utf-8');
    return css;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return null;
    }
    logger.error({ error, componentId }, 'Failed to read component CSS');
    throw error;
  }
}

/**
 * Delete component CSS from vault
 */
export async function deleteComponentCss(componentId: string): Promise<boolean> {
  const filePath = path.join(VAULT_ROOT, `${componentId}.css`);
  try {
    await fs.unlink(filePath);
    logger.info({ componentId }, 'Component CSS deleted from vault');
    return true;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return false;
    }
    logger.error({ error, componentId }, 'Failed to delete component CSS');
    throw error;
  }
}