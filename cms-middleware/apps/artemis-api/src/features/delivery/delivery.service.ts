// src/features/delivery/delivery.service.ts
import { componentVaultService } from '../installation/component-vault.service.js';
import { pluginRegistry } from '../../services/plugin-registry.service.js';
import { logger } from '../../config/logger.js';
import { DependencyManifest } from '../installation/manifest.types.js';

export interface ComponentPayload {
  code: string;
  css?: string;
  props?: Record<string, any>;
  manifest?: DependencyManifest;
}

/** Allowlisted shop namespace for vault keys (fs-safe). Garbage → undefined. */
export function sanitizeShopId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64);
  return cleaned || undefined;
}

/**
 * Retrieve the full component payload (code + optional CSS + dynamic props)
 * for a given componentId.
 *
 * Multi-tenancy: when shopId is given, `<shopId>--<componentId>` wins and the
 * bare global componentId is the fallback. Shops therefore share the global
 * library by default and override per-shop by publishing a namespaced id.
 */
export async function getComponentPayload(
  componentId: string,
  referenceId?: string,
  shopId?: string,
): Promise<ComponentPayload | null> {
  logger.info({ componentId, referenceId, shopId }, '🔍 Getting component payload (full)');

  // 1. دریافت کد، CSS و مانیفست از vault (namespaced اول، سراسری fallback)
  const shop = sanitizeShopId(shopId);
  let vaultData = shop
    ? await componentVaultService.retrieve(`${shop}--${componentId}`)
    : null;
  if (!vaultData) {
    vaultData = await componentVaultService.retrieve(componentId);
  }
  if (!vaultData) {
    logger.warn({ componentId, shopId }, '❌ Component not found in vault');
    return null;
  }

  const { code, css, manifest } = vaultData;

  let props: Record<string, any> = {};

  // 2. (اختیاری) دریافت props داینامیک
  if (referenceId) {
    try {
      const pluginEntry = await pluginRegistry.getPlugin(componentId);
      const dataEndpoint = pluginEntry?.manifest?.dataEndpoint;

      if (dataEndpoint) {
        const baseUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
        const endpoint = dataEndpoint.startsWith('http')
          ? dataEndpoint
          : `${baseUrl}${dataEndpoint}`;
        const url = `${endpoint}${endpoint.includes('?') ? '&' : '?'}referenceId=${encodeURIComponent(referenceId)}`;

        logger.debug({ url }, 'Fetching dynamic props');
        const response = await fetch(url);

        if (response.ok) {
          const data = await response.json();
          props = data.props || data;
          logger.info(
            { componentId, referenceId, propsKeys: Object.keys(props) },
            '✅ Dynamic props fetched',
          );
        } else {
          logger.warn(
            { componentId, referenceId, status: response.status },
            '⚠️ Failed to fetch dynamic props',
          );
        }
      } else {
        logger.debug({ componentId }, 'ℹ️ No dataEndpoint defined, returning empty props');
      }
    } catch (error: any) {
      logger.error({ error, componentId, referenceId }, '❌ Error fetching dynamic props');
    }
  }

  return { code, css, props, manifest };
}