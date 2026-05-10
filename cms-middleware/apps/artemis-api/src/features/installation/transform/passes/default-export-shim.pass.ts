// src/features/installation/transform/passes/default-export-shim.pass.ts
import type { TransformPass } from '../types';
import * as t from '@babel/types';

export const defaultExportShimPass: TransformPass = {
  name: 'default-export-shim',
  visitor: {
    Program: {
      exit(path) {
        // Check if module.exports already exists anywhere in the AST
        let hasModuleExports = false;
        path.traverse({
          ExpressionStatement(innerPath) {
            const expr = innerPath.node.expression;
            if (
              t.isAssignmentExpression(expr) &&
              t.isMemberExpression(expr.left) &&
              t.isIdentifier(expr.left.object) &&
              expr.left.object.name === 'module' &&
              t.isIdentifier(expr.left.property) &&
              expr.left.property.name === 'exports'
            ) {
              hasModuleExports = true;
              innerPath.stop();
            }
          },
        });

        if (hasModuleExports) return;

        // Transform `defaultExport = X` -> `module.exports = { default: X }`
        path.traverse({
          ExpressionStatement(innerPath) {
            const expr = innerPath.node.expression;
            if (
              t.isAssignmentExpression(expr) &&
              t.isIdentifier(expr.left) &&
              expr.left.name === 'defaultExport'
            ) {
              innerPath.replaceWith(
                t.expressionStatement(
                  t.assignmentExpression(
                    '=',
                    t.memberExpression(t.identifier('module'), t.identifier('exports')),
                    t.objectExpression([
                      t.objectProperty(t.identifier('default'), expr.right),
                    ])
                  )
                )
              );
              innerPath.skip();
            }
          },
        });
      },
    },
  },
};