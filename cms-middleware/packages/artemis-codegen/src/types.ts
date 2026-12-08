/**
 * @file types.ts
 * @description Type definitions for code generation
 */

export type { AnyElement } from 'artemis-core/src/types';

/**
 * Code generation options
 */
export interface CodeGenOptions {
  /** Output language */
  language: 'jsx' | 'tsx';
  /** Use TypeScript */
  typescript: boolean;
  /** Format with Prettier */
  format: boolean;
  /** Include imports */
  includeImports: boolean;
  /** Style approach */
  styleApproach: 'tailwind' | 'css-modules' | 'inline' | 'css-variables';
  /** Component name */
  componentName: string;
  /** Export type */
  exportType: 'default' | 'named';
  /** SSR safe mode */
  ssrSafe: boolean;
  /** Next.js optimization */
  nextjs: boolean;
  /** Include comments */
  includeComments: boolean;
}

/**
 * Generated code result
 */
export interface GeneratedCode {
  /** Generated code string */
  code: string;
  /** Required imports */
  imports: Set<string>;
  /** CSS variables used */
  cssVariables: Set<string>;
  /** External packages used */
  packages: Set<string>;
  /** Errors encountered */
  errors: string[];
  /** Warnings */
  warnings: string[];
}

/**
 * Import statement
 */
export interface ImportStatement {
  /** Package name */
  from: string;
  /** Named imports */
  named: string[];
  /** Default import */
  default?: string;
  /** Type-only import */
  typeOnly: boolean;
}

/**
 * Style declaration
 */
export interface StyleDeclaration {
  /** Property name */
  property: string;
  /** Value */
  value: string;
  /** Is CSS variable */
  isCssVariable: boolean;
}

/**
 * JSX attribute
 */
export interface JSXAttribute {
  /** Attribute name */
  name: string;
  /** Attribute value */
  value: string | number | boolean | null;
  /** Is expression */
  isExpression: boolean;
}
