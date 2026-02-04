/**
 * @file generator.ts
 * @description Zero-runtime code generation from state → JSX/TSX
 * @requirements
 * - @babel/generator + @babel/types
 * - Generate valid React 18 + Next.js code
 * - Support Tailwind classes, CSS variables, inline styles
 * - Import detection (react, next, npm packages)
 * - Prettier formatting
 * - TypeScript output option
 * - SSR safe
 */

import * as t from '@babel/types';
import generate from '@babel/generator';
import prettier from 'prettier';
import type { AnyElement } from './types';
import type { CodeGenOptions, GeneratedCode, ImportStatement } from './types';

/**
 * Default code generation options
 */
const DEFAULT_OPTIONS: CodeGenOptions = {
  language: 'tsx',
  typescript: true,
  format: true,
  includeImports: true,
  styleApproach: 'tailwind',
  componentName: 'GeneratedComponent',
  exportType: 'default',
  ssrSafe: true,
  nextjs: false,
  includeComments: true,
};

/**
 * Main code generator class
 */
export class CodeGenerator {
  private options: CodeGenOptions;
  private imports: Map<string, ImportStatement>;
  private cssVariables: Set<string>;
  private packages: Set<string>;
  private errors: string[];
  private warnings: string[];
  
  constructor(options: Partial<CodeGenOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.imports = new Map();
    this.cssVariables = new Set();
    this.packages = new Set();
    this.errors = [];
    this.warnings = [];
  }
  
  /**
   * Generate code from element tree
   */
  generateCode(elements: Record<string, AnyElement>, rootId: string): GeneratedCode {
    try {
      // Reset state
      this.imports.clear();
      this.cssVariables.clear();
      this.packages.clear();
      this.errors = [];
      this.warnings = [];
      
      // Add React import
      this.addImport('react', [], 'React');
      
      // Find root element
      const rootElement = elements[rootId];
      if (!rootElement) {
        throw new Error(`Root element ${rootId} not found`);
      }
      
      // Generate JSX
      const jsxElement = this.elementToJSX(rootElement, elements);
      
      // Create component function
      const componentBody = this.createComponent(jsxElement);
      
      // Generate imports
      const importStatements = this.generateImports();
      
      // Combine all code
      const program = t.program([
        ...importStatements,
        componentBody,
      ]);
      
      // Generate code string
      const { code: rawCode } = generate(program, {
        retainLines: false,
        compact: false,
        comments: this.options.includeComments,
      });
      
      // Format with Prettier
      let code = rawCode;
      if (this.options.format) {
        code = this.formatCode(rawCode);
      }
      
      return {
        code,
        imports: new Set(Array.from(this.imports.keys())),
        cssVariables: this.cssVariables,
        packages: this.packages,
        errors: this.errors,
        warnings: this.warnings,
      };
    } catch (error: any) {
      this.errors.push(error.message);
      return {
        code: '',
        imports: new Set(),
        cssVariables: new Set(),
        packages: new Set(),
        errors: this.errors,
        warnings: this.warnings,
      };
    }
  }
  
  /**
   * Convert element to JSX
   */
  private elementToJSX(element: AnyElement, allElements: Record<string, AnyElement>): t.JSXElement {
    // Get element tag name
    const tagName = this.getTagName(element);
    
    // Create opening element
    const openingElement = t.jSXOpeningElement(
      t.jSXIdentifier(tagName),
      this.createAttributes(element),
      false
    );
    
    // Create closing element
    const closingElement = t.jSXClosingElement(t.jSXIdentifier(tagName));
    
    // Generate children
    const children = this.generateChildren(element, allElements);
    
    return t.jSXElement(openingElement, closingElement, children, false);
  }
  
  /**
   * Get HTML tag name for element
   */
  private getTagName(element: AnyElement): string {
    const type = element.type;
    
    if (type === 'div' || type === 'container' || type === 'section' || type === 'flex' || type === 'grid') {
      return 'div';
    }
    if (type === 'text') {
      return 'p';
    }
    if (type === 'button') {
      return 'button';
    }
    if (type === 'input') {
      return 'input';
    }
    if (type === 'image') {
      if (this.options.nextjs) {
        this.addImport('next/image', [], 'Image');
        return 'Image';
      }
      return 'img';
    }
    if (type === 'component') {
      return (element as any).props?.componentType || 'div';
    }
    
    return 'div';
  }
  
