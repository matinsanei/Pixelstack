// File: layout-enricher.ts
import 'server-only';
import { getArtemisComponentCode } from '../lib/api';
import { getArtemisApiKey } from '../lib/api-key-runtime';
import {
  AnyCmsBlock,
  ArtemisSlotBlock,
  EnrichedArtemisSlotBlock,
  EnrichedCmsLayout
} from '../types';
import { logger } from '@/lib/logger';

// -------------------------
// Type guard
// -------------------------
function isArtemisSlot(block: AnyCmsBlock): block is ArtemisSlotBlock {
  return block.type === 'blocks.artemis-block' || 
         (block as any).__component === 'blocks.artemis-block';
}

async function getArtemisManifest(
  componentId: string,
  shopId?: string,
): Promise<Record<string, any> | null> {
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
  const shopParam = shopId ? `?shop=${encodeURIComponent(shopId)}` : '';
  const endpoint = `${artemisApiUrl}/api/manifest/${encodeURIComponent(componentId)}${shopParam}`;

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
      logger.warn(`No manifest for '${componentId}' (status ${response.status})`);
      return null;
    }

    return await response.json();
  } catch (error: any) {
    logger.warn(`Manifest fetch failed for '${componentId}': ${error.message}`);
    return null;
  }
}

/**
 * Enriches Artemis blocks by fetching their source code, CSS, and manifest.
 * Runs on the server only — client receives everything pre-loaded.
 *
 * Phase-1 multi-tenancy: the shop is read from request headers (stamped by
 * the edge proxy) and forwarded to Artemis, which serves `<shop>--<id>`
 * overrides with global fallback. Callers pass nothing — zero page edits.
 */
export async function enrichLayoutWithArtemisCode(
  layout: AnyCmsBlock[]
): Promise<EnrichedCmsLayout> {

  // --------------------------------------------------------------
  // STEP 1 - Find all Artemis blocks
  // --------------------------------------------------------------
  const artemisBlocks = layout.filter(isArtemisSlot);

  if (artemisBlocks.length === 0) {
    return layout as EnrichedCmsLayout;
  }

  let shopId: string | undefined;
  try {
    const { headers } = await import('next/headers');
    shopId = (await headers()).get('x-shop-id') || undefined;
  } catch {
    // Outside request scope → global library (legacy behavior).
  }

  // --------------------------------------------------------------
  // STEP 2 - Create promises for fetching each component + manifest
  // --------------------------------------------------------------
  const fetchPromises = artemisBlocks.map(async (block) => {
    const componentId = (block as any).data?.componentId || (block as any).componentId;
    if (!componentId) {
      logger.warn(`Artemis block missing componentId: ${JSON.stringify(block)}`);
      return { componentId: 'unknown', code: '', css: '', manifest: null, success: false };
    }

    try {
      const [codeResult, manifest] = await Promise.all([
        getArtemisComponentCode(componentId, shopId),
        getArtemisManifest(componentId, shopId),
      ]);

      return { 
        componentId, 
        code: typeof codeResult === 'string' ? codeResult : codeResult.code,
        css: typeof codeResult === 'string' ? undefined : codeResult.css,
        manifest,
        success: true 
      };
    } catch (error) {
      logger.warn(`Failed fetching Artemis component '${componentId}': ${error}`);
      return { componentId, code: '', css: '', manifest: null, success: false };
    }
  });

  // --------------------------------------------------------------
  // STEP 3 - Wait for all promises with allSettled
  // --------------------------------------------------------------
  const results = await Promise.allSettled(fetchPromises);

  // --------------------------------------------------------------
  // STEP 4 - Build maps of componentId → code, css, manifest
  // --------------------------------------------------------------
  const codeMap = new Map<string, string>();
  const cssMap = new Map<string, string>();
  const manifestMap = new Map<string, Record<string, any>>();

  results.forEach((result) => {
    if (result.status === 'fulfilled' && result.value.success) {
      if (result.value.code) {
        codeMap.set(result.value.componentId, result.value.code);
      }
      if (result.value.css) {
        cssMap.set(result.value.componentId, result.value.css);
      }
      if (result.value.manifest) {
        manifestMap.set(result.value.componentId, result.value.manifest);
      }
    }
  });

  // --------------------------------------------------------------
  // STEP 5 - Produce the final enriched layout
  // --------------------------------------------------------------
  const enrichedLayout = layout.map((block) => {
    if (isArtemisSlot(block)) {
      const componentId = (block as any).data?.componentId || (block as any).componentId;
      const props = (block as any).props || (block as any).data?.props || {};
      const fetchedCode = codeMap.get(componentId);
      const fetchedCss = cssMap.get(componentId);
      const fetchedManifest = manifestMap.get(componentId);

      if (fetchedCode) {
        return {
          id: (block as any).id,
          type: 'blocks.artemis-block',
          data: {
            componentId: componentId,
            props: props,
            initialCode: fetchedCode,
            initialCss: fetchedCss || undefined,
            manifest: fetchedManifest || undefined,
          },
        } as EnrichedArtemisSlotBlock;
      } else {
        return {
          id: (block as any).id,
          type: 'blocks.artemis-block',
          data: {
            componentId: componentId,
            props: props,
            initialCode: '',
            error: `Failed to load component: ${componentId}`,
          },
        } as EnrichedArtemisSlotBlock;
      }
    }
    
    return block;
  });

  return enrichedLayout as EnrichedCmsLayout;
}
