// src/features/installation/transform/passes/strip-types.pass.ts
import type { TransformPass } from '../types';

export const stripTypesPass: TransformPass = {
  name: 'strip-types',
  visitor: {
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
  },
};