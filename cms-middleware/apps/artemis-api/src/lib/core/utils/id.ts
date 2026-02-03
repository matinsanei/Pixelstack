/**
 * @file id.ts
 * @description Time-sortable UUID v7 for elements
 * @requirements
 * - Monotonic increasing
 * - No collisions
 * - Human readable prefix optional
 */

import type { ElementId } from '../types';

/**
 * Generate cryptographically secure random bytes
 */
function getRandomBytes(length: number): Uint8Array {
  // Browser or modern environment
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    return crypto.getRandomValues(new Uint8Array(length));
  }
  
  // Fallback: Simple PRNG (not cryptographically secure, but works)
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

/**
 * Convert bytes to hex string
 */
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * State for monotonic counter
 */
let lastTimestamp = 0;
let sequenceCounter = 0;

/**
 * Generate UUID v7
 * Format: xxxxxxxx-xxxx-7xxx-yxxx-xxxxxxxxxxxx
 * - 48 bits: Unix timestamp in milliseconds
 * - 4 bits: Version (0111 = 7)
 * - 12 bits: Random data
 * - 2 bits: Variant (10)
 * - 62 bits: Random data + sequence counter
 */
function generateUUIDv7(): string {
  // Get current timestamp in milliseconds
  let timestamp = Date.now();
  
  // Ensure monotonic increasing
  if (timestamp <= lastTimestamp) {
    sequenceCounter++;
    // If we've exhausted sequence space, wait for next millisecond
    if (sequenceCounter > 0xFFF) {
      timestamp = lastTimestamp + 1;
      while (Date.now() < timestamp) {
        // Busy wait (should be very rare)
      }
      sequenceCounter = 0;
    }
  } else {
    sequenceCounter = 0;
  }
  
  lastTimestamp = timestamp;
  
  // Create byte array for UUID (16 bytes)
  const bytes = new Uint8Array(16);
  
  // Timestamp (48 bits = 6 bytes) - Big Endian
  bytes[0] = (timestamp / 0x10000000000) & 0xFF;
  bytes[1] = (timestamp / 0x100000000) & 0xFF;
  bytes[2] = (timestamp / 0x1000000) & 0xFF;
  bytes[3] = (timestamp / 0x10000) & 0xFF;
  bytes[4] = (timestamp / 0x100) & 0xFF;
  bytes[5] = timestamp & 0xFF;
  
  // Version + Sequence (16 bits = 2 bytes)
  // Version 7 in high 4 bits: 0111xxxx
  // Sequence counter in low 12 bits
  bytes[6] = 0x70 | ((sequenceCounter >> 8) & 0x0F);
  bytes[7] = sequenceCounter & 0xFF;
  
  // Variant + Random (64 bits = 8 bytes)
  // Variant 10 in high 2 bits: 10xxxxxx
  const randomBytes = getRandomBytes(8);
  if (randomBytes[0] !== undefined) {
    bytes[8] = 0x80 | (randomBytes[0] & 0x3F);
  }
  for (let i = 1; i < 8; i++) {
    const randomByte = randomBytes[i];
    if (randomByte !== undefined) {
      bytes[9 + i] = randomByte;
    }
  }
  
  // Convert to UUID string format
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Generate element ID with optional human-readable prefix
 * @param prefix Optional prefix for human readability (e.g., 'div', 'text', 'img')
 * @returns Branded ElementId
 * 
 * @example
 * generateId() // '01936d9a-7c3e-7000-8000-123456789abc'
 * generateId('div') // 'div_01936d9a-7c3e-7000-8000-123456789abc'
 * generateId('btn') // 'btn_01936d9a-7c3e-7000-8000-123456789abc'
 */
export function generateId(prefix?: string): ElementId {
  const uuid = generateUUIDv7();
  const id = prefix ? `${prefix}_${uuid}` : uuid;
  return id as ElementId;
}

/**
 * Extract timestamp from UUID v7
 * @param id Element ID (can have prefix)
 * @returns Unix timestamp in milliseconds, or null if invalid
 * 
 * @example
 * const id = generateId();
 * const timestamp = extractTimestamp(id);
 * console.log(new Date(timestamp)); // Shows when ID was created
 */
export function extractTimestamp(id: ElementId): number | null {
  try {
    // Remove prefix if present - find last underscore
    let uuid: string = id;
    const lastUnderscore = id.lastIndexOf('_');
    if (lastUnderscore !== -1) {
      uuid = id.substring(lastUnderscore + 1);
    }
    
    // Parse UUID
    const hex = uuid.replace(/-/g, '');
    if (hex.length !== 32) return null;
    
    // Extract first 48 bits (12 hex chars) = 6 bytes
    const timestampHex = hex.slice(0, 12);
    const timestamp = parseInt(timestampHex, 16);
    
    return timestamp;
  } catch {
    return null;
  }
}

/**
 * Validate if a string is a valid Element ID
 * @param id String to validate
 * @returns True if valid UUID v7 format (with or without prefix)
 * 
 * @example
 * isValidId('01936d9a-7c3e-7000-8000-123456789abc') // true
 * isValidId('div_01936d9a-7c3e-7000-8000-123456789abc') // true
 * isValidId('invalid') // false
 */
export function isValidId(id: string): id is ElementId {
  try {
    // Remove prefix if present - find last underscore
    let uuid = id;
    const lastUnderscore = id.lastIndexOf('_');
    if (lastUnderscore !== -1) {
      uuid = id.substring(lastUnderscore + 1);
    }
    
    // Check format: xxxxxxxx-xxxx-7xxx-xxxx-xxxxxxxxxxxx
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  } catch {
    return false;
  }
}

/**
 * Compare two Element IDs chronologically
 * @returns -1 if a < b, 0 if a === b, 1 if a > b
 * 
 * @example
 * const ids = [generateId(), generateId(), generateId()];
 * ids.sort(compareIds); // Sorts by creation time
 */
export function compareIds(a: ElementId, b: ElementId): -1 | 0 | 1 {
  // Extract UUIDs without prefix
  let uuidA: string = a;
  let uuidB: string = b;
  
  const lastUnderscoreA = a.lastIndexOf('_');
  if (lastUnderscoreA !== -1) {
    uuidA = a.substring(lastUnderscoreA + 1);
  }
  
  const lastUnderscoreB = b.lastIndexOf('_');
  if (lastUnderscoreB !== -1) {
    uuidB = b.substring(lastUnderscoreB + 1);
  }
  
  // Compare UUIDs lexicographically (since timestamp is first)
  if (uuidA < uuidB) return -1;
  if (uuidA > uuidB) return 1;
  return 0;
}

/**
 * Generate short ID for display purposes
 * Takes first 8 chars of UUID (timestamp prefix)
 * @param id Element ID
 * @returns Short display ID
 * 
 * @example
 * const id = generateId('div');
 * getShortId(id); // 'div_01936d9a'
 */
export function getShortId(id: ElementId): string {
  const lastUnderscore = id.lastIndexOf('_');
  if (lastUnderscore !== -1) {
    const prefix = id.substring(0, lastUnderscore);
    const uuid = id.substring(lastUnderscore + 1);
    return `${prefix}_${uuid.slice(0, 8)}`;
  }
  return id.slice(0, 8);
}

/**
 * Batch generate multiple IDs
 * Guarantees monotonic ordering even within same millisecond
 * @param count Number of IDs to generate
 * @param prefix Optional prefix
 * @returns Array of Element IDs in chronological order
 * 
 * @example
 * const ids = generateBatch(100, 'div');
 * // ids[0] < ids[1] < ids[2] ... < ids[99]
 */
export function generateBatch(count: number, prefix?: string): ElementId[] {
  const ids: ElementId[] = [];
  for (let i = 0; i < count; i++) {
    ids.push(generateId(prefix));
  }
  return ids;
}

/**
 * Reset sequence counter (for testing purposes)
 * @internal
 */
export function _resetSequence(): void {
  lastTimestamp = 0;
  sequenceCounter = 0;
}
