/**
 * @fileoverview AST-based Code Generator - Next.js App Router Optimized
 * @module codegen/generator
 * 
 * Production-grade React/Next.js code generator using Babel AST.
 * Converts JSON element tree to clean, type-safe TypeScript code.
 * 
 * Features:
 * - Next.js 14+ App Router (RSC + Client Components)
 * - Automatic "use client" injection for interactive components
 * - PixelStack component registry integration
 * - Design tokens → CSS variables mapping
 * - Absolute imports with @/ aliases
 */

import * as t from '@babel/types';
import babelGenerate from '@babel/generator';
import type { Element, CanvasState } from '../schemas/canvas.js';
import { CodeGenerationError } from '../errors/AppError.js';
import { logger } from '../config/logger.js';
import { componentRegistry } from '../services/component-registry.service.js';
import type { DesignTokens, ComponentImport } from '../types/registry.js';
import { sanitizeClassName } from '../utils/sanitize.js';

export interface GeneratorOptions {
  typescript: boolean;
  framework: 'react' | 'next' | 'nextjs';
  styleMethod: 'tailwind' | 'css-modules' | 'styled-components';
  serverComponent: boolean;
  includeComments: boolean;
  minify: boolean;
  formatting?: {
    semi: boolean;
    singleQuote: boolean;
    tabWidth: number;
  };
  /** Design tokens from Strapi */
  designTokens?: DesignTokens;
  /** Use absolute imports with @/ alias */
  useAbsoluteImports?: boolean;
}

/** Interactive props that require "use client" directive */
const CLIENT_SIDE_PROPS = new Set([
  'onClick',
  'onChange',
  'onSubmit',
  'onFocus',
  'onBlur',
  'onMouseEnter',
  'onMouseLeave',
  'onKeyDown',
  'onKeyUp',
  'onInput',
  'onScroll',
  'onLoad',
  'onError',
]);

/** Interactive element types that require "use client" */
const CLIENT_SIDE_ELEMENTS = new Set([
  'input',
  'button',
  'form',
  'select',
  'textarea',
]);

export class CodeGenerator {
  private options: GeneratorOptions;
  private componentName: string;
  private imports: Set<string>;
  private componentImports: Map<string, ComponentImport>;
  private styleImports: Set<string>;
  private requiresClientDirective: boolean;
  private cssVariables: Map<string, string>;

  constructor(options: Partial<GeneratorOptions> = {}) {
    this.options = {
      typescript: options.typescript ?? true,
      framework: options.framework ?? 'nextjs',
      styleMethod: options.styleMethod ?? 'tailwind',
      serverComponent: options.serverComponent ?? true,
      includeComments: options.includeComments ?? false,
      minify: options.minify ?? false,
      useAbsoluteImports: options.useAbsoluteImports ?? true,
      designTokens: options.designTokens,
      formatting: {
        semi: options.formatting?.semi ?? true,
        singleQuote: options.formatting?.singleQuote ?? true,
        tabWidth: options.formatting?.tabWidth ?? 2,
      },
    };
    this.imports = new Set();
    this.componentImports = new Map();
    this.styleImports = new Set();
    this.componentName = 'GeneratedComponent';
    this.requiresClientDirective = false;
    this.cssVariables = new Map();
  }

