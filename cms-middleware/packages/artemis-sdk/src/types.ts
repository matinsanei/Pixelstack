/**
 * @fileoverview Artemis Plugin Protocol (APP) — Core Types
 * @module @artemis/sdk/types
 *
 * The complete type system for the Artemis Plugin Protocol.
 * Plugin authors use these types to define self-describing, self-themed plugins.
 */

// ─── Control Types (What the Artemis Panel can render) ────────────────────────

/**
 * A color picker control rendered in the Artemis panel.
 */
export interface ColorPickerControl {
    type: 'color-picker';
    key: string;
    label: string;
    default: string; // CSS color string e.g. '#6366F1'
    alpha?: boolean; // Support rgba
    swatches?: string[]; // Preset color options
    dependsOn?: ControlDependency;
}

/**
 * A dropdown select control.
 */
export interface SelectControl {
    type: 'select';
    key: string;
    label: string;
    options: string[] | Array<{ value: string; label: string }>;
    default: string;
    dependsOn?: ControlDependency;
}

/**
 * A toggle (boolean) control.
 */
export interface ToggleControl {
    type: 'toggle';
    key: string;
    label: string;
    default: boolean;
    dependsOn?: ControlDependency;
}

/**
 * A text input control.
 */
export interface TextControl {
    type: 'text';
    key: string;
    label: string;
    default: string;
    placeholder?: string;
    multiline?: boolean;
    maxLength?: number;
    dependsOn?: ControlDependency;
}

/**
 * A numeric slider control.
 */
export interface SliderControl {
    type: 'slider';
    key: string;
    label: string;
    default: number;
    min: number;
    max: number;
    step?: number;
    unit?: string; // e.g. 'px', '%', 'ms'
    dependsOn?: ControlDependency;
}

/**
 * A font selector control (from Google Fonts or system fonts).
 */
export interface FontControl {
    type: 'font';
    key: string;
    label: string;
    default: string;
    source?: 'google' | 'system' | 'both';
    dependsOn?: ControlDependency;
}

/**
 * An image/media upload control.
 */
export interface MediaControl {
    type: 'media';
    key: string;
    label: string;
    default?: string; // URL
    accept?: string[]; // e.g. ['image/png', 'image/jpeg']
    dependsOn?: ControlDependency;
}

/**
 * A spacing/padding control (top, right, bottom, left).
 */
export interface SpacingControl {
    type: 'spacing';
    key: string;
    label: string;
    default: { top: number; right: number; bottom: number; left: number };
    unit?: 'px' | 'rem' | 'em';
    dependsOn?: ControlDependency;
}

/**
 * Union of all possible theme controls.
 * The Artemis panel reads this and renders the matching UI.
 */
export type ThemeControl =
    | ColorPickerControl
    | SelectControl
    | ToggleControl
    | TextControl
    | SliderControl
    | FontControl
    | MediaControl
    | SpacingControl;

/**
 * A conditional dependency: this control only appears when another control
 * has the specified value.
 */
export interface ControlDependency {
    key: string;
    value: string | boolean | number;
}

/**
 * Infer the config shape from an array of ThemeControl definitions.
 * This gives plugin authors full type safety in their preview components.
 */
export type InferThemeConfig<T extends readonly ThemeControl[]> = {
    [K in T[number]as K['key']]: K extends { default: infer D } ? D : never;
};

// ─── Backend Config ────────────────────────────────────────────────────────────

/**
 * Runtime options for the plugin's backend sidecar.
 */
export interface PluginBackendConfig {
    /** Enable the backend sidecar */
    enabled: true;
    /** Path to the Hono app entrypoint (relative to plugin root) */
    entrypoint: string;
    /**
     * How Artemis should run the backend:
     * - 'node'      : In-process, same Node.js process. Low overhead. For simple logic.
     * - 'edge'      : Runs as a Vercel/Cloudflare Edge Function. Ultra-fast. No native deps.
     * - 'container' : Full Docker container via Kubernetes. Max isolation. For heavy workloads.
     */
    runtime: 'node' | 'edge' | 'container';
    /**
     * For runtime='container', the Docker image to use.
     * If not provided, Artemis builds one automatically from the plugin source.
     */
    image?: string;
    /** Port for the container (only relevant for runtime='container') */
    port?: number;
    /** Health check endpoint (default: '/health') */
    healthCheck?: string;
}

/** Plugin has no backend */
export interface PluginNoBackend {
    enabled: false;
}

