// src/features/installation/transform/passes/extract-external-deps.pass.ts
import * as t from '@babel/types';
import type { TransformPass } from '../types';
import { externalGlobals } from '../../../../config/challenger-globals';

/**
 * Extracts bare imports (external dependencies) and CSS side-effect imports.
 * Replaces them with variable declarations mapped from `__artemis_deps__`.
 * Example: `import * as THREE from 'three'` -> `const THREE = __artemis_deps__["three"];`
 */
export const extractExternalDepsPass: TransformPass = {
  name: 'extract-external-deps',
  visitor: {
    ImportDeclaration(path, state: any) {
      const source = path.node.source.value;

      // Skip local imports and predefined globals like 'react'
      if (source.startsWith('.') || source.startsWith('/') || source in externalGlobals) {
        return;
      }

      // Initialize the collected dependencies array on state if not present
      if (!state.externalDeps) {
        state.externalDeps = [];
      }
      state.externalDeps.push(source);

      // Handle CSS side-effect imports: `import 'swiper/css';`
      if (path.node.specifiers.length === 0 && source.endsWith('.css')) {
        path.remove();
        return;
      }

      // Replace generic imports with destructured / direct assignments from __artemis_deps__
      const declarations: t.VariableDeclarator[] = [];
      const depsObject = t.memberExpression(
        t.identifier('__artemis_deps__'),
        t.stringLiteral(source),
        true
      );

      let hasNamespace = false;
      let namespaceId: t.Identifier | null = null;
      let hasDefault = false;
      let defaultId: t.Identifier | null = null;
      const namedImports: t.ObjectProperty[] = [];

      path.node.specifiers.forEach((specifier) => {
        if (t.isImportNamespaceSpecifier(specifier)) {
          hasNamespace = true;
          namespaceId = specifier.local;
        } else if (t.isImportDefaultSpecifier(specifier)) {
          hasDefault = true;
          defaultId = specifier.local;
        } else if (t.isImportSpecifier(specifier)) {
          namedImports.push(
            t.objectProperty(
              t.isIdentifier(specifier.imported) ? specifier.imported : t.identifier(specifier.imported.value),
              specifier.local,
              false,
              specifier.local.name === (t.isIdentifier(specifier.imported) ? specifier.imported.name : specifier.imported.value)
            )
          );
        }
      });

      if (hasNamespace && namespaceId) {
        // const THREE = __artemis_deps__["three"];
        declarations.push(t.variableDeclarator(namespaceId, depsObject));
      } else {
        if (hasDefault && defaultId) {
          // const SwiperDefault = __artemis_deps__["swiper"].default;
          // Note: for simplicity in ESM, the default export is often on `.default`
          declarations.push(
            t.variableDeclarator(
              defaultId,
              t.memberExpression(depsObject, t.identifier('default'))
            )
          );
        }
        if (namedImports.length > 0) {
          // const { Swiper, SwiperSlide } = __artemis_deps__["swiper/react"];
          declarations.push(
            t.variableDeclarator(
              t.objectPattern(namedImports),
              depsObject
            )
          );
        }
      }

      if (declarations.length > 0) {
        path.replaceWith(t.variableDeclaration('const', declarations));
      } else {
        path.remove();
      }
    },
  },
};
