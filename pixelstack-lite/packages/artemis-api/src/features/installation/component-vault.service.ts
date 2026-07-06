// src/features/installation/component-vault.service.ts
import {
  storeComponent,
  getComponentCode,
  deleteComponent,
  componentExists,
  storeComponentCss,
  getComponentCss,
  storeComponentManifest,
  getComponentManifest,
} from '../../infrastructure/fs/vault.fs.js';
import { logger } from '../../config/logger.js';
import { DependencyManifest } from './manifest.types.js';

export interface ComponentVaultPayload {
  code: string;
  css?: string;
  manifest?: DependencyManifest;
}

export interface ComponentVaultService {
  store(componentId: string, code: string, css?: string, manifest?: DependencyManifest): Promise<void>;
  retrieve(componentId: string): Promise<ComponentVaultPayload | null>;
  exists(componentId: string): Promise<boolean>;
  delete(componentId: string): Promise<boolean>;
}

class VaultService implements ComponentVaultService {
  async store(componentId: string, code: string, css?: string, manifest?: DependencyManifest): Promise<void> {
    logger.info(
      { componentId, codeLength: code.length, hasCSS: !!css, hasManifest: !!manifest },
      '💾 Storing component in vault'
    );
    await storeComponent(componentId, code);
    if (css) {
      await storeComponentCss(componentId, css);
    }
    if (manifest) {
      await storeComponentManifest(componentId, manifest);
    }
    logger.info({ componentId, hasCSS: !!css, hasManifest: !!manifest }, '✅ Component stored successfully');
  }

  async retrieve(componentId: string): Promise<ComponentVaultPayload | null> {
    logger.debug({ componentId }, '🔍 Retrieving component from vault');
    const code = await getComponentCode(componentId);
    if (!code) {
      logger.warn({ componentId }, '❌ Component not found in vault');
      return null;
    }
    const css = await getComponentCss(componentId);
    const manifest = await getComponentManifest(componentId);
    logger.debug(
      { componentId, codeLength: code.length, hasCSS: !!css, hasManifest: !!manifest },
      '✅ Component retrieved from vault'
    );
    return { code, css: css || undefined, manifest: manifest || undefined };
  }

  async exists(componentId: string): Promise<boolean> {
    const exists = await componentExists(componentId);
    logger.debug({ componentId, exists }, 'Component exists check');
    return exists;
  }

  async delete(componentId: string): Promise<boolean> {
    logger.info({ componentId }, '🗑️ Deleting component from vault');
    const deleted = await deleteComponent(componentId);
    if (deleted) {
      logger.info({ componentId }, '✅ Component deleted successfully');
    } else {
      logger.warn({ componentId }, '❌ Component not found for deletion');
    }
    return deleted;
  }
}

export const componentVaultService = new VaultService();