// ─── Config Schema ─────────────────────────────────────────────────────────────

/** A single field in the plugin's environment/installation config */
export interface PluginConfigField {
    key: string;
    type: 'string' | 'number' | 'boolean' | 'secret';
    label: string;
    description?: string;
    required?: boolean;
    default?: string | number | boolean;
    placeholder?: string;
}

// ─── Plugin Manifest (the definePlugin() output) ──────────────────────────────

/**
 * Plugin type categories.
 */
export type PluginCategory =
    | 'ui-component'   // Renders UI elements
    | 'data-provider'  // Provides data/context to other components
    | 'auth'           // Authentication/authorization
    | 'analytics'      // Analytics and tracking
    | 'payment'        // Payment processing
    | 'notification'   // Push/email notifications
    | 'search'         // Search functionality
    | 'media'          // Media processing
    | 'custom';        // Everything else

/**
 * The complete plugin manifest — the output of definePlugin().
 * This is what Artemis reads to understand a plugin.
 */
export interface ArtemisPluginManifest<
    TControls extends readonly ThemeControl[] = readonly ThemeControl[]
> {
    // ── Identity ──────────────────────────────────────────────
    /** Unique plugin identifier. Use kebab-case. e.g. 'acme-hero-banner' */
    id: string;
    /** Semver version string */
    version: string;
    /** Human-readable display name */
    displayName: string;
    /** Short description (1-2 sentences) */
    description: string;
    /** Author name or organization */
    author: string;
    /** Plugin category */
    type: PluginCategory;
    /** Searchable tags */
    tags?: string[];
    /** URL to plugin icon (SVG or PNG, 64x64) */
    icon?: string;
    /** Compatible Artemis runtime versions (semver range) */
    artemisVersion?: string;

    // ── Preview ───────────────────────────────────────────────
    /**
     * Path to the React component used as preview in the Artemis panel.
     * Rendered in a sandboxed iframe. Receives theme config as props.
     * Relative to the plugin package root.
     */
    preview: string;

    // ── Theme ─────────────────────────────────────────────────
    /**
     * The self-describing theme system.
     * Artemis reads `controls` and auto-generates the configuration UI.
     * Plugin authors fully own what can be configured.
     */
    theme: {
        controls: TControls;
    };

    // ── Backend ───────────────────────────────────────────────
    /**
     * Optional backend sidecar configuration.
     * If enabled=false or omitted, plugin is frontend-only.
     */
    backend?: PluginBackendConfig | PluginNoBackend;

    // ── Config Schema ─────────────────────────────────────────
    /**
     * Installation-level config (set once, not per A/B variant).
     * e.g. API keys, webhook URLs, feature flags.
     */
    config?: {
        schema: PluginConfigField[];
    };
}

// ─── Runtime Props (passed to Preview component and final component) ───────────

/**
 * Props injected by Artemis into a plugin's Preview component.
 */
export interface ArtemisPreviewProps<
    TControls extends readonly ThemeControl[] = readonly ThemeControl[]
> {
    /** The current theme config values (one per control key) */
    theme: InferThemeConfig<TControls>;
    /**
     * Whether this is rendering in the Artemis panel (preview mode)
     * or in the actual frontend (production mode).
     */
    mode: 'preview' | 'production';
}

/**
 * Props injected by Artemis into the plugin's main component.
 */
export interface ArtemisComponentProps<
    TControls extends readonly ThemeControl[] = readonly ThemeControl[]
> {
    theme: InferThemeConfig<TControls>;
    /** Plugin instance ID (for backend calls) */
    instanceId: string;
    /** The A/B variant this instance belongs to ('A', 'B', or undefined) */
    variant?: string;
    /** The project ID (page/section this plugin is installed on) */
    projectId: string;
}

// ─── Plugin Instance (returned by Artemis API at runtime) ─────────────────────

/**
 * A plugin instance as returned by `GET /api/plugins/instances/:projectId`.
 * This is what the frontend DynamicPageClient receives.
 */
export interface ArtemisPluginInstance {
    instanceId: string;
    pluginId: string;
    projectId: string;
    variant?: string;    // 'A', 'B', or undefined (default/no variant)
    theme: Record<string, unknown>;   // The saved theme config
    config: Record<string, unknown>;  // The saved installation config (non-secrets)
    enabled: boolean;
    installedAt: string;
    updatedAt: string;
}