  /**
   * Generate React/Next.js code from Canvas state
   */
  async generate(canvasState: CanvasState): Promise<string> {
    const startTime = Date.now();
    
    try {
      console.log('🔍 Generator starting...', { canvasState });
      
      this.componentName = this.sanitizeComponentName(canvasState.name);
      this.imports.clear();
      this.componentImports.clear();
      this.styleImports.clear();
      this.requiresClientDirective = false;
      this.cssVariables.clear();

      console.log('✅ Initialization complete');

      // Process design tokens to CSS variables
      if (canvasState.designTokens || this.options.designTokens) {
        console.log('🎨 Processing design tokens...');
        this.processDesignTokens(canvasState.designTokens || this.options.designTokens!);
      }

      // Analyze component tree for client-side requirements
      console.log('🔍 Analyzing client requirements...');
      this.analyzeClientRequirements(canvasState.elements);

      // Add framework-specific imports
      const isNextServer = (this.options.framework === 'next' || this.options.framework === 'nextjs') 
                          && this.options.serverComponent 
                          && !this.requiresClientDirective;

      if (!isNextServer) {
        this.imports.add("import React from 'react';");
      }

      // Build component AST
      console.log('🏗️  Building component AST...');
      const componentAST = this.buildComponentAST(canvasState);

      console.log('📦 Generating imports...');
      // Generate imports
      const importStatements = this.generateImportStatements();

      console.log('🎯 Generating code from AST...');
      // Generate code from AST
      const generate = babelGenerate.default || babelGenerate;
      const { code } = generate(
        componentAST,
        {
          retainLines: false,
          compact: this.options.minify,
          concise: this.options.minify,
          ...this.options.formatting,
        },
        ''
      );

      console.log('✅ Code generation complete');

      // Build final code with directives
      const codeLines: string[] = [];
      
      // Add "use client" directive if needed (Next.js App Router)
      if ((this.options.framework === 'next' || this.options.framework === 'nextjs') && this.requiresClientDirective) {
        codeLines.push("'use client';");
        codeLines.push('');
      }

      // Add imports
      codeLines.push(...importStatements);
      codeLines.push('');

      // Add CSS variables style tag if tokens exist
      if (this.cssVariables.size > 0) {
        codeLines.push(this.generateCSSVariablesComment());
        codeLines.push('');
      }

      // Add component code
      codeLines.push(code);

      const finalCode = codeLines.join('\n');

      const duration = Date.now() - startTime;
      logger.info(
        { 
          componentName: this.componentName, 
          duration, 
          codeSize: finalCode.length,
          clientDirective: this.requiresClientDirective,
          customComponents: this.componentImports.size,
          cssVariables: this.cssVariables.size
        },
        'Code generation completed'
      );

      return finalCode;
    } catch (error) {
      logger.error({ error, canvasState }, 'Code generation failed');
      throw new CodeGenerationError('Failed to generate code', {
        originalError: error,
        componentName: this.componentName,
      });
    }
  }

  /**
   * Analyze if component needs "use client" directive
   */
  private analyzeClientRequirements(elements: Element[]): void {
    const checkElement = (element: Element): void => {
      // Check element type
      if (CLIENT_SIDE_ELEMENTS.has(element.type)) {
        this.requiresClientDirective = true;
      }

      // Check for interactive props/attributes
      if (element.attributes) {
        Object.keys(element.attributes).forEach(key => {
          if (CLIENT_SIDE_PROPS.has(key)) {
            this.requiresClientDirective = true;
          }
        });
      }

      // Check for custom components with interactive nature
      const registryEntry = componentRegistry.getComponent(element.type);
      if (registryEntry) {
        const hasInteractiveProps = registryEntry.props.some(
          prop => prop.type === 'function' && prop.name in (element.attributes || {})
        );
        if (hasInteractiveProps) {
          this.requiresClientDirective = true;
        }
      }

      // Recursively check children
      if (element.children) {
        element.children.forEach(checkElement);
      }
    };

    elements.forEach(checkElement);
  }

  /**
   * Process design tokens into CSS variables
   */
  private processDesignTokens(tokens: DesignTokens): void {
    // Colors
    if (tokens.colors) {
      Object.entries(tokens.colors).forEach(([key, value]) => {
        if (value) {
          this.cssVariables.set(`--color-${key}`, value);
        }
      });
    }

    // Spacing
    if (tokens.spacing) {
      Object.entries(tokens.spacing).forEach(([key, value]) => {
        if (value !== undefined) {
          const cssValue = typeof value === 'number' ? `${value}px` : String(value);
          this.cssVariables.set(`--spacing-${key}`, cssValue);
        }
      });
    }

    // Border radius
    if (tokens.borderRadius) {
      Object.entries(tokens.borderRadius).forEach(([key, value]) => {
        if (value) {
          this.cssVariables.set(`--radius-${key}`, value);
        }
      });
    }

    // Shadows
    if (tokens.shadows) {
      Object.entries(tokens.shadows).forEach(([key, value]) => {
        if (value) {
          this.cssVariables.set(`--shadow-${key}`, value);
        }
      });
    }

    // Typography
    if (tokens.typography) {
      if (tokens.typography.fontFamily) {
        Object.entries(tokens.typography.fontFamily).forEach(([key, value]) => {
          if (value) {
            this.cssVariables.set(`--font-${key}`, value);
          }
        });
      }
      if (tokens.typography.fontSize) {
        Object.entries(tokens.typography.fontSize).forEach(([key, value]) => {
          if (value) {
            this.cssVariables.set(`--text-${key}`, value);
          }
        });
      }
    }

    // Animation
    if (tokens.animation) {
      if (tokens.animation.duration) {
        Object.entries(tokens.animation.duration).forEach(([key, value]) => {
          if (value) {
            this.cssVariables.set(`--duration-${key}`, value);
          }
        });
      }
      if (tokens.animation.easing) {
        Object.entries(tokens.animation.easing).forEach(([key, value]) => {
          if (value) {
            this.cssVariables.set(`--easing-${key}`, value);
          }
        });
      }
    }
  }

