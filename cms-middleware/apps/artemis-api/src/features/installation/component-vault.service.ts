// src/features/installation/component-vault.service.ts
import { storeComponent, getComponentCode, deleteComponent, componentExists } from '../../infrastructure/fs/vault.fs.js';
import { logger } from '../../config/logger.js';

export interface ComponentVaultService {
  store(componentId: string, code: string): Promise<void>;
  retrieve(componentId: string): Promise<string | null>;
  exists(componentId: string): Promise<boolean>;
  delete(componentId: string): Promise<boolean>;
}

class VaultService implements ComponentVaultService {
  async store(componentId: string, code: string): Promise<void> {
    logger.info({ componentId, codeLength: code.length }, '💾 Storing component in vault');
    await storeComponent(componentId, code);
    logger.info({ componentId }, '✅ Component stored successfully');
  }

  async retrieve(componentId: string): Promise<string | null> {
    logger.debug({ componentId }, '🔍 Retrieving component from vault');
    const code = await getComponentCode(componentId);
    if (code) {
      logger.debug({ componentId, codeLength: code.length }, '✅ Component retrieved from vault');
    } else {
      logger.warn({ componentId }, '❌ Component not found in vault');
    }
    return code;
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