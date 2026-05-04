// src/features/installation/challenger-parser.ts
import { parse } from '@babel/parser';

import _traverse from '@babel/traverse';
const traverse = (typeof _traverse === 'function' ? _traverse : (_traverse as any).default) as typeof _traverse;

import * as t from '@babel/types';
import { externalGlobals } from '../../config/challenger-globals';
import { logger } from '../../config/logger';

export interface DependencyInfo {
  ast: t.File;
  external: {
    source: string;
    specifiers: t.ImportDeclaration['specifiers'];
  }[];
  local: string[];
}

export function parseCode(code: string, filePath?: string): DependencyInfo {
  try {
    const ast = parse(code, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript'],
    });

    const external: DependencyInfo['external'] = [];
    const local: string[] = [];

    traverse(ast, {
      ImportDeclaration(path) {
        const source = path.node.source.value;
        if (source in externalGlobals) {
          external.push({
            source,
            specifiers: path.node.specifiers,
          });
          logger.debug(
            `[Parser] Found external import: '${source}' in ${filePath || 'code'}`
          );
        } else if (source.startsWith('./') || source.startsWith('../')) {
          local.push(source);
          logger.debug(
            `[Parser] Found local import: '${source}' in ${filePath || 'code'}`
          );
        } else {
          logger.warn(
            `[Parser] Unknown import (will be ignored): '${source}' in ${filePath || 'code'}`
          );
        }
      },
    });

    return { ast, external, local };
  } catch (err: any) {
    logger.error({ err, componentCode: code?.slice(0, 200) }, 'Failed to parse code');
    throw new Error(`Parsing failed: ${err.message}`);
  }
}