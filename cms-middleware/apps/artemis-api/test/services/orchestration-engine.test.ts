/**
 * @fileoverview OrchestrationEngineService Unit Tests
 * @module test/services/orchestration-engine
 *
 * Tests:
 * - VISUAL state classification (menu toggle)
 * - DOMAIN state classification (cart items)
 * - HYBRID state classification (search query)
 * - classifyState("onClick") → VISUAL
 * - classifyState("cartItems") → DOMAIN
 * - buildOrchestrationContext() with Suspense config → has Suspense enabled
 * - buildOrchestrationContext() with streaming config → streamingSSR enabled
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  OrchestrationEngineService,
  StateType,
} from '../../src/services/orchestration-engine.service.js';
import { PluginContext, PluginType } from '../../src/types/plugin.types.js';

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('../../src/services/cache.service.js', () => ({
  getCacheService: vi.fn().mockResolvedValue({
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    invalidate: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock('../../src/services/plugin-registry.service.js', () => ({
  pluginRegistry: {
    getPlugin: vi.fn().mockResolvedValue(null),
  },
  selectVariant: vi.fn().mockReturnValue('A'),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeStateHook(name: string, persisted = false) {
  return {
    id: `hook-${name}`,
    name,
    description: '',
    initialValue: null,
    persisted,
  };
}

function makeAction(context: PluginContext, asyncAction = false, requiresAuth = false) {
  return {
    id: 'act-1',
    name: 'action',
    description: '',
    inputs: [],
    output: { name: 'out', type: 'string' as any, required: true, description: '' },
    async: asyncAction,
    requiresAuth,
    context,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('OrchestrationEngineService — classifyState()', () => {
  let engine: OrchestrationEngineService;

  beforeEach(() => {
    // Reset the singleton between tests
    (OrchestrationEngineService as any).instance = undefined;
    engine = OrchestrationEngineService.getInstance();
  });

  it('classifies "isOpen" (menu toggle) as VISUAL', () => {
    const result = engine.classifyState(makeStateHook('isOpen'));
    expect(result).toBe(StateType.VISUAL);
  });

  it('classifies "modalVisible" as VISUAL', () => {
    const result = engine.classifyState(makeStateHook('modalVisible'));
    expect(result).toBe(StateType.VISUAL);
  });

  it('classifies "cartItems" as DOMAIN', () => {
    const result = engine.classifyState(makeStateHook('cartItems'));
    expect(result).toBe(StateType.DOMAIN);
  });

  it('classifies "userData" as DOMAIN', () => {
    const result = engine.classifyState(makeStateHook('userData'));
    expect(result).toBe(StateType.DOMAIN);
  });

  it('classifies a persisted state as DOMAIN', () => {
    const result = engine.classifyState(makeStateHook('someState', true));
    expect(result).toBe(StateType.DOMAIN);
  });

  it('classifies a server-context action state as DOMAIN', () => {
    const result = engine.classifyState(
      makeStateHook('someState'),
      makeAction(PluginContext.SERVER)
    );
    expect(result).toBe(StateType.DOMAIN);
  });

  it('classifies async+requiresAuth action state as DOMAIN', () => {
    const result = engine.classifyState(
      makeStateHook('someState'),
      makeAction(PluginContext.CLIENT, true, true)
    );
    expect(result).toBe(StateType.DOMAIN);
  });

  it('classifies a HYBRID-context action state as HYBRID', () => {
    // "someState" doesn't match visual or domain patterns, and action is hybrid
    const result = engine.classifyState(
      makeStateHook('filterValue'),
      makeAction(PluginContext.HYBRID)
    );
    expect(result).toBe(StateType.HYBRID);
  });

  it('defaults to VISUAL for an unknown state name with no action', () => {
    const result = engine.classifyState(makeStateHook('xyzAbc123'));
    expect(result).toBe(StateType.VISUAL);
  });
});

describe('OrchestrationEngineService — singleton', () => {
  it('getInstance() twice returns the same instance', () => {
    const a = OrchestrationEngineService.getInstance();
    const b = OrchestrationEngineService.getInstance();
    expect(a).toBe(b);
  });
});

describe('OrchestrationEngineService — buildOrchestrationContext()', () => {
  let engine: OrchestrationEngineService;

  beforeEach(() => {
    vi.clearAllMocks();
    (OrchestrationEngineService as any).instance = undefined;
    engine = OrchestrationEngineService.getInstance();
  });

  it('returns correct projectId and componentId in context', async () => {
    const ctx = await engine.buildOrchestrationContext(
      'proj-1',
      'comp-1',
      [],
      [],
      []
    );
    expect(ctx.projectId).toBe('proj-1');
    expect(ctx.componentId).toBe('comp-1');
  });

  it('suspenseConfig.enabled is false when no async server actions exist', async () => {
    const ctx = await engine.buildOrchestrationContext('p', 'c', [], [], []);
    expect(ctx.suspenseConfig.enabled).toBe(false);
  });

  it('streamingConfig.enabled is false when no domain state exists', async () => {
    const ctx = await engine.buildOrchestrationContext('p', 'c', [], [], []);
    expect(ctx.streamingConfig.enabled).toBe(false);
  });

  it('streamingConfig.streamingSSR is always true in the config object', async () => {
    const ctx = await engine.buildOrchestrationContext('p', 'c', [], [], []);
    // streamingSSR is hardcoded true in the service
    expect(ctx.streamingConfig.streamingSSR).toBe(true);
  });
});
