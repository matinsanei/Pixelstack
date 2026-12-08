// src/features/installation/transform/passes/tailwind-to-inline.pass.ts
import { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { createGenerator } from '@unocss/core';
import presetWind from '@unocss/preset-wind';
import { logger } from '../../../../config/logger';

// Standard Artemis Theme (Must match css-extractor.service.ts for consistency)
const ARTEMIS_THEME = {
  colors: {
    slate: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-slate-${s})`])),
    gray: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-gray-${s})`])),
    zinc: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-zinc-${s})`])),
    neutral: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-neutral-${s})`])),
    stone: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-stone-${s})`])),
    red: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-red-${s})`])),
    orange: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-orange-${s})`])),
    amber: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-amber-${s})`])),
    yellow: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-yellow-${s})`])),
    lime: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-lime-${s})`])),
    green: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-green-${s})`])),
    emerald: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-emerald-${s})`])),
    teal: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-teal-${s})`])),
    cyan: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-cyan-${s})`])),
    sky: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-sky-${s})`])),
    blue: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-blue-${s})`])),
    indigo: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-indigo-${s})`])),
    violet: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-violet-${s})`])),
    purple: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-purple-${s})`])),
    fuchsia: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-fuchsia-${s})`])),
    pink: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-pink-${s})`])),
    rose: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-rose-${s})`])),
    white: 'var(--art-white)',
    black: 'var(--art-black)',
  },
};

let generator: any = null;
const RESOLUTION_CACHE = new Map<string, Record<string, string>>();

async function getGenerator() {
  if (!generator) {
    generator = createGenerator({
      presets: [presetWind({ preflight: false })],
      theme: ARTEMIS_THEME,
    } as any);
  }
  return generator;
}

/**
 * Converts a CSS property name to camelCase for React's style object.
 * e.g., 'background-color' -> 'backgroundColor'
 */
function toCamelCase(str: string): string {
  return str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
}

const VALID_JS_IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * Parses CSS rule values and maps them to a style object.
 * This version uses a more robust regex that ignores selectors.
 * Includes a cache to avoid redundant generator calls.
 */
async function resolveClassesToStyle(classes: string): Promise<Record<string, string>> {
  const trimmedClasses = classes.trim();
  if (!trimmedClasses) return {};

  if (RESOLUTION_CACHE.has(trimmedClasses)) {
    return RESOLUTION_CACHE.get(trimmedClasses)!;
  }

  const gen = await getGenerator();
  const { css } = await gen.generate(trimmedClasses, { preflights: false });
  
  const style: Record<string, string> = {};
  
  // Regex to match anything inside curly braces { ... }
  // Added 's' flag (dotAll) to handle multiline CSS blocks from UnoCSS
  const blockRegex = /\{([^}]+)\}/gs;
  let blockMatch;

  while ((blockMatch = blockRegex.exec(css)) !== null) {
    const declarations = blockMatch[1].split(';');
    for (const declaration of declarations) {
      if (!declaration.includes(':')) continue;
      
      const [rawProp, ...valueParts] = declaration.split(':');
      const raw = rawProp.trim();
      const value = valueParts.join(':').trim();
      if (!raw || !value) continue;

      // CSS custom properties (--un-*, --tw-*) define variables that later
      // var() references depend on; keep the dash-prefixed name verbatim.
      // They are emitted as quoted keys, never as bare identifiers.
      if (raw.startsWith('--')) {
        style[raw] = value;
        continue;
      }

      const prop = toCamelCase(raw);
      if (prop.startsWith('-')) continue;

      style[prop] = value;
      
      // Filter out non-inline-friendly properties or complex values if needed
      if (prop && value) {
        style[prop] = value;
      }
    }
  }
  
  RESOLUTION_CACHE.set(trimmedClasses, style);
  return style;
}

/**
 * Filters out classes that cannot be converted to inline styles.
 * These include pseudo-classes (:hover, :focus), responsive prefixes (md:, lg:),
 * dark mode (dark:), and other state-dependent utilities.
 */
