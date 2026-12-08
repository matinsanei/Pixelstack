// src/features/installation/transform/passes/named-exports.pass.ts
import type { TransformPass } from '../types';
import * as t from '@babel/types';
import { logger } from '../../../../config/logger';

export const namedExportsPass: TransformPass = {
  name: 'named-exports',
  visitor: {
    Program(path) {
      const namedExportBindings: t.ObjectProperty[] = [];

      path.traverse({
        ExportNamedDeclaration(innerPath) {
          if (innerPath.node.declaration) {
            const decl = innerPath.node.declaration;
            if (t.isVariableDeclaration(decl)) {
              for (const declarator of decl.declarations) {
                if (t.isIdentifier(declarator.id)) {
                  const name = declarator.id.name;
                  namedExportBindings.push(
                    t.objectProperty(t.identifier(name), t.identifier(name), false, true)
                  );
                }
              }
              innerPath.replaceWith(decl);
            } else if (t.isFunctionDeclaration(decl) && decl.id) {
              namedExportBindings.push(
                t.objectProperty(
                  t.identifier(decl.id.name),
                  t.identifier(decl.id.name),
                  false,
                  true
                )
              );
              innerPath.replaceWith(decl);
            } else if (t.isClassDeclaration(decl) && decl.id) {
              namedExportBindings.push(
                t.objectProperty(
                  t.identifier(decl.id.name),
                  t.identifier(decl.id.name),
                  false,
                  true
                )
              );
              innerPath.replaceWith(decl);
            } else {
              innerPath.replaceWith(decl as any);
            }
          } else if (innerPath.node.specifiers.length > 0) {
            innerPath.remove();
          }
        },
      });

      if (namedExportBindings.length === 0) return;

      let hasModuleExports = false;
      path.traverse({
        ExpressionStatement(innerPath) {
          const expr = innerPath.node.expression;
          if (
            t.isAssignmentExpression(expr) &&
            t.isMemberExpression(expr.left) &&
            t.isIdentifier(expr.left.object, { name: 'module' }) &&
            t.isIdentifier(expr.left.property, { name: 'exports' })
          ) {
            hasModuleExports = true;
            innerPath.stop();
          }
        },
      });

      if (hasModuleExports) {
        logger.warn(
          '[named-exports] module.exports already exists; named exports will be merged manually (not yet implemented)'
        );
        return;
      }

      const exportStatement = t.expressionStatement(
        t.assignmentExpression(
          '=',
          t.memberExpression(t.identifier('module'), t.identifier('exports')),
          t.objectExpression(namedExportBindings)
        )
      );

      path.node.body.push(exportStatement);
    },
  },
};