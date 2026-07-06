// src/features/installation/transform/passes/jsx-fragment.pass.ts
import type { TransformPass } from '../types';
import * as t from '@babel/types';
import { logger } from '../../../../config/logger';
import { transformChildren } from '../helpers/transform-children';

export const jsxFragmentPass: TransformPass = {
  name: 'jsx-fragment',
  visitor: {
    JSXFragment(path) {
      const childElements = transformChildren(path.node.children);
      path.replaceWith(
        t.callExpression(
          t.memberExpression(t.identifier('React'), t.identifier('createElement')),
          [
            t.memberExpression(t.identifier('React'), t.identifier('Fragment')),
            t.nullLiteral(),
            ...childElements,
          ]
        )
      );
      logger.debug('[Transformer] Transformed JSX Fragment');
    },
  },
};