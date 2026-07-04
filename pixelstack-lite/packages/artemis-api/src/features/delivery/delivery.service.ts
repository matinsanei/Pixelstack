import { componentVaultService } from '../installation/component-vault.service.js';
import { logger } from '../../config/logger.js';

export interface ComponentPayload {
  code: string;
  css?: string;
  props?: Record<string, any>;
}

export async function getComponentPayload(
  componentId: string,
  referenceId?: string,
): Promise<ComponentPayload | null> {
  logger.info({ componentId, referenceId }, 'Getting component payload');

  const vaultData = await componentVaultService.retrieve(componentId);
  if (!vaultData) {
    logger.warn({ componentId }, 'Component not found in vault');
    return null;
  }

  const { code, css } = vaultData;
  const props: Record<string, any> = {};

  return { code, css: css || undefined, props };
}
