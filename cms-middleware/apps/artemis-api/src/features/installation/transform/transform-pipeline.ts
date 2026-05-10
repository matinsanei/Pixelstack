// src/features/installation/transform/transform-pipeline.ts
import _traverse from '@babel/traverse';
const traverse = (typeof _traverse === 'function' ? _traverse : (_traverse as any).default) as typeof _traverse;
import type { TransformPass } from './types';
import { externalImportsPass } from './passes/external-imports.pass';
import { localImportsPass } from './passes/local-imports.pass';
import { stripTypesPass } from './passes/strip-types.pass';
import { jsxElementPass } from './passes/jsx-element.pass';
import { jsxFragmentPass } from './passes/jsx-fragment.pass';
import { exportDefaultPass } from './passes/export-default.pass';
import { namedExportsPass } from './passes/named-exports.pass';
import { templateLiteralsPass } from './passes/template-literals.pass';
import { defaultExportShimPass } from './passes/default-export-shim.pass';
import * as t from '@babel/types';
import { logger } from '../../../config/logger';

export class TransformPipeline {
  private passes: TransformPass[];

  constructor(passes?: TransformPass[]) {
    this.passes = passes ?? [
      externalImportsPass,
      localImportsPass,
      stripTypesPass,
      jsxElementPass,
      jsxFragmentPass,
      exportDefaultPass,
      namedExportsPass,
      templateLiteralsPass,
      defaultExportShimPass,
    ];
  }

  apply(ast: t.File, moduleId: string): t.File {
    for (const pass of this.passes) {
      logger.debug(`[Pipeline] Running pass: ${pass.name}`);
      traverse(ast, pass.visitor);
    }
    return ast;
  }
}

// Default pipeline instance
const defaultPipeline = new TransformPipeline();

export function transformModule(
  ast: t.File,
  moduleId: string,
  _allModuleIds: string[]
): t.File {
  logger.debug(`[Transformer] Transforming module: ${moduleId}`);
  return defaultPipeline.apply(ast, moduleId);
}