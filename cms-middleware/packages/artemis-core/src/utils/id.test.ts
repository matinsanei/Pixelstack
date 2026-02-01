/**
 * @file id.test.ts
 * @description Unit tests for UUID v7 implementation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateId,
  extractTimestamp,
  isValidId,
  compareIds,
  getShortId,
  generateBatch,
  _resetSequence,
} from './id';

describe('UUID v7 - generateId', () => {
  beforeEach(() => {
    _resetSequence();
  });

  it('should generate valid UUID v7 format', () => {
    const id = generateId();
    expect(isValidId(id)).toBe(true);
  });

  it('should generate UUID with prefix', () => {
    const id = generateId('div');
    expect(id).toMatch(/^div_[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(isValidId(id)).toBe(true);
  });

  it('should generate UUID without prefix', () => {
    const id = generateId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it('should have version 7 in correct position', () => {
    const id = generateId();
    const uuid = id.includes('_') ? id.split('_')[1] : id;
    const versionChar = uuid.charAt(14); // Position of version nibble
    expect(versionChar).toBe('7');
  });

  it('should have correct variant bits', () => {
    const id = generateId();
    const uuid = id.includes('_') ? id.split('_')[1] : id;
    const variantChar = uuid.charAt(19); // Position of variant nibble
    expect(['8', '9', 'a', 'b']).toContain(variantChar.toLowerCase());
  });

  it('should generate unique IDs', () => {
    const ids = new Set();
    for (let i = 0; i < 1000; i++) {
      ids.add(generateId());
    }
    expect(ids.size).toBe(1000);
  });
});

describe('UUID v7 - extractTimestamp', () => {
  it('should extract timestamp from ID', () => {
    const before = Date.now();
    const id = generateId();
    const after = Date.now();
    
    const timestamp = extractTimestamp(id);
    expect(timestamp).toBeGreaterThanOrEqual(before);
    expect(timestamp).toBeLessThanOrEqual(after);
  });

  it('should extract timestamp from ID with prefix', () => {
    const before = Date.now();
    const id = generateId('div');
    const after = Date.now();
    
    const timestamp = extractTimestamp(id);
    expect(timestamp).toBeGreaterThanOrEqual(before);
    expect(timestamp).toBeLessThanOrEqual(after);
  });

  it('should return null for invalid ID', () => {
    const timestamp = extractTimestamp('invalid-id' as any);
    expect(timestamp).toBeNull();
  });

  it('should return null for malformed UUID', () => {
    const timestamp = extractTimestamp('abc123' as any);
    expect(timestamp).toBeNull();
  });
});

describe('UUID v7 - isValidId', () => {
  it('should validate correct UUID v7', () => {
    const id = generateId();
    expect(isValidId(id)).toBe(true);
  });

  it('should validate UUID v7 with prefix', () => {
    const id = generateId('test');
    expect(isValidId(id)).toBe(true);
  });

  it('should reject invalid format', () => {
    expect(isValidId('invalid')).toBe(false);
    expect(isValidId('123-456-789')).toBe(false);
    expect(isValidId('')).toBe(false);
  });

  it('should reject UUID with wrong version', () => {
    // UUID v4 (version 4 instead of 7)
    expect(isValidId('550e8400-e29b-41d4-a716-446655440000')).toBe(false);
  });

  it('should reject UUID with wrong variant', () => {
    // Wrong variant bits
    expect(isValidId('01936d9a-7c3e-7000-0000-123456789abc')).toBe(false);
  });
});

describe('UUID v7 - compareIds', () => {
  beforeEach(() => {
    _resetSequence();
  });

  it('should compare IDs chronologically', () => {
    const id1 = generateId();
    const id2 = generateId();
    const id3 = generateId();
    
    expect(compareIds(id1, id2)).toBe(-1);
    expect(compareIds(id2, id3)).toBe(-1);
    expect(compareIds(id3, id1)).toBe(1);
  });

  it('should return 0 for same ID', () => {
    const id = generateId();
    expect(compareIds(id, id)).toBe(0);
  });

  it('should handle IDs with prefixes', () => {
    const id1 = generateId('div');
    const id2 = generateId('btn');
    
    expect(compareIds(id1, id2)).toBe(-1);
  });

  it('should sort array of IDs', () => {
    const ids = [
      generateId(),
      generateId(),
      generateId(),
      generateId(),
      generateId(),
    ];
    
    const shuffled = [...ids].sort(() => Math.random() - 0.5);
    const sorted = shuffled.sort(compareIds);
    
    expect(sorted).toEqual(ids);
  });
});

describe('UUID v7 - getShortId', () => {
  it('should return first 8 chars for ID without prefix', () => {
    const id = generateId();
    const short = getShortId(id);
    expect(short).toBe(id.slice(0, 8));
    expect(short.length).toBe(8);
  });

  it('should return prefix + first 8 chars for ID with prefix', () => {
    const id = generateId('div');
    const short = getShortId(id);
    expect(short).toMatch(/^div_[0-9a-f]{8}$/i);
  });
});

describe('UUID v7 - generateBatch', () => {
  beforeEach(() => {
    _resetSequence();
  });

  it('should generate batch of IDs', () => {
    const ids = generateBatch(10);
    expect(ids.length).toBe(10);
  });

  it('should generate batch with prefix', () => {
    const ids = generateBatch(5, 'test');
    expect(ids.length).toBe(5);
    ids.forEach((id: string) => {
      expect(id).toMatch(/^test_/);
      expect(isValidId(id)).toBe(true);
    });
  });

  it('should guarantee monotonic ordering', () => {
    const ids = generateBatch(100);
    
    for (let i = 1; i < ids.length; i++) {
      expect(compareIds(ids[i - 1], ids[i])).toBe(-1);
    }
  });

  it('should handle large batches', () => {
    const ids = generateBatch(1000);
    expect(ids.length).toBe(1000);
    
    // Check uniqueness
    const unique = new Set(ids);
    expect(unique.size).toBe(1000);
    
    // Check monotonic
    for (let i = 1; i < ids.length; i++) {
      expect(compareIds(ids[i - 1], ids[i])).toBe(-1);
    }
  });
});

describe('UUID v7 - Monotonic Guarantees', () => {
  beforeEach(() => {
    _resetSequence();
  });

  it('should handle rapid generation within same millisecond', () => {
    const ids: any[] = [];
    const startTime = Date.now();
    
    // Generate as many as possible in ~1ms
    while (Date.now() === startTime && ids.length < 100) {
      ids.push(generateId());
    }
    
    // All should be unique and monotonic
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
    
    for (let i = 1; i < ids.length; i++) {
      expect(compareIds(ids[i - 1], ids[i])).toBe(-1);
    }
  });

  it('should maintain order across millisecond boundaries', () => {
    const ids: any[] = [];
    const startTime = Date.now();
    
    // Generate across multiple milliseconds
    while (Date.now() - startTime < 10) {
      ids.push(generateId());
    }
    
    expect(ids.length).toBeGreaterThan(0);
    
    // Check all are monotonic
    for (let i = 1; i < ids.length; i++) {
      expect(compareIds(ids[i - 1], ids[i])).toBe(-1);
    }
  });
});

describe('UUID v7 - Edge Cases', () => {
  it('should handle different prefix types', () => {
    const prefixes = ['div', 'button', 'text', 'img', 'section', 'header'];
    const ids = prefixes.map(p => generateId(p));
    
    ids.forEach((id, i) => {
      expect(id).toMatch(new RegExp(`^${prefixes[i]}_`));
      expect(isValidId(id)).toBe(true);
    });
  });

  it('should handle empty string prefix', () => {
    const id = generateId('');
    expect(isValidId(id)).toBe(true);
  });

  it('should handle special characters in extraction', () => {
    const id = generateId('test-component_123');
    const timestamp = extractTimestamp(id);
    expect(timestamp).not.toBeNull();
    expect(timestamp).toBeGreaterThan(0);
  });
});