  /**
   * Generate CSS variables comment/documentation
   */
  private generateCSSVariablesComment(): string {
    const vars = Array.from(this.cssVariables.entries())
      .map(([key, value]) => `  ${key}: ${value};`)
      .join('\n');
    
    return `/**
 * Design Tokens (CSS Variables)
 * Apply to root element or use in Tailwind config
 * 
 * :root {
${vars}
 * }
 */`;
  }

  /**
   * Build component function AST
   */
  private buildComponentAST(canvasState: CanvasState): t.File {
    // Create component function
    const componentFunction = this.options.typescript
      ? this.createTypedComponentFunction(canvasState)
      : this.createComponentFunction(canvasState);

    // Create export default statement
    const exportDefault = t.exportDefaultDeclaration(componentFunction);

    // Create program with component
    const program = t.program([exportDefault]);

    return t.file(program, [], []);
  }

  /**
   * Create typed component function (TypeScript)
   */
  private createTypedComponentFunction(canvasState: CanvasState): t.FunctionDeclaration {
    const propsType = t.tsTypeAnnotation(
      t.tsTypeLiteral([])
    );

    const returnType = t.tsTypeAnnotation(
      t.tsTypeReference(
        t.identifier('JSX.Element')
      )
    );

    const componentBody = this.buildComponentBody(canvasState.elements);

    return t.functionDeclaration(
      t.identifier(this.componentName),
      [
        t.identifier('props')
      ],
      t.blockStatement([
        t.returnStatement(componentBody)
      ]),
      false,
      false
    );
  }

  /**
   * Create component function (JavaScript)
   */
  private createComponentFunction(canvasState: CanvasState): t.FunctionDeclaration {
    const componentBody = this.buildComponentBody(canvasState.elements);

    return t.functionDeclaration(
      t.identifier(this.componentName),
      [t.identifier('props')],
      t.blockStatement([
        t.returnStatement(componentBody)
      ])
    );
  }

  /**
   * Build component body (JSX tree)
   */
  private buildComponentBody(elements: Element[]): t.JSXElement | t.JSXFragment {
    if (elements.length === 0) {
      return this.createJSXElement('div', [], []);
    }

    if (elements.length === 1) {
      return this.elementToJSX(elements[0]);
    }

    // Multiple root elements - wrap in Fragment
    return t.jsxFragment(
      t.jsxOpeningFragment(),
      t.jsxClosingFragment(),
      elements.map(el => t.jsxExpressionContainer(this.elementToJSX(el)))
    );
  }

  /**
   * Convert Element to JSX AST
   */
  private elementToJSX(element: Element): t.JSXElement {
    const tagName = this.getTagName(element);
    const attributes = this.buildAttributes(element);
    const children = this.buildChildren(element);

    return this.createJSXElement(tagName, attributes, children);
  }

  /**
   * Get component tag name (HTML element or custom component)
   */
  private getTagName(element: Element): string {
    // Check if it's a registered PixelStack component
    if (componentRegistry.hasComponent(element.type)) {
      const componentImport = componentRegistry.generateImport(element.type);
      if (componentImport) {
        this.componentImports.set(element.type, componentImport);
        return element.type; // Return component name as-is (e.g., 'PixelButton')
      }
    }

    // Standard HTML element mapping
    const typeMap: Record<string, string> = {
      text: element.type === 'text' ? (element as any).tag || 'p' : 'p',
      button: 'button',
      container: 'div',
      image: 'img',
      input: 'input',
      card: 'div',
    };

    return typeMap[element.type] || 'div';
  }

  /**
   * Build JSX attributes
   */
  private buildAttributes(element: Element): t.JSXAttribute[] {
    const attributes: t.JSXAttribute[] = [];

    // Add className (Tailwind) with override support
    if (this.options.styleMethod === 'tailwind') {
      const className = this.buildClassName(element);
      if (className) {
        attributes.push(
          t.jsxAttribute(
            t.jsxIdentifier('className'),
            t.stringLiteral(className)
          )
        );
      }
    }

    // Add inline styles
    if (element.style && Object.keys(element.style).length > 0) {
      const styleObject = this.buildStyleObject(element.style);
      attributes.push(
        t.jsxAttribute(
          t.jsxIdentifier('style'),
          t.jsxExpressionContainer(styleObject)
        )
      );
    }

    // Add custom attributes with data binding support
    if (element.attributes) {
      Object.entries(element.attributes).forEach(([key, value]) => {
        // Handle data binding {{variable}}
        if (typeof value === 'string' && value.includes('{{') && value.includes('}}')) {
          const expression = this.parseDataBinding(value);
          attributes.push(
            t.jsxAttribute(
              t.jsxIdentifier(key),
              t.jsxExpressionContainer(expression)
            )
          );
        } else if (typeof value === 'string') {
          attributes.push(
            t.jsxAttribute(
              t.jsxIdentifier(key),
              t.stringLiteral(value)
            )
          );
        } else if (typeof value === 'boolean') {
          if (value) {
            attributes.push(
              t.jsxAttribute(
                t.jsxIdentifier(key),
                null
              )
            );
          }
        } else {
          attributes.push(
            t.jsxAttribute(
              t.jsxIdentifier(key),
              t.jsxExpressionContainer(
                t.valueToNode(value)
              )
            )
          );
        }
      });
    }

    // Type-specific attributes
    this.addTypeSpecificAttributes(element, attributes);

    return attributes;
  }

