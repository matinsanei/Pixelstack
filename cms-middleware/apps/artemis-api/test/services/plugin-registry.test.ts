/**
 * @fileoverview PluginRegistryService Unit Tests
 * @module test/services/plugin-registry
 *
 * Tests:
 * - registerPlugin() stores plugin in registry
 * - getPlugin(id) returns correct plugin
 * - listPlugins() returns all registered plugins
 * - registerPlugin() with duplicate id + same version → throws
 * - unregisterPlugin(id) removes from registry
 * - getPlugin(nonexistent) → returns null
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PluginRegistryService, selectVariant } from '../../src/services/plugin-registry.service.js';
import { PluginManifest, PluginType, PluginContext } from '../../src/types/plugin.types.js';

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('fs/promises', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...(actual as object),
    mkdir: vi.fn().mockResolvedValue(undefined),
    readFile: vi.fn().mockRejectedValue({ code: 'ENOENT' }),
    writeFile: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../../src/services/cache.service.js', () => ({
  getCacheService: vi.fn().mockResolvedValue({
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    invalidate: vi.fn().mockResolvedValue(undefined),
    healthCheck: vi.fn().mockReturnValue(true),
  }),
}));

// ─── Fixture factory ──────────────────────────────────────────────────────────

function makeManifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
  return {
    id: 'test-plugin',
    name: 'test-plugin',
    displayName: 'Test Plugin',
    description: 'A test plugin.',
    version: '1.0.0',
    author: 'Test',
    type: PluginType.CUSTOM,
    context: PluginContext.CLIENT,
    artemisVersion: '>=0.7.0',
    tags: [],
    dependencies: [],
    configSchema: [],
    envVariables: [],
    license: 'MIT',
    hookExport: 'useTestPlugin',
    actions: [],
    stateHooks: [],
    events: [],
    ...overrides,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Create a fresh registry instance by resetting the singleton for isolation.
 */
function freshRegistry(): PluginRegistryService {
  // Access private static field to reset singleton between tests
  (PluginRegistryService as any).instance = undefined;
  return PluginRegistryService.getInstance();
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('PluginRegistryService', () => {
  let registry: PluginRegistryService;

  beforeEach(() => {
    vi.clearAllMocks();
    registry = freshRegistry();
    // Clear internal maps
    (registry as any).registry.clear();
    (registry as any).instances.clear();
  });

  // ── registerPlugin() ──────────────────────────────────────────────────────

  it('registerPlugin() stores the plugin in the registry', async () => {
    const manifest = makeManifest();
    const entry = await registry.registerPlugin(manifest, 'local', './test');
    expect(entry.manifest.id).toBe('test-plugin');
    expect(entry.sourceType).toBe('local');
  });

  it('registerPlugin() can store multiple distinct plugins', async () => {
    await registry.registerPlugin(makeManifest({ id: 'plugin-a', name: 'plugin-a' }), 'local', './a');
    await registry.registerPlugin(makeManifest({ id: 'plugin-b', name: 'plugin-b' }), 'npm', 'plugin-b');

    const all = await registry.listPlugins();
    expect(all.length).toBe(2);
  });

  it('registerPlugin() with duplicate id + same version throws', async () => {
    const manifest = makeManifest();
    await registry.registerPlugin(manifest, 'local', './test');

    await expect(
      registry.registerPlugin(manifest, 'local', './test')
    ).rejects.toThrow();
  });

  it('registerPlugin() with duplicate id + higher version replaces the entry', async () => {
    const manifest = makeManifest({ version: '1.0.0' });
    await registry.registerPlugin(manifest, 'local', './test');

    const updated = makeManifest({ version: '2.0.0' });
    const entry = await registry.registerPlugin(updated, 'local', './test');
    expect(entry.latestVersion).toBe('2.0.0');
  });

  // ── getPlugin() ───────────────────────────────────────────────────────────

  it('getPlugin(id) returns the correct plugin after registration', async () => {
    await registry.registerPlugin(makeManifest(), 'local', './test');
    const entry = await registry.getPlugin('test-plugin');
    expect(entry).not.toBeNull();
    expect(entry!.manifest.id).toBe('test-plugin');
  });

  it('getPlugin() returns null for a non-existent plugin', async () => {
    const result = await registry.getPlugin('nonexistent-plugin');
    expect(result).toBeNull();
  });

  // ── listPlugins() ─────────────────────────────────────────────────────────

  it('listPlugins() returns all registered plugins', async () => {
    await registry.registerPlugin(makeManifest({ id: 'p1', name: 'p1' }), 'local', './p1');
    await registry.registerPlugin(makeManifest({ id: 'p2', name: 'p2' }), 'local', './p2');
    await registry.registerPlugin(makeManifest({ id: 'p3', name: 'p3' }), 'local', './p3');

    const all = await registry.listPlugins();
    expect(all.length).toBe(3);
  });

  it('listPlugins() returns empty array when no plugins are registered', async () => {
    const all = await registry.listPlugins();
    expect(all).toEqual([]);
  });

  // ── unregisterPlugin() ────────────────────────────────────────────────────

  it('unregisterPlugin(id) removes the plugin from the registry', async () => {
    await registry.registerPlugin(makeManifest(), 'local', './test');
    await registry.unregisterPlugin('test-plugin');

    const result = await registry.getPlugin('test-plugin');
    expect(result).toBeNull();
  });

  it('unregisterPlugin() throws when plugin does not exist', async () => {
    await expect(registry.unregisterPlugin('ghost-plugin')).rejects.toThrow();
  });
});
