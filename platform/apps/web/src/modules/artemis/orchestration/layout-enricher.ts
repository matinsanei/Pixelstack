// File: layout-enricher.ts
import 'server-only';
import { getArtemisComponentCode } from '../lib/api';
import {
  AnyCmsBlock,
  ArtemisSlotBlock,
  EnrichedBlock,
  EnrichedArtemisSlotBlock,
  EnrichedCmsLayout
} from '../types';
import { logger } from '@/lib/logger';

// -------------------------
// Type guard
// -------------------------
function isArtemisSlot(block: AnyCmsBlock): block is ArtemisSlotBlock {
  return block.type === 'blocks.artemis-block';
}

/**
 * Enriches Artemis blocks by fetching their source code.
 * Runs on the server only.
 */
export async function enrichLayoutWithArtemisCode(
  layout: AnyCmsBlock[]
): Promise<EnrichedCmsLayout> {

  // --------------------------------------------------------------
  // STEP 1 - Create real promises (do NOT wrap them into objects)
  // --------------------------------------------------------------
  const artemisBlocks = layout.filter(isArtemisSlot);

  if (artemisBlocks.length === 0) {
    return layout;
  }

  const fetchPromises = artemisBlocks.map(async (block) => {
    // Real async operation
    const code = await getArtemisComponentCode(block.data.componentId);
    return {
      componentId: block.data.componentId,
      code,
    };
  });

  // --------------------------------------------------------------
  // STEP 2 - allSettled: reliable, type-safe handling
  // --------------------------------------------------------------
  const results = await Promise.allSettled(fetchPromises);

  // --------------------------------------------------------------
  // STEP 3 - Build a map of componentId → code
  // --------------------------------------------------------------
  const codeMap = new Map<string, string>();

  results.forEach((result, index) => {
    const block = artemisBlocks[index]; // original block reference for logging

    if (result.status === 'fulfilled') {
      codeMap.set(result.value.componentId, result.value.code);
    } else {
      // Standardized safe error logging
      logger.warn(
        `Failed fetching Artemis component '${block.data.componentId}'. Reason: ${String(result.reason)}`
      );
    }
  });

  // --------------------------------------------------------------
  // STEP 4 - Produce the final enriched layout
  // --------------------------------------------------------------
  const enrichedLayout: EnrichedCmsLayout = layout.map((block) => {
    if (isArtemisSlot(block)) {
      const componentId = block.data.componentId;
      const fetchedCode = codeMap.get(componentId);

      if (fetchedCode) {
        const enriched: EnrichedArtemisSlotBlock = {
          ...block,
          data: {
            ...block.data,
            initialCode: fetchedCode, // must go inside data
          },
        };

        return enriched;
      }
    }

    // Return block as-is if not enriched
    return block;
  });

  return enrichedLayout;
}