  /**
   * Add type-specific attributes
   */
  private addTypeSpecificAttributes(element: Element, attributes: t.JSXAttribute[]): void {
    switch (element.type) {
      case 'button': {
        const buttonEl = element as any;
        if (buttonEl.disabled) {
          attributes.push(t.jsxAttribute(t.jsxIdentifier('disabled'), null));
        }
        break;
      }
      case 'image': {
        const imgEl = element as any;
        if (imgEl.src) {
          attributes.push(
            t.jsxAttribute(t.jsxIdentifier('src'), t.stringLiteral(imgEl.src))
          );
        }
        if (imgEl.alt) {
          attributes.push(
            t.jsxAttribute(t.jsxIdentifier('alt'), t.stringLiteral(imgEl.alt))
          );
        }
        if (imgEl.loading) {
          attributes.push(
            t.jsxAttribute(t.jsxIdentifier('loading'), t.stringLiteral(imgEl.loading))
          );
        }
        break;
      }
      case 'input': {
        const inputEl = element as any;
        if (inputEl.inputType) {
          attributes.push(
            t.jsxAttribute(t.jsxIdentifier('type'), t.stringLiteral(inputEl.inputType))
          );
        }
        if (inputEl.placeholder) {
          attributes.push(
            t.jsxAttribute(t.jsxIdentifier('placeholder'), t.stringLiteral(inputEl.placeholder))
          );
        }
        if (inputEl.required) {
          attributes.push(t.jsxAttribute(t.jsxIdentifier('required'), null));
        }
        if (inputEl.disabled) {
          attributes.push(t.jsxAttribute(t.jsxIdentifier('disabled'), null));
        }
        break;
      }
    }
  }

  /**
   * Build className string from Tailwind config
   */
  /**
   * Build className string from Element
   * With security sanitization for raw className injection
   */
  private buildClassName(element: Element): string {
    const classes: string[] = [];

    // Base classes from Tailwind config
    if (element.tailwind?.base) {
      classes.push(...element.tailwind.base);
    }

    // Variant classes (hover, focus, etc)
    if (element.tailwind?.hover) {
      classes.push(...element.tailwind.hover.map(c => `hover:${c}`));
    }

    if (element.tailwind?.focus) {
      classes.push(...element.tailwind.focus.map(c => `focus:${c}`));
    }

    // Custom className override (Design-as-Data)
    // Sanitize to prevent XSS and malicious class injection
    if (element.className) {
      const sanitized = sanitizeClassName(element.className);
      if (sanitized) {
        classes.push(sanitized);
      } else {
        logger.warn(
          { original: element.className }, 
          'Blocked unsafe className - failed sanitization'
        );
      }
    }

    return classes.join(' ');
  }

  /**
   * Build style object
   */
  private buildStyleObject(style: Record<string, any>): t.ObjectExpression {
    const properties: t.ObjectProperty[] = [];

    Object.entries(style).forEach(([key, value]) => {
      const camelKey = this.cssToCamelCase(key);
      properties.push(
        t.objectProperty(
          t.identifier(camelKey),
          typeof value === 'string' ? t.stringLiteral(value) : t.valueToNode(value)
        )
      );
    });

    return t.objectExpression(properties);
  }

  /**
   * Build children
   */
  private buildChildren(element: Element): (t.JSXElement | t.JSXText | t.JSXExpressionContainer)[] {
    const children: (t.JSXElement | t.JSXText | t.JSXExpressionContainer)[] = [];

    // Text content
    if (element.type === 'text' && (element as any).content) {
      children.push(t.jsxText((element as any).content));
    }

    // Button label
    if (element.type === 'button' && (element as any).label) {
      children.push(t.jsxText((element as any).label));
    }

    // Child elements
    if (element.children && element.children.length > 0) {
      element.children.forEach(child => {
        children.push(this.elementToJSX(child));
      });
    }

    return children;
  }

