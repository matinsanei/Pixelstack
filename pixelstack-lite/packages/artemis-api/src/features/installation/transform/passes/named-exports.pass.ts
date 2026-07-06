// src/features/installation/transform/passes/named-exports.pass.ts
import type { TransformPass } from '../types';
import * as t from '@babel/types';
import { logger } from '../../../../config/logger';

export const namedExportsPass: TransformPass = {
  name: 'named-exports',
  visitor: {
    Program(path) {
      const namedExportBindings: t.ObjectProperty[] = [];

      // اول تمام ExportNamedDeclarationها را پردازش کن
      path.traverse({
        ExportNamedDeclaration(innerPath) {
          if (innerPath.node.declaration) {
            // نمونه: export const X = ...   یا   export function X() ...
            const decl = innerPath.node.declaration;
            if (t.isVariableDeclaration(decl)) {
              // می‌تواند چندین declarator داشته باشد
              for (const declarator of decl.declarations) {
                if (t.isIdentifier(declarator.id)) {
                  const name = declarator.id.name;
                  namedExportBindings.push(
                    t.objectProperty(t.identifier(name), t.identifier(name), false, true)
                  );
                }
              }
              // جایگزینی: فقط خود اعلان (بدون export)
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
              // سایر اشکال: فقط اعلان را نگه دار
              innerPath.replaceWith(decl as any);
            }
          } else if (innerPath.node.specifiers.length > 0) {
            // export { X, Y } یا export { X as Y }
            // اینها را به سادگی حذف می‌کنیم چون bindingها از قبل وجود دارند
            innerPath.remove();
          }
        },
      });

      // اگر هیچ named exportی وجود نداشت، کاری نکن
      if (namedExportBindings.length === 0) return;

      // حالا بررسی کن که آیا از قبل یک module.exports وجود دارد؟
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
        // اگر module.exports از قبل وجود دارد (مثلاً توسط export default ساخته شده)،
        // named exports را به آن اضافه کن
        // به‌جای پیچیدگی زیاد، فعلاً خطا می‌دهیم که خودت مدیریت کنی.
        logger.warn(
          '[named-exports] module.exports already exists; named exports will be merged manually (not yet implemented)'
        );
        return;
      }

      // ساختن statement نهایی: module.exports = { name1, name2, ... }
      const exportStatement = t.expressionStatement(
        t.assignmentExpression(
          '=',
          t.memberExpression(t.identifier('module'), t.identifier('exports')),
          t.objectExpression(namedExportBindings)
        )
      );

      // اضافه کردن به انتهای body برنامه
      path.node.body.push(exportStatement);
    },
  },
};