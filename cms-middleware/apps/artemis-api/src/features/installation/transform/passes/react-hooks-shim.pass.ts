// src/features/installation/transform/passes/react-hooks-shim.pass.ts
import type { TransformPass } from '../types';
import * as t from '@babel/types';
import { logger } from '../../../../config/logger';

// Hooks the feed composer's target React runtime exposes globally.
const REACT_HOOKS = new Set([
  'useState',
  'useEffect',
  'useMemo',
  'useCallback',
  'useRef',
  'useReducer',
  'useContext',
  'useLayoutEffect',
  'useId',
  'useTransition',
  'useDeferredValue',
  'useSyncExternalStore',
  'useInsertionEffect',
  'useImperativeHandle',
  'useOptimistic',
  'useActionState',
]);

/**
 * The composer prompt tells the AI "React 18 and its hooks are GLOBAL — no
 * react import", so generated Component.tsx may use bare `useMemo`/`useState`
 * WITHOUT importing react. The bundle executes as a plain function body where
 * only `React` (and mapped deps) are in scope — a bare hook name then throws
 * `ReferenceError: <hook> is not defined` at render time.
 *
 * This pass scans for UNBOUND hook identifiers (after external-imports has
 * already rewritten explicit `import { useMemo } from 'react'` into a scoped
 * destructuring) and prepends one `const { ... } = React;` for exactly the
 * missing names. No-op when the code already binds its hooks.
 */
export const reactHooksShimPass: TransformPass = {
  name: 'react-hooks-shim',
  visitor: {
    Program: {
      exit(programPath) {
        const missing = new Set<string>();
        programPath.traverse({
          Identifier(idPath) {
            const name = idPath.node.name;
            if (!REACT_HOOKS.has(name)) return;
            // Skip non-value positions: React.useState member props,
            // non-computed object keys, property access shorthand.
            const parent = idPath.parentPath;
            if (parent.isMemberExpression() && parent.node.property === idPath.node && !parent.node.computed) return;
            if (parent.isObjectProperty() && !parent.node.computed && parent.node.key === idPath.node) return;
            if (parent.isJSXAttribute()) return;
            if (parent.isTypeAlias?.() || parent.isTSTypeReference?.()) return;
            if (idPath.scope.hasBinding(name)) return;
            missing.add(name);
          },
        });
        if (missing.size === 0) return;
        const names = [...missing].sort();
        const props = names.map((n) => t.objectProperty(t.identifier(n), t.identifier(n), false, true));
        programPath.node.body.unshift(
          t.variableDeclaration('const', [t.variableDeclarator(t.objectPattern(props), t.identifier('React'))]),
        );
        logger.info({ hooks: names }, '[Transformer] Injected React hook destructuring for unbound hook names');
      },
    },
  },
};