  /**
   * Create JSX element
   */
  private createJSXElement(
    tagName: string,
    attributes: t.JSXAttribute[],
    children: (t.JSXElement | t.JSXText | t.JSXExpressionContainer)[]
  ): t.JSXElement {
    const openingElement = t.jsxOpeningElement(
      t.jsxIdentifier(tagName),
      attributes,
      children.length === 0
    );

    if (children.length === 0) {
      return t.jsxElement(
        openingElement,
        null,
        [],
        true
      );
    }

    const closingElement = t.jsxClosingElement(t.jsxIdentifier(tagName));

    return t.jsxElement(
      openingElement,
      closingElement,
      children,
      false
    );
  }

  /**
   * Parse data binding syntax {{variable}} to AST
   * 
   * Examples:
   * - {{product.name}} → data?.product?.name
   * - {{category.title}} → data?.category?.title
   * - {{user.email}} → data?.user?.email
   */
  private parseDataBinding(value: string): t.Expression {
    // Match all {{variable}} patterns
    const bindingRegex = /\{\{([^}]+)\}\}/g;
    const matches = Array.from(value.matchAll(bindingRegex));

    if (matches.length === 0) {
      return t.stringLiteral(value);
    }

    // Single binding - return expression directly
    if (matches.length === 1 && value.trim() === matches[0][0]) {
      const path = matches[0][1].trim();
      return this.createOptionalMemberExpression(path);
    }

    // Multiple bindings or mixed content - use template literal
    const expressions: t.Expression[] = [];
    const quasis: t.TemplateElement[] = [];
    let lastIndex = 0;

    matches.forEach((match, i) => {
      const fullMatch = match[0];
      const path = match[1].trim();
      const matchIndex = value.indexOf(fullMatch, lastIndex);

      // Add text before this binding
      const textBefore = value.substring(lastIndex, matchIndex);
      quasis.push(
        t.templateElement(
          { raw: textBefore, cooked: textBefore },
          false
        )
      );

      // Add binding expression
      expressions.push(this.createOptionalMemberExpression(path));

      lastIndex = matchIndex + fullMatch.length;
    });

    // Add remaining text
    const textAfter = value.substring(lastIndex);
    quasis.push(
      t.templateElement(
        { raw: textAfter, cooked: textAfter },
        true
      )
    );

    return t.templateLiteral(quasis, expressions);
  }

  /**
   * Create optional chaining member expression
   * product.name → data?.product?.name
   */
  private createOptionalMemberExpression(path: string): t.Expression {
    const parts = path.split('.');
    
    if (parts.length === 0) {
      return t.identifier('data');
    }

    // Start with data?.firstPart
    let expression: t.Expression = t.optionalMemberExpression(
      t.identifier('data'),
      t.identifier(parts[0]),
      false,
      true
    );

    // Chain remaining parts with optional chaining
    for (let i = 1; i < parts.length; i++) {
      expression = t.optionalMemberExpression(
        expression,
        t.identifier(parts[i]),
        false,
        true
      );
    }

    return expression;
  }

  /**
   * Generate import statements
   */
  private generateImportStatements(): string[] {
    const statements: string[] = [];
    
    // Standard React/framework imports
    statements.push(...Array.from(this.imports));

    // Custom component imports (PixelStack registry)
    this.componentImports.forEach((componentImport) => {
      const importPath = this.options.useAbsoluteImports 
        ? componentImport.importPath  // Already has @/ prefix from registry
        : componentImport.importPath.replace('@/', '../');  // Convert to relative if needed

      if (componentImport.isDefault) {
        statements.push(`import ${componentImport.componentName} from '${importPath}';`);
      } else {
        statements.push(`import { ${componentImport.componentName} } from '${importPath}';`);
      }
    });

    // Style imports
    statements.push(...Array.from(this.styleImports));

    return statements;
  }

  /**
   * Sanitize component name
   */
  private sanitizeComponentName(name: string): string {
    return name
      .replace(/[^a-zA-Z0-9]/g, '')
      .replace(/^\d/, '_')
      .replace(/^./, c => c.toUpperCase()) || 'Component';
  }

  /**
   * Convert CSS property to camelCase
   */
  private cssToCamelCase(str: string): string {
    return str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
  }
}

/**
 * Factory function
 */
export function createCodeGenerator(options?: Partial<GeneratorOptions>): CodeGenerator {
  return new CodeGenerator(options);
}
