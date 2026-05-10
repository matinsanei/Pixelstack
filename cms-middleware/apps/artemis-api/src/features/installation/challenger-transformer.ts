// src/features/installation/challenger-transformer.ts
/*
import _traverse from '@babel/traverse';
const traverse = (typeof _traverse === 'function' ? _traverse : (_traverse as any).default) as typeof _traverse;

import * as t from '@babel/types';
import { externalGlobals } from '../../config/challenger-globals';
import { logger } from '../../config/logger';

/**
 * Helper: transform JSX children (used by both JSXElement and JSXFragment)
 */
/*
function transformChildren(children: any[]): t.Expression[] {
  return children
    .map(child => {
      if (t.isJSXText(child)) {
        const text = child.value.replace(/\s+/g, ' ').trim();
        return text ? t.stringLiteral(text) : t.nullLiteral();
      }
      if (t.isJSXExpressionContainer(child)) {
        const expr = child.expression;
        if (t.isJSXEmptyExpression(expr)) return t.nullLiteral();
        return expr as t.Expression;
      }
      if (t.isJSXElement(child) || t.isJSXFragment(child)) {
        return child as unknown as t.Expression;
      }
      if (t.isJSXSpreadChild(child)) return t.nullLiteral();
      // Catch already-transformed expressions (e.g. CallExpression from previous passes)
      if (t.isExpression(child)) return child;
      return t.nullLiteral();
    })
    .filter(e => !t.isNullLiteral(e)) as t.Expression[];
}

/**
 * یک AST را درجا تغییر می‌دهد:
 * - importهای خارجی را حذف و متغیرهای global را تزریق می‌کند
 * - importهای محلی را به __artemis_require__ تبدیل می‌کند
 * - TypeScript type annotations را پاک می‌کند
 * - JSX را به React.createElement تبدیل می‌کند
 * - JSX Fragments را به React.createElement(React.Fragment, ...) تبدیل می‌کند
 * - Template Literalها را به string concatenation تبدیل می‌کند
 * - Named exports را حذف می‌کند
 */
