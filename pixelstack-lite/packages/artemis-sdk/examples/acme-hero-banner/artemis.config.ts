/**
 * @fileoverview Example: ACME Hero Banner Plugin
 *
 * This is a complete, real-world example of an Artemis plugin.
 * Copy this directory as a starting point for your own plugin.
 *
 * Plugin structure:
 *   artemis.config.ts  ← this file
 *   preview/Preview.tsx
 *   server/index.ts
 *   index.ts           ← your actual component
 */

import { definePlugin } from '@artemis/sdk';

/**
 * Define the controls as a const tuple to preserve literal types.
 * This gives the Preview component full type safety.
 */
const controls = [
    {
        type: 'color-picker' as const,
        key: 'primaryColor',
        label: 'Primary Color',
        default: '#6366F1',
        swatches: ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#374151'],
    },
    {
        type: 'color-picker' as const,
        key: 'textColor',
        label: 'Text Color',
        default: '#FFFFFF',
    },
    {
        type: 'select' as const,
        key: 'layout',
        label: 'Layout Style',
        options: [
            { value: 'centered', label: 'Centered' },
            { value: 'left-aligned', label: 'Left Aligned' },
            { value: 'split', label: 'Split (Text + Image)' },
        ],
        default: 'centered',
    },
    {
        type: 'slider' as const,
        key: 'paddingY',
        label: 'Vertical Padding',
        default: 80,
        min: 20,
        max: 200,
        step: 10,
        unit: 'px',
    },
    {
        type: 'toggle' as const,
        key: 'showCTA',
        label: 'Show Call-to-Action Button',
        default: true,
    },
    {
        type: 'text' as const,
        key: 'ctaText',
        label: 'CTA Button Text',
        default: 'Get Started',
        maxLength: 40,
        // Only visible in the panel when showCTA is true
        dependsOn: { key: 'showCTA', value: true },
    },
    {
        type: 'color-picker' as const,
        key: 'ctaColor',
        label: 'CTA Button Color',
        default: '#FFFFFF',
        dependsOn: { key: 'showCTA', value: true },
    },
    {
        type: 'font' as const,
        key: 'headingFont',
        label: 'Heading Font',
        default: 'Inter',
        source: 'google' as const,
    },
] as const;

export default definePlugin({
    id: 'acme-hero-banner',
    version: '1.0.0',
    displayName: 'ACME Hero Banner',
    description:
        'A fully personalized hero banner with A/B testing support. Configure colors, layout, and CTA directly in the Artemis panel.',
    author: 'ACME Corp',
    type: 'ui-component',
    tags: ['hero', 'banner', 'landing-page', 'cta'],
    artemisVersion: '>=0.1.0',

    // The preview component — rendered in Artemis panel sandbox
    preview: './preview/Preview.tsx',

    // The plugin owns its theme controls — Artemis just renders them
    theme: { controls },

    // This plugin has a backend sidecar for personalized recommendations
    backend: {
        enabled: true,
        entrypoint: './server/index.ts',
        runtime: 'node',
        healthCheck: '/health',
    },

    // Installation-level config (set by admin once, not per A/B variant)
    config: {
        schema: [
            {
                key: 'acmeApiKey',
                type: 'secret',
                label: 'ACME API Key',
                description: 'Your ACME platform API key for personalization data.',
                required: true,
                placeholder: 'acme_live_...',
            },
            {
                key: 'experimentId',
                type: 'string',
                label: 'Analytics Experiment ID',
                description: 'Used to track A/B test results in your analytics platform.',
                required: false,
            },
        ],
    },
});
