/**
 * @artemis/sdk — Public API
 *
 * The single import point for all plugin authors.
 *
 * @example
 * import { definePlugin, getDefaultTheme, isControlVisible } from '@artemis/sdk';
 * import type { ArtemisPreviewProps, ArtemisComponentProps, ThemeControl } from '@artemis/sdk';
 */

// ── Core helpers ──────────────────────────────────────────────────────────────
export { definePlugin, getDefaultTheme, isControlVisible } from './define-plugin.js';

// ── Validation (Used by Artemis API) ──────────────────────────────────────────
export { validateManifest, ArtemisPluginManifestSchema } from './validator.js';
export type { ValidationResult } from './validator.js';

// ── Types ─────────────────────────────────────────────────────────────────────
export type {
    // Manifest
    ArtemisPluginManifest,
    PluginCategory,

    // Theme controls
    ThemeControl,
    ColorPickerControl,
    SelectControl,
    ToggleControl,
    TextControl,
    SliderControl,
    FontControl,
    MediaControl,
    SpacingControl,
    ControlDependency,
    InferThemeConfig,

    // Backend
    PluginBackendConfig,
    PluginNoBackend,

    // Config schema
    PluginConfigField,

    // Runtime props
    ArtemisPreviewProps,
    ArtemisComponentProps,

    // API response
    ArtemisPluginInstance,
} from './types.js';
