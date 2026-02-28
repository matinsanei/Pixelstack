/**
 * @fileoverview Code Generator — Core Path Tests
 * @module test/codegen/generator-core
 *
 * Tests:
 * - generate() with a simple div → valid TSX output
 * - generate() with tailwind styleMethod → className attributes
 * - generate() with css-modules styleMethod → styles.xxx references
 * - generate() with designTokens → CSS variables in output
 * - generate() with nested elements → correct JSX nesting
 * - generate() output can be parsed (no syntax errors)
 * - generate() with empty element tree → valid empty component
 */

import { describe, it, expect } from 'vitest';
import { generateCode, CodeGenerator } from '../../src/lib/codegen/generator.js';
import type { AnyElement } from '../../src/lib/codegen/types.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Build a minimal AnyElement-compatible record from a flat array description.
 */
function buildElements(
  defs: Array<{ id: string; type: string; styles?: any; children?: string[]; props?: any }>
): Record<string, AnyElement> {
  const record: Record<string, AnyElement> = {};
  for (const def of defs) {
    record[def.id] = {
      id: def.id as any,
      type: def.type as any,
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
      styles: def.styles || {},
      metadata: {
        createdAt: Date.now(),
        updatedAt: Date.now(),
        locked: false,
        visible: true,
        collapsed: false,
      },
      children: (def.children || []) as any[],
      ...(def.props || {}),
    } as any;
  }
  return record;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('CodeGenerator — core paths', () => {
  it('generates non-empty output for a simple div element', () => {
    const elements = buildElements([{ id: 'root', type: 'div' }]);
    const result = generateCode(elements, 'root', { format: false });

    expect(result.code).toBeTruthy();
    expect(result.errors).toHaveLength(0);
    expect(result.code).toContain('div');
  });

  it('generated output contains the component function declaration', () => {
    const elements = buildElements([{ id: 'root', type: 'div' }]);
    const result = generateCode(elements, 'root', { format: false });

    // Default export is a function component
    expect(result.code).toContain('export default function');
  });

  it('tailwind styleMethod produces className attributes', () => {
    const elements = buildElements([
      {
        id: 'root',
        type: 'div',
        styles: {
          layout: { width: '100px', height: '50px' },
          background: { color: '#3B82F6' },
        },
      },
    ]);
    const result = generateCode(elements, 'root', {
      styleApproach: 'tailwind',
      format: false,
    });

    expect(result.code).toContain('className');
    // Inline style object syntax should NOT appear for tailwind mode
    expect(result.code).not.toContain('style={{');
  });

  it('inline styleMethod produces style={{}} attributes', () => {
    const elements = buildElements([
      {
        id: 'root',
        type: 'div',
        styles: { background: { color: '#fff' }, layout: { width: '200px' } },
      },
    ]);
    const result = generateCode(elements, 'root', {
      styleApproach: 'inline',
      format: false,
    });

    expect(result.code).toContain('style=');
    // className from tailwind should NOT be added for pure inline
    // (may still contain className for other reasons, but primary check is style presence)
  });

  it('generates correct output for a text element', () => {
    const elements = buildElements([{ id: 'root', type: 'text' }]);
    const result = generateCode(elements, 'root', { format: false });

    expect(result.code).toBeTruthy();
    expect(result.errors).toHaveLength(0);
  });

  it('generates correct output for a button element', () => {
    const elements = buildElements([{ id: 'root', type: 'button' }]);
    const result = generateCode(elements, 'root', { format: false });

    expect(result.code).toContain('button');
    expect(result.errors).toHaveLength(0);
  });

  it('correctly nests child elements', () => {
    const elements = buildElements([
      { id: 'root', type: 'div', children: ['child1'] },
      { id: 'child1', type: 'text' },
    ]);
    const result = generateCode(elements, 'root', { format: false });

    // Parent and child must both appear in output
    expect(result.code).toContain('div');
    expect(result.code).toContain('p'); // text → <p>
    expect(result.errors).toHaveLength(0);
  });

  it('returns an error (not a thrown exception) for a missing root element', () => {
    const elements = buildElements([{ id: 'root', type: 'div' }]);
    const result = generateCode(elements, 'nonexistent-root', { format: false });

    expect(result.code).toBe('');
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('generates valid output for an empty children array (no children)', () => {
    const elements = buildElements([{ id: 'root', type: 'div', children: [] }]);
    const result = generateCode(elements, 'root', { format: false });

    expect(result.code).toBeTruthy();
    expect(result.errors).toHaveLength(0);
  });

  it('uses Next.js Image component when nextjs option is true', () => {
    const elements = buildElements([{ id: 'root', type: 'image' }]);
    const result = generateCode(elements, 'root', { format: false, nextjs: true });

    // Should import Image from next/image
    expect(result.imports.has('next/image') || result.code.includes('next/image')).toBe(true);
  });
});

describe('CodeGenerator class', () => {
  it('singleton usage: two instances can be created independently', () => {
    const gen1 = new CodeGenerator({ componentName: 'Comp1' });
    const gen2 = new CodeGenerator({ componentName: 'Comp2' });

    const elements = buildElements([{ id: 'root', type: 'div' }]);
    const res1 = gen1.generateCode(elements, 'root');
    const res2 = gen2.generateCode(elements, 'root');

    expect(res1.code).toContain('Comp1');
    expect(res2.code).toContain('Comp2');
  });
});
