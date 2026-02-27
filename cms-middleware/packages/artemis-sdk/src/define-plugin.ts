/**
 * @fileoverview definePlugin() — The core SDK helper
 * @module @artemis/sdk
 *
 * The single entry point for plugin authors.
 * Usage:
 *
 *   // artemis.config.ts
 *   import { definePlugin } from '@artemis/sdk';
 *
 *   export default definePlugin({ ... });
 */

import type {
    ArtemisPluginManifest,
    ThemeControl,
    InferThemeConfig,
} from './types.js';

/**
 * Define an Artemis plugin.
 *
 * This function is the ONLY thing a plugin author needs to call.
 * It validates the manifest at build time via TypeScript and returns it
 * as-is for Artemis to read.
 *
 * The generic `TControls` is inferred from the `theme.controls` array,
 * giving full type safety to both the preview component and the plugin itself.
 *
 * @example
 * ```ts
 * import { definePlugin } from '@artemis/sdk';
 *
 * const controls = [
 *   { type: 'color-picker', key: 'primaryColor', label: 'Brand Color', default: '#6366F1' },
 *   { type: 'select', key: 'mode', label: 'Mode', options: ['minimal', 'rich'], default: 'rich' },
 * ] as const;
 *
 * export default definePlugin({
 *   id: 'acme-hero',
 *   version: '1.0.0',
 *   displayName: 'ACME Hero Banner',
 *   description: 'A personalized hero banner with A/B support.',
 *   author: 'ACME Corp',
 *   type: 'ui-component',
 *   preview: './preview/Preview.tsx',
 *   theme: { controls },
 *   backend: { enabled: false },
 * });
 *
 * // The preview component gets full type safety:
 * // theme.primaryColor → string ✅
 * // theme.mode         → string ✅
 * // theme.unknown      → TS Error ✅
 * ```
 */
export function definePlugin<TControls extends readonly ThemeControl[]>(
    manifest: ArtemisPluginManifest<TControls>
): ArtemisPluginManifest<TControls> {
    // Runtime validation: check required fields
    if (!manifest.id || typeof manifest.id !== 'string') {
        throw new Error('[Artemis SDK] Plugin manifest must have a string `id`.');
    }
    if (!manifest.version || typeof manifest.version !== 'string') {
        throw new Error('[Artemis SDK] Plugin manifest must have a string `version`.');
    }
    if (!manifest.preview || typeof manifest.preview !== 'string') {
        throw new Error('[Artemis SDK] Plugin manifest must have a `preview` path.');
    }
    if (!manifest.theme?.controls || !Array.isArray(manifest.theme.controls)) {
        throw new Error('[Artemis SDK] Plugin manifest must have `theme.controls` array.');
    }

    // Validate no duplicate control keys
    const keys = manifest.theme.controls.map((c) => c.key);
    const duplicates = keys.filter((k, i) => keys.indexOf(k) !== i);
    if (duplicates.length > 0) {
        throw new Error(
            `[Artemis SDK] Duplicate control keys in plugin "${manifest.id}": ${duplicates.join(', ')}`
        );
    }

    return manifest;
}

/**
 * Extract the default theme config from a plugin manifest.
 * Useful for rendering the Preview component in isolation (e.g. Storybook).
 *
 * @example
 * ```ts
 * import plugin from './artemis.config';
 * import { getDefaultTheme } from '@artemis/sdk';
 *
 * const defaults = getDefaultTheme(plugin);
 * // { primaryColor: '#6366F1', mode: 'rich' }
 * ```
 */
export function getDefaultTheme<TControls extends readonly ThemeControl[]>(
    manifest: ArtemisPluginManifest<TControls>
): InferThemeConfig<TControls> {
    const defaults: Record<string, unknown> = {};
    for (const control of manifest.theme.controls) {
        defaults[control.key] = control.default;
    }
    return defaults as InferThemeConfig<TControls>;
}

/**
 * Check if a control should be visible based on its `dependsOn` condition.
 * Used by the Artemis panel to conditionally show/hide controls.
 *
 * @example
 * ```ts
 * const isVisible = isControlVisible(control, currentTheme);
 * ```
 */
export function isControlVisible(
    control: ThemeControl,
    theme: Record<string, unknown>
): boolean {
    if (!control.dependsOn) return true;
    return theme[control.dependsOn.key] === control.dependsOn.value;
}