/*
export function transformModule(
  ast: t.File,
  moduleId: string,
  _allModuleIds: string[]
): t.File {
  logger.debug(`[Transformer] Transforming module: ${moduleId}`);

  // ─── پاس ۱: importهای خارجی ─────────────────────────────────────────────
  traverse(ast, {
    ImportDeclaration(path) {
      const source = path.node.source.value;
      if (source in externalGlobals) {
        const globalName = externalGlobals[source].varName;
        const specifiers = path.node.specifiers;

        if (specifiers.length === 0) {
          path.remove();
          logger.debug(`[Transformer] Removed side-effect import: '${source}'`);
          return;
        }

        const declarations: t.VariableDeclarator[] = [];

        // namespace import: import * as X
        const nsSpec = specifiers.find(s => t.isImportNamespaceSpecifier(s)) as t.ImportNamespaceSpecifier | undefined;
        if (nsSpec) {
          const localName = nsSpec.local.name;
          if (localName !== globalName) {
            declarations.push(
              t.variableDeclarator(t.identifier(localName), t.identifier(globalName))
            );
          }
        } else {
          // default + named
          const defaultSpec = specifiers.find(s => t.isImportDefaultSpecifier(s)) as t.ImportDefaultSpecifier | undefined;
          const namedSpecs = specifiers.filter(s => t.isImportSpecifier(s)) as t.ImportSpecifier[];

          if (defaultSpec) {
            const localName = defaultSpec.local.name;
            if (localName !== globalName) {
              declarations.push(
                t.variableDeclarator(t.identifier(localName), t.identifier(globalName))
              );
            }
          }

          if (namedSpecs.length > 0) {
            const props = namedSpecs.map(s => {
              const importedName = t.isIdentifier(s.imported) ? s.imported.name : s.imported.value;
              return t.objectProperty(t.identifier(importedName), t.identifier(s.local.name), false, true);
            });
            declarations.push(
              t.variableDeclarator(t.objectPattern(props), t.identifier(globalName))
            );
          }
        }

        if (declarations.length > 0) {
          path.replaceWith(t.variableDeclaration('const', declarations));
          logger.debug(`[Transformer] Replaced import '${source}' with global variable(s)`);
        } else {
          path.remove();
          logger.debug(`[Transformer] Removed import '${source}' (no new binding needed)`);
        }
      }
    },
  });

  // ─── پاس ۲: importهای محلی → __artemis_require__ ────────────────────────
  traverse(ast, {
    ImportDeclaration(path) {
      const source = path.node.source.value;
      if (source.startsWith('./') || source.startsWith('../')) {
        const requireCall = t.callExpression(t.identifier('__artemis_require__'), [
          t.stringLiteral(source),
        ]);

        const specifiers = path.node.specifiers;
        if (specifiers.length === 0) {
          path.replaceWith(t.expressionStatement(requireCall));
          logger.debug(`[Transformer] Replaced side-effect local import: '${source}'`);
          return;
        }

        const defaultSpec = specifiers.find(s => t.isImportDefaultSpecifier(s)) as t.ImportDefaultSpecifier | undefined;
        const nsSpec = specifiers.find(s => t.isImportNamespaceSpecifier(s)) as t.ImportNamespaceSpecifier | undefined;
        const namedSpecs = specifiers.filter(s => t.isImportSpecifier(s)) as t.ImportSpecifier[];

        if (nsSpec) {
          path.replaceWith(
            t.variableDeclaration('const', [
              t.variableDeclarator(t.identifier(nsSpec.local.name), requireCall),
            ])
          );
        } else {
          const declarations: t.VariableDeclarator[] = [];
          if (defaultSpec) {
            const memberExpr = t.memberExpression(requireCall, t.identifier('default'));
            declarations.push(t.variableDeclarator(t.identifier(defaultSpec.local.name), memberExpr));
          }
          if (namedSpecs.length > 0) {
            const props = namedSpecs.map(s => {
              const importedName = t.isIdentifier(s.imported) ? s.imported.name : s.imported.value;
              return t.objectProperty(t.identifier(importedName), t.identifier(s.local.name), false, true);
            });
            declarations.push(t.variableDeclarator(t.objectPattern(props), requireCall));
          }
          path.replaceWith(t.variableDeclaration('const', declarations));
        }
        logger.debug(`[Transformer] Converted local import: '${source}'`);
      }
    },
  });

  // ─── پاس ۳: حذف type annotations ────────────────────────────────────────
  traverse(ast, {
    TSTypeAnnotation(path) { path.remove(); },
    TSPropertySignature(path) { path.remove(); },
    TSMethodSignature(path) { path.remove(); },
    TSAsExpression(path) { path.replaceWith(path.node.expression); },
    TSTypeParameterDeclaration(path) { path.remove(); },
    TSTypeParameterInstantiation(path) { path.remove(); },
    TSDeclareFunction(path) { path.remove(); },
    TSInterfaceDeclaration(path) { path.remove(); },
    TSTypeAliasDeclaration(path) { path.remove(); },
    TSEnumDeclaration(path) { path.remove(); },
    TSModuleDeclaration(path) { path.remove(); },
    TSImportEqualsDeclaration(path) { path.remove(); },
    ImportDeclaration(path) {
      if (path.node.importKind === 'type' || path.node.importKind === 'typeof') {
        path.remove();
      }
    },
  });
  logger.debug(`[Transformer] Stripped TypeScript types from module: ${moduleId}`);

  // ─── پاس ۴: تبدیل JSXElement ─────────────────────────────────────────────
  traverse(ast, {
    JSXElement(path) {
      const opening = path.node.openingElement;
      const tagName = opening.name;

      let tagExpr: t.Expression;
      if (t.isJSXIdentifier(tagName)) {
        if (/^[a-z]/.test(tagName.name)) {
          tagExpr = t.stringLiteral(tagName.name);
        } else {
          tagExpr = t.identifier(tagName.name);
        }
      } else if (t.isJSXMemberExpression(tagName)) {
        const objName = (tagName.object as t.JSXIdentifier).name;
        const propName = (tagName.property as t.JSXIdentifier).name;
        tagExpr = t.memberExpression(t.identifier(objName), t.identifier(propName));
      } else {
        logger.warn(`[Transformer] Unknown JSX tag type, falling back to undefined`);
        tagExpr = t.identifier('undefined');
      }

      const attrs = opening.attributes || [];
      const props: t.ObjectProperty[] = [];

      attrs.forEach(attr => {
        if (t.isJSXAttribute(attr)) {
          const name = (attr.name as t.JSXIdentifier).name;
          let value: t.Expression;
          if (attr.value === null) {
            value = t.booleanLiteral(true);
          } else if (t.isJSXExpressionContainer(attr.value)) {
            value = attr.value.expression as t.Expression;
          } else if (t.isStringLiteral(attr.value)) {
            // Collapse whitespace to prevent multiline syntax errors
            const rawText = attr.value.value;
            const cleaned = rawText.replace(/\s+/g, ' ').trim();
            value = t.stringLiteral(cleaned);
          } else {
            value = t.nullLiteral();
          }
          // معتبر بودن نام به عنوان شناسهٔ جاوااسکریپت
          const isValidIdentifier = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name);
          const key = isValidIdentifier ? t.identifier(name) : t.stringLiteral(name);
          props.push(t.objectProperty(key, value));
        } else if (t.isJSXSpreadAttribute(attr)) {
          logger.warn('[Transformer] JSX spread attributes are ignored');
        }
      });

      const childElements = transformChildren(path.node.children);

      const callArgs: t.Expression[] = [tagExpr, t.objectExpression(props)];
      if (childElements.length > 0) {
        callArgs.push(...childElements);
      }

      path.replaceWith(
        t.callExpression(
          t.memberExpression(t.identifier('React'), t.identifier('createElement')),
          callArgs
        )
      );
    },
  });

  // ─── پاس ۴-ب: تبدیل JSXFragment ────────────────────────────────────────
  traverse(ast, {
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
  });

  logger.debug(`[Transformer] JSX transformed in module: ${moduleId}`);

  // ─── پاس ۵: تبدیل export default به module.exports ─────────────────────
  traverse(ast, {
    ExportDefaultDeclaration(path) {
      const decl = path.node.declaration;
      let value: t.Expression;
      if (t.isFunctionDeclaration(decl) || t.isClassDeclaration(decl)) {
        value = t.isFunctionDeclaration(decl)
          ? t.functionExpression(null, decl.params, decl.body)
          : t.classExpression(null, decl.superClass, decl.body, decl.decorators || []);
      } else {
        value = decl as t.Expression;
      }
      path.replaceWith(
        t.expressionStatement(
          t.assignmentExpression(
            '=',
            t.memberExpression(t.identifier('module'), t.identifier('exports')),
            t.objectExpression([t.objectProperty(t.identifier('default'), value)])
          )
        )
      );
      logger.debug(`[Transformer] Converted export default to module.exports in module: ${moduleId}`);
    },
  });

  // ─── پاس ۶: حذف export از named exports ─────────────────────────────────
  traverse(ast, {
    ExportNamedDeclaration(path) {
      if (path.node.declaration) {
        path.replaceWith(path.node.declaration);
      } else if (path.node.specifiers.length > 0) {
        path.remove();
      }
    },
  });

  // ─── پاس ۷: تبدیل Template Literalها به String Concatenation ─────────────
  traverse(ast, {
    TemplateLiteral(path) {
      const quasis = path.node.quasis;
      const expressions = path.node.expressions;

      if (expressions.length === 0) {
        path.replaceWith(t.stringLiteral(quasis[0].value.raw));
        return;
      }

      let result: t.Expression = t.stringLiteral(quasis[0].value.raw);
      for (let i = 0; i < expressions.length; i++) {
        const expr = expressions[i];
        result = t.binaryExpression('+', result, expr as t.Expression);
        if (i + 1 < quasis.length) {
          result = t.binaryExpression('+', result, t.stringLiteral(quasis[i + 1].value.raw));
        }
      }
      path.replaceWith(result);
    },
  });

  // ─── پاس ۸: تبدیل defaultExport = X به module.exports = { default: X } ──
  let hasModuleExports = false;
  traverse(ast, {
    ExpressionStatement(path) {
      const expr = path.node.expression;
      if (
        t.isAssignmentExpression(expr) &&
        t.isMemberExpression(expr.left) &&
        t.isIdentifier(expr.left.object) &&
        expr.left.object.name === 'module' &&
        t.isIdentifier(expr.left.property) &&
        expr.left.property.name === 'exports'
      ) {
        hasModuleExports = true;
        path.skip();
      }
    },
  });

  if (!hasModuleExports) {
    traverse(ast, {
      ExpressionStatement(path) {
        const expr = path.node.expression;
        if (
          t.isAssignmentExpression(expr) &&
          t.isIdentifier(expr.left) &&
          expr.left.name === 'defaultExport'
        ) {
          const value = expr.right;
          path.replaceWith(
            t.expressionStatement(
              t.assignmentExpression(
                '=',
                t.memberExpression(t.identifier('module'), t.identifier('exports')),
                t.objectExpression([t.objectProperty(t.identifier('default'), value)])
              )
            )
          );
          path.skip();
        }
      },
    });
  }

  return ast;
}*/
// src/features/installation/challenger-transformer.ts
// This file is now a thin re-export of the modular transform pipeline.
// It exists solely for backward compatibility with existing imports.
export { transformModule } from './transform/transform-pipeline';