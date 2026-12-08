// src/features/installation/transform/transform-pipeline.ts
import _traverse from '@babel/traverse';
const traverse = (typeof _traverse === 'function' ? _traverse : (_traverse as any).default) as typeof _traverse;
import type { TransformPass } from './types';
import { externalImportsPass } from './passes/external-imports.pass';
import { localImportsPass } from './passes/local-imports.pass';
import { stripTypesPass } from './passes/strip-types.pass';
import { reactHooksShimPass } from './passes/react-hooks-shim.pass';
import { jsxElementPass } from './passes/jsx-element.pass';
import { jsxFragmentPass } from './passes/jsx-fragment.pass';
import { exportDefaultPass } from './passes/export-default.pass';
import { namedExportsPass } from './passes/named-exports.pass';
import { templateLiteralsPass } from './passes/template-literals.pass';
import { defaultExportShimPass } from './passes/default-export-shim.pass';
import { extractExternalDepsPass } from './passes/extract-external-deps.pass';
import { tailwindToInlinePass } from './passes/tailwind-to-inline.pass';
import * as t from '@babel/types';
import { logger } from '../../../config/logger';

export class TransformPipeline {
  private passes: TransformPass[];

  constructor(passes?: TransformPass[]) {
    this.passes = passes ?? [
      externalImportsPass,
      // The shim MUST run right after external-imports: it only injects
      // destructuring for hook names still unbound at that point, so code
      // with explicit `import { useMemo } from 'react'` is untouched.
      reactHooksShimPass,
      extractExternalDepsPass,
      localImportsPass,
      stripTypesPass,
      // NOTE: tailwind-to-inline runs BEFORE jsx-element pass
      // because it needs to access JSX nodes (className attributes)
      jsxElementPass,
      jsxFragmentPass,
      exportDefaultPass,
      namedExportsPass,
      templateLiteralsPass,
      defaultExportShimPass,
    ];
  }

  async apply(ast: t.File, moduleId: string, state: any = {}): Promise<t.File> {
    // CRITICAL ORDER: tailwind-to-inline MUST run before jsx-element pass
    // because it needs to access JSX className attributes directly.
    // After jsx-element pass converts JSX to React.createElement(), the
    // className attributes become string props — much harder to process.
    if (state.useTailwindInline) {
      logger.debug('[Pipeline] Running Enterprise pass: tailwind-to-inline (pre-JSX)');
      await tailwindToInlinePass(ast, state);
    }

    // Run standard synchronous passes
    for (const pass of this.passes) {
      logger.debug(`[Pipeline] Running pass: ${pass.name}`);
      traverse(ast, pass.visitor, undefined, state);
    }

    return ast;
  }
}

// Default pipeline instance
const defaultPipeline = new TransformPipeline();

export async function transformModule(
  ast: t.File,
  moduleId: string,
  _allModuleIds: string[],
  state: any = {}
): Promise<t.File> {
  logger.debug(`[Transformer] Transforming module: ${moduleId}`);
  return await defaultPipeline.apply(ast, moduleId, state);
}