  /**
   * Create JSX attributes
   */
  private createAttributes(element: AnyElement): t.JSXAttribute[] {
    const attributes: t.JSXAttribute[] = [];
    
    // Add className for Tailwind
    if (this.options.styleApproach === 'tailwind') {
      const className = this.generateTailwindClasses(element);
      if (className) {
        attributes.push(
          t.jSXAttribute(
            t.jSXIdentifier('className'),
            t.stringLiteral(className)
          )
        );
      }
    }
    
    // Add inline styles
    if (this.options.styleApproach === 'inline') {
      const style = this.generateInlineStyles(element);
      if (Object.keys(style).length > 0) {
        const properties = Object.entries(style).map(([key, value]) =>
          t.objectProperty(
            t.identifier(key),
            typeof value === 'string' ? t.stringLiteral(value) : t.numericLiteral(value as number)
          )
        );
        
        attributes.push(
          t.jSXAttribute(
            t.jSXIdentifier('style'),
            t.jSXExpressionContainer(t.objectExpression(properties))
          )
        );
      }
    }
    
    // Add element-specific props
    this.addElementProps(element, attributes);
    
    return attributes;
  }
  
  /**
   * Add element-specific props
   */
  private addElementProps(element: AnyElement, attributes: t.JSXAttribute[]): void {
    const elem = element as any;
    
    // Phase 28: Dynamic Prop Injection from Plugin Schema
    // Automatically injects all props defined in the plugin config
    if (elem.props) {
      Object.entries(elem.props).forEach(([key, value]) => {
        // Skip internal props handled elsewhere or reserved keys
        if (['content', 'label', 'children', 'style', 'className', 'placeholder', 'inputType', 'src', 'alt'].includes(key)) {
           // These are either handled below explicitly or by generateChildren/generateTailwindClasses
           return;
        }

        if (value === undefined || value === null) return;

        attributes.push(
          t.jSXAttribute(
            t.jSXIdentifier(key),
            typeof value === 'boolean' 
              ? t.jSXExpressionContainer(t.booleanLiteral(value))
              : typeof value === 'number'
                  ? t.jSXExpressionContainer(t.numericLiteral(value))
                  : t.stringLiteral(String(value))
          )
        );
      });
    }

    // Legacy/Explicit handling for standard HTML attributes (keep for backward compatibility)
    if (elem.props?.placeholder) {
      attributes.push(
        t.jSXAttribute(
          t.jSXIdentifier('placeholder'),
          t.stringLiteral(elem.props.placeholder)
        )
      );
    }
    
    if (elem.props?.inputType) {
      attributes.push(
        t.jSXAttribute(
          t.jSXIdentifier('type'),
          t.stringLiteral(elem.props.inputType)
        )
      );
    }
    
    if (elem.props?.src) {
      attributes.push(
        t.jSXAttribute(
          t.jSXIdentifier('src'),
          t.stringLiteral(elem.props.src)
        )
      );
    }
    
    if (elem.props?.alt) {
      attributes.push(
        t.jSXAttribute(
          t.jSXIdentifier('alt'),
          t.stringLiteral(elem.props.alt)
        )
      );
    }
  }
  
  /**
   * Generate children
   */
  private generateChildren(element: AnyElement, allElements: Record<string, AnyElement>): (t.JSXElement | t.JSXText | t.JSXExpressionContainer)[] {
    const children: (t.JSXElement | t.JSXText | t.JSXExpressionContainer)[] = [];
    const elem = element as any;
    
    // Add text content
    if (elem.props?.content) {
      children.push(t.jSXText(elem.props.content));
    }
    
    if (elem.props?.label) {
      children.push(t.jSXText(elem.props.label));
    }
    
    // Add child elements
    if (element.children && element.children.length > 0) {
      for (const childId of element.children) {
        const childElement = allElements[childId];
        if (childElement) {
          children.push(this.elementToJSX(childElement, allElements));
        }
      }
    }
    
    return children;
  }
  
