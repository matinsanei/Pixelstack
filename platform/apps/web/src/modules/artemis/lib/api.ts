// File: src/modules/artemis/lib/api.ts
import 'server-only';
import { logger } from '@/lib/logger';
import { getArtemisApiKey } from './api-key-runtime';

/**
 * Fetches the source code (and optional CSS) of a dynamic Artemis component.
 * Returns an object with `code` and optionally `css`.
 */
export async function getArtemisComponentCode(
  componentId: string,
  // Phase-1 multi-tenancy: namespaced vault lookup (`<shop>--<id>` first,
  // global fallback). Undefined = global library (legacy behavior).
  shopId?: string,
): Promise<{ code: string; css?: string }> {
  const trimmedId = componentId.trim();
  if (!trimmedId || trimmedId === '.' || trimmedId === '..' || trimmedId.includes('/') || trimmedId.includes('\\')) {
    throw new Error(`Invalid Artemis componentId: '${componentId}'`);
  }
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const shopParam = shopId ? `?shop=${encodeURIComponent(shopId)}` : '';
  const endpoint = `${artemisApiUrl}/api/publish/component/${encodeURIComponent(trimmedId)}${shopParam}`;

  logger.log(`[Artemis API] Fetching component ${componentId} from ${endpoint}`);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', 'x-api-key': getArtemisApiKey() },
        cache: 'no-store',
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      const errorBody = await response.text();
      logger.error(
        `Failed to fetch Artemis component '${componentId}'. Status: ${response.status}. Body: ${errorBody}`
      );
      throw new Error(`Failed to fetch Artemis component code. Status: ${response.status}`);
    }

    const data = await response.json();

    if (typeof data.code !== 'string' || !data.code.trim()) {
      logger.error(`Invalid component data for '${componentId}':`, data);
      throw new Error('Invalid component data structure – expected { code: string }');
    }

    logger.log(
      `[Artemis API] Successfully fetched ${componentId} (code: ${data.code.length} bytes, css: ${data.css ? data.css.length + ' bytes' : 'none'})`
    );

    return { code: data.code, css: data.css || undefined };
  } catch (error) {
    logger.error(`Failed to fetch component '${componentId}' from Artemis Vault:`, error);
    throw error;
  }
}
