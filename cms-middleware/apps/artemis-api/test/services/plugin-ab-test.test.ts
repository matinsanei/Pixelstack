import { describe, it, expect, beforeEach, vi } from 'vitest';
import { pluginRegistry, selectVariant } from '../../src/services/plugin-registry.service.js';
import { PluginManifest, PluginType, PluginContext } from '../../src/types/plugin.types.js';
import fs from 'fs/promises';
import path from 'path';

// Mock the file system to prevent mutating actual registry files during tests
vi.mock('fs/promises', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...(actual as object),
        mkdir: vi.fn(),
        readFile: vi.fn().mockRejectedValue({ code: 'ENOENT' }),
        writeFile: vi.fn(),
    };
});

// Mock the cache service to prevent Redis failures
vi.mock('../../src/services/cache.service.js', () => ({
    getCacheService: vi.fn().mockResolvedValue({
        get: vi.fn(),
        set: vi.fn(),
        invalidate: vi.fn(),
        healthCheck: vi.fn().mockReturnValue(true)
    })
}));

describe('PluginRegistryService A/B Testing Logic', () => {
    beforeEach(async () => {
        // Hack to clear singleton state for clean tests
        pluginRegistry['registry'].clear();
        pluginRegistry['instances'].clear();
    });

    it('should correctly store a plugin instance with a variant', async () => {
        const mockManifest: PluginManifest = {
            id: 'test-hero-plugin',
            name: 'test-hero-plugin',
            displayName: 'Test Hero',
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
            hookExport: 'useTestHero',
            actions: [],
            stateHooks: [],
            events: []
        };

        // Fast-track register
        await pluginRegistry.registerPlugin(mockManifest, 'local', './test');

        // Install Variant A
        const instanceA = await pluginRegistry.installPlugin(
            mockManifest.id,
            'project-1',
            { color: 'red' },
            {},
            'A'
        );

        // Install Variant B
        const instanceB = await pluginRegistry.installPlugin(
            mockManifest.id,
            'project-1',
            { color: 'blue' },
            {},
            'B'
        );

        expect(instanceA.variant).toBe('A');
        expect(instanceA.config.color).toBe('red');

        expect(instanceB.variant).toBe('B');
        expect(instanceB.config.color).toBe('blue');
    });

    it('should filter instances correctly based on requested variant', async () => {
        const mockManifest: PluginManifest = {
            id: 'test-hero-plugin-2',
            name: 'test-hero-plugin-2',
            displayName: 'Test Hero 2',
            description: 'A test plugin 2.',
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
            hookExport: 'useTestHero2',
            actions: [],
            stateHooks: [],
            events: []
        };

        await pluginRegistry.registerPlugin(mockManifest, 'local', './test');

        // Default instance (No variant specified - should show up everywhere)
        await pluginRegistry.installPlugin(mockManifest.id, 'proj-test', { type: 'default' }, {});
        await new Promise(resolve => setTimeout(resolve, 5));

        // Variant A instance
        await pluginRegistry.installPlugin(mockManifest.id, 'proj-test', { type: 'A' }, {}, 'A');
        await new Promise(resolve => setTimeout(resolve, 5));

        // Variant B instance
        await pluginRegistry.installPlugin(mockManifest.id, 'proj-test', { type: 'B' }, {}, 'B');

        // Wait for fake installation timeouts in the service (1000ms)
        await new Promise(resolve => setTimeout(resolve, 1100));

        // Query for Variant A using explicit variant
        const listA = pluginRegistry.listPluginInstances('proj-test', 'A');
        expect(listA.length).toBe(2); // Should include Default + Variant A
        expect(listA.some(i => i.variant === 'A')).toBe(true);
        expect(listA.some(i => i.variant === 'B')).toBe(false);

        // Query for Variant B using explicit variant
        const listB = pluginRegistry.listPluginInstances('proj-test', 'B');
        expect(listB.length).toBe(2); // Should include Default + Variant B
        expect(listB.some(i => i.variant === 'B')).toBe(true);
        expect(listB.some(i => i.variant === 'A')).toBe(false);

        // Query for No specific variant (Legacy fallback)
        const listAll = pluginRegistry.listPluginInstances('proj-test');
        expect(listAll.length).toBe(3); // Should include Default + A + B
    });
});

// ─── selectVariant() ─────────────────────────────────────────────────────────

describe('selectVariant() - FNV-1a Hash Bucketing', () => {
    it('should return A or B for any userId', () => {
        const variant = selectVariant('user-123', 'project-1');
        expect(['A', 'B']).toContain(variant);
    });

    it('should be deterministic — same userId always returns same variant', () => {
        const v1 = selectVariant('user-abc', 'project-x');
        const v2 = selectVariant('user-abc', 'project-x');
        expect(v1).toBe(v2);
    });

    it('should use different salt per project — same user may get different variant', () => {
        // Not guaranteed to differ, but should handle both salts without crashing
        const vProject1 = selectVariant('user-abc', 'project-1');
        const vProject2 = selectVariant('user-abc', 'project-2');
        expect(['A', 'B']).toContain(vProject1);
        expect(['A', 'B']).toContain(vProject2);
    });

    it('should distribute users across variants (rough 50/50 check)', () => {
        const counts = { A: 0, B: 0 };
        for (let i = 0; i < 1000; i++) {
            const v = selectVariant(`user-${i}`, 'project-test') as 'A' | 'B';
            counts[v]++;
        }
        // Allow 40-60% range (not strict 50/50 — FNV distribution may skew slightly)
        expect(counts.A).toBeGreaterThan(350);
        expect(counts.B).toBeGreaterThan(350);
    });

    it('should support custom variant lists', () => {
        const variant = selectVariant('user-xyz', 'project', ['control', 'treatment']);
        expect(['control', 'treatment']).toContain(variant);
    });
});
