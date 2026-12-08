/**
 * Feed CMS unit tests — pure logic only, no database required.
 */
import { describe, expect, it } from 'vitest';
import {
  buildAiManifest,
  rebalancePositions,
  reorderPosition,
  validateDraftStack,
  validatePluginSchema,
  validatePropsAgainstSchema,
  type FeedPlugin,
  type FeedPluginSchema,
} from './feed-cms.service.js';

const pollSchema: FeedPluginSchema = {
  properties: {
    question: { type: 'text', required: true, maxLength: 140 },
    options: { type: 'text', maxLength: 40 },
    multi: { type: 'boolean' },
    days: { type: 'number', min: 1, max: 30 },
    theme: { type: 'enum', options: ['dark', 'brand'] },
    cover: { type: 'image' },
    product: { type: 'product' },
  },
  required: ['question'],
};

function plugin(over: Partial<FeedPlugin>): FeedPlugin {
  return {
    slug: 'x',
    name: 'X',
    description: '',
    status: 'published',
    position: 1024,
    component_id: 'x',
    schema: { properties: {} },
    peek: { fields: [] },
    live_version: 1,
    owner: 'admin',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...over,
  } as FeedPlugin;
}

describe('reorderPosition', () => {
  it('starts at 1000 on empty list', () => {
    expect(reorderPosition(null, null)).toBe(1000);
  });
  it('prepends and appends with STEP', () => {
    expect(reorderPosition(null, 2048)).toBe(1024);
    expect(reorderPosition(2048, null)).toBe(3072);
  });
  it('takes the midpoint', () => {
    expect(reorderPosition(1024, 2048)).toBe(1536);
  });
  it('returns null when the gap is exhausted', () => {
    expect(reorderPosition(1024, 1024 + 1e-9)).toBeNull();
  });
});

describe('rebalancePositions', () => {
  it('evenly re-spaces in order', () => {
    const m = rebalancePositions(['a', 'b', 'c']);
    expect([...m.values()]).toEqual([1024, 2048, 3072]);
  });
});

describe('validatePluginSchema', () => {
  it('accepts a valid flat schema', () => {
    expect(validatePluginSchema(pollSchema)).toEqual([]);
  });
  it('rejects non-objects and missing properties', () => {
    expect(validatePluginSchema(null)).toEqual(['schema must be an object']);
    expect(validatePluginSchema({})).toEqual(['schema.properties must be an object']);
  });
  it('rejects unknown/nested types (flat subset only)', () => {
    expect(
      validatePluginSchema({ properties: { a: { type: 'object' } } }).length,
    ).toBeGreaterThan(0);
    expect(
      validatePluginSchema({ properties: { a: { type: 'fetch' } } })[0],
    ).toMatch(/unknown type/);
  });
  it('rejects bad enum and bad names', () => {
    expect(
      validatePluginSchema({ properties: { a: { type: 'enum' } } })[0],
    ).toMatch(/enum requires/);
    expect(
      validatePluginSchema({ properties: { 'Bad Name': { type: 'text' } } })[0],
    ).toMatch(/snake_case/);
  });
  it('rejects required fields missing from properties', () => {
    expect(
      validatePluginSchema({ properties: {}, required: ['ghost'] })[0],
    ).toMatch(/missing from properties/);
  });
});

describe('validatePropsAgainstSchema', () => {
  const good = {
    question: 'Best material?',
    multi: false,
    days: 7,
    theme: 'dark',
    cover: 'https://media.pixelstack.cloud/x.jpg',
    product: '/p/123',
  };
  it('accepts valid props', () => {
    expect(validatePropsAgainstSchema(pollSchema, good)).toEqual([]);
  });
  it('rejects unknown keys (strict)', () => {
    expect(validatePropsAgainstSchema(pollSchema, { ...good, evil: 1 })[0]).toMatch(
      /unknown prop 'evil'/,
    );
  });
  it('enforces required + maxLength + bounds + enum', () => {
    expect(validatePropsAgainstSchema(pollSchema, {})[0]).toMatch(/missing required prop 'question'/);
    expect(
      validatePropsAgainstSchema(pollSchema, { ...good, question: 'x'.repeat(141) })[0],
    ).toMatch(/maxLength/);
    expect(validatePropsAgainstSchema(pollSchema, { ...good, days: 99 })[0]).toMatch(/above max/);
    expect(validatePropsAgainstSchema(pollSchema, { ...good, theme: 'neon' })[0]).toMatch(
      /must be one of/,
    );
  });
  it('rejects bad image/product refs', () => {
    expect(validatePropsAgainstSchema(pollSchema, { ...good, cover: 'javascript:x' })[0]).toMatch(
      /http\(s\) URL/,
    );
  });
});

describe('validateDraftStack', () => {
  const quizSchema: FeedPluginSchema = {
    properties: { title: { type: 'text', required: true, maxLength: 80 } },
    required: ['title'],
  };
  const schemas = new Map([
    ['poll', pollSchema],
    ['quiz', quizSchema],
  ]);
  const get = (s: string) => schemas.get(s) ?? null;
  const item = (over = {}) => ({
    plugin_slug: 'poll',
    version: 1,
    props: { question: 'Q?' },
    ...over,
  });
  it('accepts 1 hero + attachments', () => {
    const quiz = { plugin_slug: 'quiz', version: 1, props: { title: 'Q?' } };
    expect(validateDraftStack([item({ hero: true }), quiz], get)).toEqual([]);
  });
  it('caps heroes and total size', () => {
    expect(validateDraftStack([item({ hero: true }), item({ hero: true })], get)[0]).toMatch(
      /at most 1 hero/,
    );
    expect(
      validateDraftStack([item(), item(), item(), item(), item(), item()], get)[0],
    ).toMatch(/attachments/);
  });
  it('rejects duplicates, unknown plugins, bad props', () => {
    expect(validateDraftStack([item(), item()], get)[0]).toMatch(/duplicate/);
    expect(
      validateDraftStack([{ plugin_slug: 'ghost', version: 1, props: {} }], get)[0],
    ).toMatch(/unknown plugin/);
    expect(validateDraftStack([{ plugin_slug: 'poll', version: 1, props: {} }], get)[0]).toMatch(
      /missing required/,
    );
  });
});

describe('buildAiManifest', () => {
  it('includes only published, sorted, trimmed', () => {
    const manifest = buildAiManifest([
      plugin({ slug: 'b', position: 2048, schema: pollSchema, description: 'B' }),
      plugin({ slug: 'a', position: 1024, schema: pollSchema, description: 'A' }),
      plugin({ slug: 'c', position: 512, status: 'draft', schema: pollSchema }),
    ]);
    expect(manifest.map((m) => m.slug)).toEqual(['a', 'b']);
    expect(manifest[0].fields.find((f) => f.name === 'question')?.required).toBe(true);
    expect(manifest[0]).not.toHaveProperty('history');
  });
});
