// File: layout-enricher.ts
import 'server-only';
import { getArtemisComponentCode } from '../lib/api';
import {
  AnyCmsBlock,
  ArtemisSlotBlock,
  EnrichedArtemisSlotBlock,
  EnrichedCmsLayout
} from '../types';
import { logger } from '@/lib/logger';

// -------------------------
// Type guard اصلاح شده
// -------------------------
function isArtemisSlot(block: AnyCmsBlock): block is ArtemisSlotBlock {
  return block.type === 'blocks.artemis-block' || 
         (block as any).__component === 'blocks.artemis-block';
}

/**
 * Enriches Artemis blocks by fetching their source code and CSS.
 * Runs on the server only.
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

  // --------------------------------------------------------------
  // STEP 2 - Create promises for fetching each component
  // --------------------------------------------------------------
  const fetchPromises = artemisBlocks.map(async (block) => {
    const componentId = (block as any).data?.componentId || (block as any).componentId;
    if (!componentId) {
      logger.warn(`Artemis block missing componentId: ${JSON.stringify(block)}`);
      return { componentId: 'unknown', code: '', css: '', success: false };
    }
    
    try {
      // 🔥 getArtemisComponentCode now returns { code, css? }
      const result = await getArtemisComponentCode(componentId);
      return { 
        componentId, 
        code: typeof result === 'string' ? result : result.code,
        css: typeof result === 'string' ? undefined : result.css,
        success: true 
      };
    } catch (error) {
      logger.warn(`Failed fetching Artemis component '${componentId}': ${error}`);
      return { componentId, code: '', css: '', success: false };
    }
  });

  // --------------------------------------------------------------
  // STEP 3 - Wait for all promises with allSettled
  // --------------------------------------------------------------
  const results = await Promise.allSettled(fetchPromises);

  // --------------------------------------------------------------
  // STEP 4 - Build maps of componentId → code and css
  // --------------------------------------------------------------
  const codeMap = new Map<string, string>();
  const cssMap = new Map<string, string>();

  results.forEach((result) => {
    if (result.status === 'fulfilled' && result.value.success) {
      if (result.value.code) {
        codeMap.set(result.value.componentId, result.value.code);
      }
      if (result.value.css) {
        cssMap.set(result.value.componentId, result.value.css);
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

      if (fetchedCode) {
        return {
          id: (block as any).id,
          type: 'blocks.artemis-block',
          data: {
            componentId: componentId,
            props: props,
            initialCode: fetchedCode,
            initialCss: fetchedCss || undefined,   // 🔥 CSS if available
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