function filterInlineableClasses(classes: string): string {
  return classes
    .split(/\s+/)
    .filter(cls => {
      // Skip empty
      if (!cls) return false;
      // Skip pseudo-classes: hover:, focus:, active:, etc.
      if (/^(hover|focus|active|visited|first|last|odd|even|disabled|checked|placeholder|file|peer|group|has|not|is|where):/.test(cls)) return false;
      // Skip responsive prefixes: sm:, md:, lg:, xl:, 2xl:
      if (/^(sm|md|lg|xl|2xl):/.test(cls)) return false;
      // Skip dark mode: dark:
      if (/^dark:/.test(cls)) return false;
      // Skip print: and other at-rules
      if (/^(print|motion|contrast|reduced|forced):/.test(cls)) return false;
      // Skip data- attributes: data-[...]:
      if (/^data-/.test(cls)) return false;
      // Skip peer- and group- variants
      if (/^(peer|group)[-[]/.test(cls)) return false;
      return true;
    })
    .join(' ');
}

/**
 * Tailwind-to-Inline Style Pass - Enterprise Edition
 * 
 * DESIGN RATIONALE:
 * - Dynamic Atomic Isolation: Converting Tailwind to inline styles removes the need for 
 *   external CSS files for basic styling, ensuring zero CLS and zero conflicts.
 * - Limitations: Pseudo-classes (:hover), Media Queries (@media), and Animations (@keyframes) 
 *   cannot be inlined. For these, plugins should use standard CSS scoping.
 * 
 * IMPLEMENTATION:
 * Replaces JSX className attributes with inline style objects.
 */
export async function tailwindToInlinePass(ast: t.File, state: { useTailwindInline?: boolean }) {
  if (!state.useTailwindInline) return;

  const { default: traverse } = await import('@babel/traverse');

  const jsxElements: NodePath<t.JSXOpeningElement>[] = [];

  traverse(ast, {
    JSXOpeningElement(path) {
      jsxElements.push(path);
    },
  });

  for (const path of jsxElements) {
    const attributes = path.node.attributes;
    const classNameAttrIndex = attributes.findIndex(
      (attr) => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === 'className'
    );

    if (classNameAttrIndex === -1) continue;

    const classNameAttr = attributes[classNameAttrIndex] as t.JSXAttribute;
    let classValue: string | null = null;
    let fallbackClasses: t.Expression | null = null;

    // Case 1: Simple string literal className="p-4"
    if (t.isStringLiteral(classNameAttr.value)) {
      classValue = classNameAttr.value.value;
    } 
    // Case 2: Expression container className={"p-4"}
    else if (t.isJSXExpressionContainer(classNameAttr.value)) {
      const expr = classNameAttr.value.expression;
      
      if (t.isStringLiteral(expr)) {
        classValue = expr.value;
      } 
      // Case 3: Template literal className={`p-4 ${dynamic}`}
      // We extract the static part and leave the dynamic part for the className attribute
      else if (t.isTemplateLiteral(expr)) {
        classValue = expr.quasis.map(q => q.value.cooked).join(' ').trim();
        // If there are expressions, we can't fully inline everything
        if (expr.expressions.length > 0) {
           fallbackClasses = expr;
        }
      }
    }

    if (!classValue) continue;

    // Filter out non-inlineable classes (hover:, md:, dark:, etc.)
    const inlineableClasses = filterInlineableClasses(classValue);
    if (!inlineableClasses) continue;

    try {
      const styles = await resolveClassesToStyle(inlineableClasses);
      if (Object.keys(styles).length === 0) continue;

      // Find or create 'style' attribute
      const styleAttrIndex = attributes.findIndex(
        (attr) => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === 'style'
      );

      const styleObjectProps = Object.entries(styles).map(([prop, value]) =>
        t.objectProperty(
          VALID_JS_IDENTIFIER.test(prop) ? t.identifier(prop) : t.stringLiteral(prop),
          t.stringLiteral(value)
        )
      );

      if (styleAttrIndex !== -1) {
        const existingStyleAttr = attributes[styleAttrIndex] as t.JSXAttribute;
        if (t.isJSXExpressionContainer(existingStyleAttr.value) && t.isObjectExpression(existingStyleAttr.value.expression)) {
          // Merge with existing style object (last one wins, so our inlined styles take precedence)
          existingStyleAttr.value.expression.properties.push(...styleObjectProps);
        }
      } else {
        // Create new style attribute
        attributes.push(
          t.jsxAttribute(
            t.jsxIdentifier('style'),
            t.jsxExpressionContainer(t.objectExpression(styleObjectProps))
          )
        );
      }

      // If we have dynamic parts, keep them in a cleaned-up className attribute
      if (fallbackClasses) {
         classNameAttr.value = t.jsxExpressionContainer(fallbackClasses);
      } else {
         // Remove className attribute entirely if fully inlined
         attributes.splice(classNameAttrIndex, 1);
      }
      
      logger.debug({ classes: classValue, inlined: Object.keys(styles).length }, '[Tailwind Pass] Processed classes');
    } catch (err) {
      logger.warn({ err, classes: classValue }, '[Tailwind Pass] Failed to resolve classes');
    }
  }
}