  /**
   * Generate Tailwind classes (Global Styles Only)
   * Phase 28: Removed component-specific hardcoding.
   * Only generates structural/layout classes managed by Artemis Core.
   */
  private generateTailwindClasses(element: AnyElement): string {
    const classes: string[] = [];
    
    // Phase 28: Strict Separation - No more hardcoded "button" styles here.
    // Button variants are now passed as props (e.g., variant="primary").
    
    // Global: Flex/Grid Layout
    if (element.styles?.layout?.display === 'flex') {
        classes.push('flex');
        if (element.styles?.layout?.direction === 'column') classes.push('flex-col');
        if (element.styles?.layout?.justify) classes.push(`justify-${element.styles.layout.justify}`);
        if (element.styles?.layout?.align) classes.push(`items-${element.styles.layout.align}`);
    } else if (element.type === 'container' || element.type === 'section') {
         // Default container behavior if not specified
         classes.push('flex', 'flex-col');
    }

    // Global: Spacing (Padding/Margin)
    if (element.styles?.spacing?.padding) classes.push(element.styles.spacing.padding); // e.g., p-4
    if (element.styles?.spacing?.margin) classes.push(element.styles.spacing.margin);   // e.g., m-4
    
    // Global: Sizing
    const width = element.styles?.layout?.width;
    const height = element.styles?.layout?.height;
    
    if (width === '100%') classes.push('w-full');
    else if (width === 'auto') classes.push('w-auto');
    else if (width) classes.push(`w-[${width}]`);
    
    if (height === '100%') classes.push('h-full');
    else if (height === 'auto') classes.push('h-auto');
    else if (height) classes.push(`h-[${height}]`);
    
    // Global: Background Color
    if (element.styles?.background?.color) {
      const color = element.styles.background.color;
      if (color.startsWith('#')) {
        classes.push(`bg-[${color}]`);
      } else {
        classes.push(color); // Assume valid tailwind class
      }
    }
    
    // Add border radius
    const border = element.styles?.border;
    if (border && typeof border === 'object' && 'radius' in border) {
      const radius = (border as any).radius;
      if (radius === '8px') classes.push('rounded-lg');
      else if (radius === '4px') classes.push('rounded');
      else if (radius) classes.push(`rounded-[${radius}]`);
    }
    
    return classes.join(' ');
  }
  
  /**
   * Generate inline styles
   */
  private generateInlineStyles(element: AnyElement): Record<string, string | number> {
    const style: Record<string, string | number> = {};
    
    // Add basic styles
    if (element.styles.layout?.width) {
      style.width = element.styles.layout.width;
    }
    if (element.styles.layout?.height) {
      style.height = element.styles.layout.height;
    }
    if (element.styles.background?.color) {
      style.backgroundColor = element.styles.background.color;
    }
    
    return style;
  }
  
  /**
   * Create component function
   */
  private createComponent(jsxElement: t.JSXElement): t.ExportNamedDeclaration | t.ExportDefaultDeclaration {
    const componentFunction = t.functionDeclaration(
      t.identifier(this.options.componentName),
      [],
      t.blockStatement([
        t.returnStatement(jsxElement),
      ])
    );
    
    if (this.options.exportType === 'default') {
      return t.exportDefaultDeclaration(componentFunction);
    } else {
      return t.exportNamedDeclaration(componentFunction, []);
    }
  }
  
  /**
   * Add import
   */
  private addImport(from: string, named: string[], defaultImport?: string, typeOnly: boolean = false): void {
    if (this.imports.has(from)) {
      const existing = this.imports.get(from)!;
      existing.named.push(...named);
      if (defaultImport) {
        existing.default = defaultImport;
      }
    } else {
      this.imports.set(from, {
        from,
        named,
        default: defaultImport,
        typeOnly,
      });
    }
    
    // Track package
    if (!from.startsWith('.') && !from.startsWith('/')) {
      const packageName = from.split('/')[0];
      this.packages.add(packageName);
    }
  }
  
  /**
   * Generate import statements
   */
  private generateImports(): t.ImportDeclaration[] {
    const statements: t.ImportDeclaration[] = [];
    
    for (const imp of this.imports.values()) {
      const specifiers: (t.ImportSpecifier | t.ImportDefaultSpecifier)[] = [];
      
      if (imp.default) {
        specifiers.push(t.importDefaultSpecifier(t.identifier(imp.default)));
      }
      
      for (const named of imp.named) {
        specifiers.push(
          t.importSpecifier(t.identifier(named), t.identifier(named))
        );
      }
      
      if (specifiers.length > 0) {
        statements.push(
          t.importDeclaration(specifiers, t.stringLiteral(imp.from))
        );
      }
    }
    
    return statements;
  }
  
  /**
   * Format code with Prettier
   */
  private formatCode(code: string): string {
    // Skip formatting in browser environment as prettier standalone doesn't include parsers
    if (typeof window !== 'undefined') {
      return code;
    }
    
    try {
      // Use babel parser for both JS and TS in Node environment
      const formatted = prettier.format(code, {
        parser: 'babel',
        semi: true,
        singleQuote: true,
        trailingComma: 'es5',
        printWidth: 80,
        tabWidth: 2,
      }) as any;
      
      // Handle both Promise and string return
      return typeof formatted === 'string' ? formatted : code;
    } catch (error: any) {
      this.warnings.push(`Prettier formatting failed: ${error.message}`);
      return code;
    }
  }
}

/**
 * Convenience function for quick code generation
 */
export function generateCode(
  elements: Record<string, AnyElement>,
  rootId: string,
  options: Partial<CodeGenOptions> = {}
): GeneratedCode {
  const generator = new CodeGenerator(options);
  return generator.generateCode(elements, rootId);
}

export default CodeGenerator;
