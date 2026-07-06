// src/features/ab-testing/variant-selector.ts
import { createHash } from 'crypto';

/**
 * Deterministic hash-based variant selection using FNV-1a
 */
function fnv1aHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return hash >>> 0;
}

/**
 * Select variant A or B based on visitorId and projectId
 * Returns 'A' or 'B'
 */
export function selectVariant(visitorId: string, projectId: string): 'A' | 'B' {
  const combined = `${projectId}:${visitorId}`;
  const hash = fnv1aHash(combined);
  return hash % 2 === 0 ? 'A' : 'B';
}