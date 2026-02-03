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
import { ScopeResolver } from '../utils/scope-resolver.js';
import { cn, mergeTailwindClasses } from '../utils/cn.js';
import { needsStrapiMediaHelper, generateStrapiMediaUtilityCode } from '../utils/strapi-media.js';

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
  private scopeResolver: ScopeResolver;
  private needsCnUtility: boolean;
  private needsStrapiMedia: boolean;
  private inlineUtilities: Set<string>; // For inline utility functions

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
    this.scopeResolver = new ScopeResolver();
    this.needsCnUtility = false;
    this.needsStrapiMedia = false;
    this.inlineUtilities = new Set();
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

      // Add inline utility functions if needed
      if (this.needsCnUtility || this.needsStrapiMedia) {
        codeLines.push('// Utility Functions (auto-generated by Artemis)');
        
        if (this.needsCnUtility) {
          codeLines.push(`function cn(...inputs: any[]) {
  return inputs.flat().filter(Boolean).join(' ');
}`);
          codeLines.push('');
        }
        
        if (this.needsStrapiMedia) {
          codeLines.push(generateStrapiMediaUtilityCode());
          codeLines.push('');
        }
        
        codeLines.push('');
      }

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
      logger.error({ 
        error, 
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        canvasState 
      }, 'Code generation failed');
      
      throw new CodeGenerationError('Failed to generate code', {
        originalError: error instanceof Error ? { message: error.message, stack: error.stack } : error,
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
    const stateVariables = this.extractStateVariables(canvasState.elements);

    return t.functionDeclaration(
      t.identifier(this.componentName),
      [
        t.identifier('props')
      ],
      t.blockStatement([
        ...stateVariables,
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
    const stateVariables = this.extractStateVariables(canvasState.elements);

    return t.functionDeclaration(
      t.identifier(this.componentName),
      [t.identifier('props')],
      t.blockStatement([
        ...stateVariables,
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
      form: 'form',
      card: 'div',
    };

    return typeMap[element.type] || 'div';
  }

  /**
   * Build JSX attributes
   */
  private buildAttributes(element: Element): t.JSXAttribute[] {
    const attributes: t.JSXAttribute[] = [];

    // Add className (Tailwind) with cn() utility wrapper
    if (this.options.styleMethod === 'tailwind') {
      const baseClassName = this.buildClassName(element);
      if (baseClassName || componentRegistry.hasComponent(element.type)) {
        this.needsCnUtility = true;
        
        // Generate: className={cn("base-classes", props.className)}
        const cnCall = t.callExpression(
          t.identifier('cn'),
          [
            baseClassName ? t.stringLiteral(baseClassName) : t.stringLiteral(''),
            t.memberExpression(
              t.identifier('props'),
              t.identifier('className')
            )
          ].filter(arg => !(t.isStringLiteral(arg) && arg.value === ''))
        );
        
        attributes.push(
          t.jsxAttribute(
            t.jsxIdentifier('className'),
            t.jsxExpressionContainer(cnCall)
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

    // Process event_logic (Worpen-lite JSON event handlers)
    if ((element as any).event_logic && Array.isArray((element as any).event_logic)) {
      this.requiresClientDirective = true; // Events require client-side code
      
      for (const logic of (element as any).event_logic) {
        const handler = this.compileEventLogic(logic);
        if (handler) {
          attributes.push(
            t.jsxAttribute(
              t.jsxIdentifier(logic.trigger),
              t.jsxExpressionContainer(handler)
            )
          );
        }
      }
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
          this.needsStrapiMedia = true;
          
          // Wrap src in getStrapiMediaUrl() for Strapi images
          const srcExpression = t.callExpression(
            t.identifier('getStrapiMediaUrl'),
            [t.stringLiteral(imgEl.src)]
          );
          
          attributes.push(
            t.jsxAttribute(
              t.jsxIdentifier('src'), 
              t.jsxExpressionContainer(srcExpression)
            )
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

    // Use tailwind-merge for conflict resolution
    return mergeTailwindClasses(...classes);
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

    // Text content - support both 'content' and 'text' properties for ANY element type
    const textContent = (element as any).content || (element as any).text;
    if (textContent && typeof textContent === 'string') {
      // Check if text contains data bindings {{variable}}
      if (textContent.includes('{{') && textContent.includes('}}')) {
        const bindingExpr = this.parseDataBinding(textContent);
        if (bindingExpr) {
          children.push(t.jsxExpressionContainer(bindingExpr));
        } else {
          // Fallback if parsing fails
          children.push(t.jsxText(textContent));
        }
      } else {
        children.push(t.jsxText(textContent));
      }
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
    // Use scope-aware resolver for {{variable}} patterns
    if (this.scopeResolver.hasVariables(value)) {
      const variables = this.scopeResolver.extractVariables(value);
      
      // Single variable binding without text
      if (variables.length === 1 && value.trim() === `{{${variables[0]}}}`) {
        // Infer fallback based on context
        const fallback = this.inferFallback(variables[0]);
        return this.scopeResolver.resolveVariable(variables[0], fallback);
      }

      // Template string with multiple variables or mixed content
      const defaultFallbacks: Record<string, string | number> = {};
      variables.forEach(v => {
        defaultFallbacks[v] = this.inferFallback(v);
      });
      
      return this.scopeResolver.resolveTemplate(value, defaultFallbacks);
    }

    return t.stringLiteral(value);
  }

  /**
   * Infer appropriate fallback value based on variable name
   */
  private inferFallback(variableName: string): string | number {
    const name = variableName.toLowerCase();
    
    // Numeric fallbacks
    if (name.includes('count') || name.includes('total') || name.includes('quantity')) {
      return 0;
    }
    if (name.includes('price') || name.includes('amount') || name.includes('cost')) {
      return 0;
    }
    
    // Text fallbacks based on semantic meaning
    if (name.includes('title') || name === 'name') {
      return 'Untitled';
    }
    if (name.includes('description') || name.includes('desc')) {
      return 'No description';
    }
    if (name.includes('email')) {
      return 'user@example.com';
    }
    if (name.includes('url') || name.includes('link')) {
      return '#';
    }
    if (name.includes('image') || name.includes('img')) {
      return '/placeholder.png';
    }
    
    // Generic fallback
    return 'N/A';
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

  /**
   * Compile event_logic JSON to React event handler (Worpen-lite)
   * 
   * Converts JSON-based event logic to executable React code:
   * { trigger: "onClick", action: "SET_VARIABLE", key: "count", value: 5 }
   * → () => setCount(5)
   */
  private compileEventLogic(logic: any): t.ArrowFunctionExpression | null {
    const { action, key, value, target, params } = logic;

    let handlerBody: t.Expression | t.BlockStatement;

    switch (action) {
      case 'SET_VARIABLE': {
        // Generate: () => setKey(value)
        const setterName = `set${key.charAt(0).toUpperCase()}${key.slice(1)}`;
        handlerBody = t.callExpression(
          t.identifier(setterName),
          [t.valueToNode(value)]
        );
        break;
      }

      case 'TOGGLE_VARIABLE': {
        // Generate: () => setKey(prev => !prev)
        const setterName = `set${key.charAt(0).toUpperCase()}${key.slice(1)}`;
        handlerBody = t.callExpression(
          t.identifier(setterName),
          [
            t.arrowFunctionExpression(
              [t.identifier('prev')],
              t.unaryExpression('!', t.identifier('prev'))
            ),
          ]
        );
        break;
      }

      case 'INCREMENT': {
        // Generate: () => setKey(prev => prev + 1)
        const setterName = `set${key.charAt(0).toUpperCase()}${key.slice(1)}`;
        handlerBody = t.callExpression(
          t.identifier(setterName),
          [
            t.arrowFunctionExpression(
              [t.identifier('prev')],
              t.binaryExpression('+', t.identifier('prev'), t.numericLiteral(1))
            ),
          ]
        );
        break;
      }

      case 'DECREMENT': {
        // Generate: () => setKey(prev => prev - 1)
        const setterName = `set${key.charAt(0).toUpperCase()}${key.slice(1)}`;
        handlerBody = t.callExpression(
          t.identifier(setterName),
          [
            t.arrowFunctionExpression(
              [t.identifier('prev')],
              t.binaryExpression('-', t.identifier('prev'), t.numericLiteral(1))
            ),
          ]
        );
        break;
      }

      case 'NAVIGATE': {
        // Generate: () => router.push(target)
        this.imports.add("import { useRouter } from 'next/navigation';");
        handlerBody = t.callExpression(
          t.memberExpression(t.identifier('router'), t.identifier('push')),
          [t.stringLiteral(target || '/')]
        );
        break;
      }

      case 'FETCH_DATA': {
        // Generate: async () => { const res = await fetch(target); const data = await res.json(); setKey(data); }
        const setterName = `set${key.charAt(0).toUpperCase()}${key.slice(1)}`;
        handlerBody = t.blockStatement([
          t.variableDeclaration('const', [
            t.variableDeclarator(
              t.identifier('res'),
              t.awaitExpression(
                t.callExpression(t.identifier('fetch'), [t.stringLiteral(target || '')])
              )
            ),
          ]),
          t.variableDeclaration('const', [
            t.variableDeclarator(
              t.identifier('data'),
              t.awaitExpression(
                t.callExpression(
                  t.memberExpression(t.identifier('res'), t.identifier('json')),
                  []
                )
              )
            ),
          ]),
          t.expressionStatement(
            t.callExpression(t.identifier(setterName), [t.identifier('data')])
          ),
        ]);

        // Return async arrow function
        return t.arrowFunctionExpression(
          [],
          handlerBody,
          true // async
        );
      }

      case 'SHOW_TOAST': {
        // Generate: () => toast(value)
        handlerBody = t.callExpression(t.identifier('toast'), [t.stringLiteral(String(value))]);
        break;
      }

      case 'OPEN_MODAL':
      case 'CLOSE_MODAL': {
        // Generate: () => setModalOpen(true/false)
        const modalKey = key || 'modalOpen';
        const setterName = `set${modalKey.charAt(0).toUpperCase()}${modalKey.slice(1)}`;
        handlerBody = t.callExpression(
          t.identifier(setterName),
          [t.booleanLiteral(action === 'OPEN_MODAL')]
        );
        break;
      }

      default:
        logger.warn({ action }, 'Unknown event logic action');
        return null;
    }

    return t.arrowFunctionExpression([], handlerBody);
  }

  /**
   * Extract state variables from event_logic in all elements
   */
  private extractStateVariables(elements: Element[]): t.VariableDeclaration[] {
    const stateVars = new Set<string>();

    const traverse = (els: Element[]) => {
      for (const element of els) {
        // Check for event_logic
        if ((element as any).event_logic && Array.isArray((element as any).event_logic)) {
          for (const logic of (element as any).event_logic) {
            if (logic.key && ['SET_VARIABLE', 'TOGGLE_VARIABLE', 'INCREMENT', 'DECREMENT', 'FETCH_DATA'].includes(logic.action)) {
              stateVars.add(logic.key);
            }
          }
        }

        // Recurse into children
        if (element.children && element.children.length > 0) {
          traverse(element.children);
        }
      }
    };

    traverse(elements);

    // Generate useState declarations
    const declarations: t.VariableDeclaration[] = [];

    for (const varName of stateVars) {
      const setterName = `set${varName.charAt(0).toUpperCase()}${varName.slice(1)}`;

      // const [varName, setVarName] = useState(initialValue);
      declarations.push(
        t.variableDeclaration('const', [
          t.variableDeclarator(
            t.arrayPattern([
              t.identifier(varName),
              t.identifier(setterName)
            ]),
            t.callExpression(
              t.identifier('useState'),
              [t.numericLiteral(0)] // Default initial value
            )
          )
        ])
      );
    }

    // Add useState import if needed
    if (declarations.length > 0) {
      this.imports.add("import { useState } from 'react';");
    }

    return declarations;
  }
}

/**
 * Factory function
 */
export function createCodeGenerator(options?: Partial<GeneratorOptions>): CodeGenerator {
  return new CodeGenerator(options);
}
