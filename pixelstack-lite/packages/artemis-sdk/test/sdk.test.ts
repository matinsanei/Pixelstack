/**
 * @fileoverview @artemis/sdk — Unit Tests
 */

import { describe, it, expect } from 'vitest';
import { definePlugin, getDefaultTheme, isControlVisible } from '../src/define-plugin.js';
import { validateManifest } from '../src/validator.js';

// ─── Fixture ──────────────────────────────────────────────────────────────────

const validControls = [
    { type: 'color-picker' as const, key: 'primaryColor', label: 'Primary Color', default: '#6366F1' },
    { type: 'select' as const, key: 'mode', label: 'Mode', options: ['minimal', 'rich'], default: 'rich' },
    { type: 'toggle' as const, key: 'showCTA', label: 'Show CTA', default: true },
    {
        type: 'text' as const,
        key: 'ctaText',
        label: 'CTA Text',
        default: 'Get Started',
        dependsOn: { key: 'showCTA', value: true },
    },
] as const;

const validManifest = () =>
    definePlugin({
        id: 'test-plugin',
        version: '1.0.0',
        displayName: 'Test Plugin',
        description: 'A test plugin.',
        author: 'Test Author',
        type: 'ui-component',
        preview: './preview/Preview.tsx',
        theme: { controls: validControls },
        backend: { enabled: false },
    });

// ─── definePlugin() ───────────────────────────────────────────────────────────

describe('definePlugin()', () => {
    it('should return the manifest as-is when valid', () => {
        const manifest = validManifest();
        expect(manifest.id).toBe('test-plugin');
        expect(manifest.version).toBe('1.0.0');
        expect(manifest.theme.controls).toHaveLength(4);
    });

    it('should throw if id is missing', () => {
        expect(() =>
            definePlugin({
                id: '',
                version: '1.0.0',
                displayName: 'Bad',
                description: 'Bad plugin',
                author: 'Test',
                type: 'ui-component',
                preview: './preview/Preview.tsx',
                theme: { controls: validControls },
            })
        ).toThrow('[Artemis SDK] Plugin manifest must have a string `id`.');
    });

    it('should throw if preview is missing', () => {
        expect(() =>
            definePlugin({
                id: 'test',
                version: '1.0.0',
                displayName: 'Bad',
                description: 'Bad plugin',
                author: 'Test',
                type: 'ui-component',
                preview: '',
                theme: { controls: validControls },
            })
        ).toThrow('[Artemis SDK] Plugin manifest must have a `preview` path.');
    });

    it('should throw on duplicate control keys', () => {
        const dupeControls = [
            { type: 'text' as const, key: 'myKey', label: 'A', default: 'a' },
            { type: 'text' as const, key: 'myKey', label: 'B', default: 'b' },
        ] as const;

        expect(() =>
            definePlugin({
                id: 'test',
                version: '1.0.0',
                displayName: 'Bad',
                description: 'Bad plugin',
                author: 'Test',
                type: 'ui-component',
                preview: './preview/Preview.tsx',
                theme: { controls: dupeControls },
            })
        ).toThrow('Duplicate control keys');
    });
});

// ─── getDefaultTheme() ────────────────────────────────────────────────────────

describe('getDefaultTheme()', () => {
    it('should extract defaults from all controls', () => {
        const manifest = validManifest();
        const defaults = getDefaultTheme(manifest);

        expect(defaults.primaryColor).toBe('#6366F1');
        expect(defaults.mode).toBe('rich');
        expect(defaults.showCTA).toBe(true);
        expect(defaults.ctaText).toBe('Get Started');
    });

    it('should have exactly one key per control', () => {
        const manifest = validManifest();
        const defaults = getDefaultTheme(manifest);
        expect(Object.keys(defaults)).toHaveLength(4);
    });
});

// ─── isControlVisible() ───────────────────────────────────────────────────────

describe('isControlVisible()', () => {
    it('should return true for controls without dependsOn', () => {
        const control = validControls[0]; // primaryColor — no dependency
        expect(isControlVisible(control, {})).toBe(true);
    });

    it('should return true when dependency condition is met', () => {
        const ctaTextControl = validControls[3]; // dependsOn showCTA: true
        expect(isControlVisible(ctaTextControl, { showCTA: true })).toBe(true);
    });

    it('should return false when dependency condition is NOT met', () => {
        const ctaTextControl = validControls[3];
        expect(isControlVisible(ctaTextControl, { showCTA: false })).toBe(false);
    });

    it('should return false when the dependency key does not exist in theme', () => {
        const ctaTextControl = validControls[3];
        expect(isControlVisible(ctaTextControl, {})).toBe(false);
    });
});

// ─── validateManifest() ───────────────────────────────────────────────────────

describe('validateManifest()', () => {
    it('should validate a correct manifest', () => {
        const manifest = validManifest();
        const result = validateManifest(manifest);
        expect(result.success).toBe(true);
    });

    it('should reject a manifest with wrong id casing', () => {
        const result = validateManifest({ ...validManifest(), id: 'BadPlugin' });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.errors.some(e => e.includes('lowercase kebab-case'))).toBe(true);
        }
    });

    it('should reject a manifest with invalid version', () => {
        const result = validateManifest({ ...validManifest(), version: 'v1.0' });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.errors.some(e => e.includes('semver'))).toBe(true);
        }
    });

    it('should reject null input', () => {
        const result = validateManifest(null);
        expect(result.success).toBe(false);
    });

    it('should detect duplicate control keys via validator', () => {
        const bad = {
            ...validManifest(),
            theme: {
                controls: [
                    { type: 'text', key: 'dup', label: 'A', default: 'a' },
                    { type: 'text', key: 'dup', label: 'B', default: 'b' },
                ],
            },
        };
        const result = validateManifest(bad);
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.errors.some(e => e.includes('dup'))).toBe(true);
        }
    });
});
