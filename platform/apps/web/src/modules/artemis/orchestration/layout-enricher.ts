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
  // هم type و هم __component را چک کن
  return block.type === 'blocks.artemis-block' || 
         (block as any).__component === 'blocks.artemis-block';
}

/**
 * Enriches Artemis blocks by fetching their source code.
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
    // نرمالیزه: componentId ممکن است در block.data.componentId یا مستقیماً block.componentId باشد
    const componentId = (block as any).data?.componentId || (block as any).componentId;
    if (!componentId) {
      logger.warn(`Artemis block missing componentId: ${JSON.stringify(block)}`);
      return { componentId: 'unknown', code: '', success: false };
    }
    
    try {
      const code = await getArtemisComponentCode(componentId);
      return { componentId, code, success: true };
    } catch (error) {
      logger.warn(`Failed fetching Artemis component '${componentId}': ${error}`);
      return { componentId, code: '', success: false };
    }
  });

  // --------------------------------------------------------------
  // STEP 3 - Wait for all promises with allSettled
  // --------------------------------------------------------------
  const results = await Promise.allSettled(fetchPromises);

  // --------------------------------------------------------------
  // STEP 4 - Build a map of componentId → code
  // --------------------------------------------------------------
  const codeMap = new Map<string, string>();

  results.forEach((result) => {
    if (result.status === 'fulfilled' && result.value.success && result.value.code) {
      codeMap.set(result.value.componentId, result.value.code);
    }
  });

  // --------------------------------------------------------------
  // STEP 5 - Produce the final enriched layout
  // --------------------------------------------------------------
  const enrichedLayout = layout.map((block) => {
    if (isArtemisSlot(block)) {
      // نرمالیزه کردن ساختار داده
      const componentId = (block as any).data?.componentId || (block as any).componentId;
      const props = (block as any).props || (block as any).data?.props || {};
      const fetchedCode = codeMap.get(componentId);

      if (fetchedCode) {
        // ساختار استاندارد شده را برگردان
        return {
          id: (block as any).id,
          type: 'blocks.artemis-block',
          data: {
            componentId: componentId,
            props: props,
            initialCode: fetchedCode,
          },
        } as EnrichedArtemisSlotBlock;
      } else {
        // اگر کد دریافت نشد، یک بلاک با خطا برگردان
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
    
    // Return block as-is if not Artemis block
    return block;
  });

  return enrichedLayout as EnrichedCmsLayout;
}