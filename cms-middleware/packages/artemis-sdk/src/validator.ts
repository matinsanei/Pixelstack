/**
 * @fileoverview Zod-based runtime validator for ArtemisPluginManifest
 * @module @artemis/sdk/validator
 *
 * Used by Artemis API to validate plugin manifests on installation.
 * Plugin authors do NOT need to import this — it's internal to Artemis.
 */

import { z } from 'zod';

// ─── Control Schemas ──────────────────────────────────────────────────────────

const ControlDependencySchema = z.object({
    key: z.string(),
    value: z.union([z.string(), z.boolean(), z.number()]),
});

const BaseControlSchema = z.object({
    key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, {
        message: 'Control key must be camelCase or PascalCase',
    }),
    label: z.string().min(1),
    dependsOn: ControlDependencySchema.optional(),
});

const ColorPickerControlSchema = BaseControlSchema.extend({
    type: z.literal('color-picker'),
    default: z.string(),
    alpha: z.boolean().optional(),
    swatches: z.array(z.string()).optional(),
});

const SelectControlSchema = BaseControlSchema.extend({
    type: z.literal('select'),
    options: z.union([
        z.array(z.string()),
        z.array(z.object({ value: z.string(), label: z.string() })),
    ]),
    default: z.string(),
});

const ToggleControlSchema = BaseControlSchema.extend({
    type: z.literal('toggle'),
    default: z.boolean(),
});

const TextControlSchema = BaseControlSchema.extend({
    type: z.literal('text'),
    default: z.string(),
    placeholder: z.string().optional(),
    multiline: z.boolean().optional(),
    maxLength: z.number().optional(),
});

const SliderControlSchema = BaseControlSchema.extend({
    type: z.literal('slider'),
    default: z.number(),
    min: z.number(),
    max: z.number(),
    step: z.number().optional(),
    unit: z.string().optional(),
});

const FontControlSchema = BaseControlSchema.extend({
    type: z.literal('font'),
    default: z.string(),
    source: z.enum(['google', 'system', 'both']).optional(),
});

const MediaControlSchema = BaseControlSchema.extend({
    type: z.literal('media'),
    default: z.string().optional(),
    accept: z.array(z.string()).optional(),
});

const SpacingControlSchema = BaseControlSchema.extend({
    type: z.literal('spacing'),
    default: z.object({
        top: z.number(),
        right: z.number(),
        bottom: z.number(),
        left: z.number(),
    }),
    unit: z.enum(['px', 'rem', 'em']).optional(),
});

export const ThemeControlSchema = z.discriminatedUnion('type', [
    ColorPickerControlSchema,
    SelectControlSchema,
    ToggleControlSchema,
    TextControlSchema,
    SliderControlSchema,
    FontControlSchema,
    MediaControlSchema,
    SpacingControlSchema,
]);

// ─── Backend Schema ───────────────────────────────────────────────────────────

const PluginBackendSchema = z.union([
    z.object({
        enabled: z.literal(false),
    }),
    z.object({
        enabled: z.literal(true),
        entrypoint: z.string(),
        runtime: z.enum(['node', 'edge', 'container']),
        image: z.string().optional(),
        port: z.number().optional(),
        healthCheck: z.string().optional(),
    }),
]);

// ─── Config Schema ────────────────────────────────────────────────────────────

const PluginConfigFieldSchema = z.object({
    key: z.string(),
    type: z.enum(['string', 'number', 'boolean', 'secret']),
    label: z.string(),
    description: z.string().optional(),
    required: z.boolean().optional(),
    default: z.union([z.string(), z.number(), z.boolean()]).optional(),
    placeholder: z.string().optional(),
});

// ─── Full Manifest Schema ─────────────────────────────────────────────────────

export const ArtemisPluginManifestSchema = z
    .object({
        id: z.string().regex(/^[a-z][a-z0-9-]*$/, {
            message: 'Plugin id must be lowercase kebab-case',
        }),
        version: z
            .string()
            .regex(/^\d+\.\d+\.\d+/, { message: 'Version must follow semver' }),
        displayName: z.string().min(1),
        description: z.string().min(1),
        author: z.string().min(1),
        type: z.enum([
            'ui-component',
            'data-provider',
            'auth',
            'analytics',
            'payment',
            'notification',
            'search',
            'media',
            'custom',
        ]),
        tags: z.array(z.string()).optional(),
        icon: z.string().url().optional(),
        artemisVersion: z.string().optional(),
        preview: z.string().min(1),
        theme: z.object({
            controls: z.array(ThemeControlSchema).min(1),
        }),
        backend: PluginBackendSchema.optional(),
        config: z
            .object({
                schema: z.array(PluginConfigFieldSchema),
            })
            .optional(),
    })
    .superRefine((manifest, ctx) => {
        // Validate no duplicate control keys
        const keys = manifest.theme.controls.map((c) => c.key);
        const seen = new Set<string>();
        for (const key of keys) {
            if (seen.has(key)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `Duplicate control key: "${key}"`,
                    path: ['theme', 'controls'],
                });
            }
            seen.add(key);
        }

        // Validate dependsOn references exist
        for (const control of manifest.theme.controls) {
            if (control.dependsOn) {
                if (!seen.has(control.dependsOn.key)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `Control "${control.key}" depends on unknown key "${control.dependsOn.key}"`,
                        path: ['theme', 'controls'],
                    });
                }
            }
        }
    });

// ─── Validate Helper ──────────────────────────────────────────────────────────

export type ValidationResult =
    | { success: true; manifest: ReturnType<typeof ArtemisPluginManifestSchema.parse> }
    | { success: false; errors: string[] };

/**
 * Validate a plugin manifest at runtime (used by Artemis API on plugin install).
 * Returns structured errors instead of throwing.
 */
export function validateManifest(raw: unknown): ValidationResult {
    const result = ArtemisPluginManifestSchema.safeParse(raw);
    if (result.success) {
        return { success: true, manifest: result.data };
    }
    return {
        success: false,
        errors: result.error.issues.map(
            (e) => `[${e.path.join('.')}] ${e.message}`
        ),
    };
}
