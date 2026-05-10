// src/features/installation/transform/passes/external-imports.pass.ts
import type { TransformPass } from '../types';
import { externalGlobals } from '../../../../config/challenger-globals';
import * as t from '@babel/types';
import { logger } from '../../../../config/logger';

export const externalImportsPass: TransformPass = {
  name: 'external-imports',
  visitor: {
    ImportDeclaration(path) {
      const source = path.node.source.value;
      if (!(source in externalGlobals)) return;

      const globalName = externalGlobals[source].varName;
      const specifiers = path.node.specifiers;

      if (specifiers.length === 0) {
        path.remove();
        logger.debug(`[Transformer] Removed side-effect import: '${source}'`);
        return;
      }

      const declarations: t.VariableDeclarator[] = [];

      // namespace import: import * as X
      const nsSpec = specifiers.find(s => t.isImportNamespaceSpecifier(s)) as
        | t.ImportNamespaceSpecifier
        | undefined;
      if (nsSpec) {
        const localName = nsSpec.local.name;
        if (localName !== globalName) {
          declarations.push(
            t.variableDeclarator(t.identifier(localName), t.identifier(globalName))
          );
        }
      } else {
        const defaultSpec = specifiers.find(s => t.isImportDefaultSpecifier(s)) as
          | t.ImportDefaultSpecifier
          | undefined;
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
            return t.objectProperty(
              t.identifier(importedName),
              t.identifier(s.local.name),
              false,
              true
            );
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
    },
  },
};