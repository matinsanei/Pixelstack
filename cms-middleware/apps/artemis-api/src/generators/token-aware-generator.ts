/**
 * @file token-aware-generator.ts
 * @description Token-Aware Code Generator
 * Generates TSX with CSS variable-based classes instead of hardcoded values
 * Part of Phase 24: Token-to-CSS-Variable Bridge
 */

import type { DesignTokens } from '../services/theme-registry.service';

// Simplified BaseElement type for generator
interface BaseElement {
  type: string;
  id: string;
  props?: Record<string, any>;
  style?: Record<string, any>;
  children?: BaseElement[];
}

export interface TokenAwareGeneratorOptions {
  typescript?: boolean;
  useCSSVariables?: boolean; // Use CSS vars instead of hardcoded classes
  includeThemeProvider?: boolean; // Include ThemeProvider wrapper
  projectId?: string;
}

/**
 * Token-Aware Code Generator
 */
export class TokenAwareGenerator {
  private options: Required<TokenAwareGeneratorOptions>;

  constructor(options: TokenAwareGeneratorOptions = {}) {
    this.options = {
      typescript: options.typescript ?? true,
      useCSSVariables: options.useCSSVariables ?? true,
      includeThemeProvider: options.includeThemeProvider ?? false,
      projectId: options.projectId ?? 'default',
    };
  }

  /**
   * Generate component with token awareness
   */
  generate(element: BaseElement, componentName: string, tokens?: DesignTokens): string {
    const props = element.props || {};
    const variant = props.variant || 'default';

    const propStrings: string[] = [];

    // Add variant
    if (variant && variant !== 'default') {
      propStrings.push(`variant="${variant}"`);
    }

    // Convert props to JSX attributes with CSS variable mapping
    for (const [key, value] of Object.entries(props)) {
      if (key === 'children' || key === 'variant') continue;

      // Check if this is a color prop
      if (this.isColorProp(key) && this.options.useCSSVariables && tokens) {
        const cssVar = this.mapColorToCSSVar(value as string, tokens);
        if (cssVar) {
          propStrings.push(`${key}="${cssVar}"`);
          continue;
        }
      }

      // Standard prop handling
      if (typeof value === 'string') {
        propStrings.push(`${key}="${value}"`);
      } else if (typeof value === 'number') {
        propStrings.push(`${key}={${value}}`);
      } else if (typeof value === 'boolean') {
        if (value) {
          propStrings.push(key);
        }
      }
    }

    // Generate className with CSS variables if enabled
    const classNames = this.generateClassNames(props, tokens);
    if (classNames.length > 0) {
      propStrings.push(`className="${classNames.join(' ')}"`);
    }

    // Add data spread
    propStrings.push('{...data}');

    const propsString = propStrings.join(' ');
    const children = props.children;

    let jsx: string;
    if (children) {
      jsx = `<${componentName} ${propsString}>\n  ${children}\n</${componentName}>`;
    } else if (element.children && element.children.length > 0) {
      jsx = `<${componentName} ${propsString}>\n  {children}\n</${componentName}>`;
    } else {
      jsx = `<${componentName} ${propsString} />`;
    }

    return jsx;
  }

  /**
   * Generate full component file with theme provider
   */
  generateComponentFile(
    element: BaseElement,
    componentName: string,
    tokens?: DesignTokens
  ): string {
    const jsx = this.generate(element, componentName, tokens);

    const imports: string[] = [
      "import React from 'react';",
      `import { ${componentName} } from '@/components/${componentName}';`,
    ];

    if (this.options.includeThemeProvider) {
      imports.push("import { ThemeProvider } from '@/components/theme-provider';");
    }

    let componentBody = `export function ${componentName}Component({ data }${this.options.typescript ? `: { data: any }` : ''}) {
  return (
    ${this.indentCode(jsx, 4)}
  );
}`;

    if (this.options.includeThemeProvider) {
      componentBody = `export function ${componentName}Component({ data }${this.options.typescript ? `: { data: any }` : ''}) {
  return (
    <ThemeProvider>
      ${this.indentCode(jsx, 6)}
    </ThemeProvider>
  );
}`;
    }

    return `${imports.join('\n')}

${componentBody}

export default ${componentName}Component;
`;
  }

  /**
   * Generate classNames with CSS variable support
   */
  private generateClassNames(props: Record<string, unknown>, tokens?: DesignTokens): string[] {
    const classes: string[] = [];

    if (!this.options.useCSSVariables || !tokens) {
      // Fallback to standard Tailwind classes
      if (typeof props.padding === 'number') {
        classes.push(`p-${props.padding}`);
      }
      if (typeof props.margin === 'number') {
        classes.push(`m-${props.margin}`);
      }
      if (typeof props.rounding === 'number') {
        const roundingMap: Record<number, string> = {
          0: 'rounded-none',
          1: 'rounded-sm',
          2: 'rounded-md',
          3: 'rounded-lg',
          4: 'rounded-xl',
          5: 'rounded-full',
        };
        classes.push(roundingMap[props.rounding] || 'rounded-md');
      }
      return classes;
    }

    // CSS Variable-based classes
    if (typeof props.bgColor === 'string') {
      const cssVar = this.mapColorToCSSVar(props.bgColor, tokens);
      if (cssVar) {
        classes.push(`bg-[${cssVar}]`);
      }
    }

    if (typeof props.textColor === 'string') {
      const cssVar = this.mapColorToCSSVar(props.textColor, tokens);
      if (cssVar) {
        classes.push(`text-[${cssVar}]`);
      }
    }

    if (typeof props.rounding === 'string' || typeof props.rounding === 'number') {
      // Use CSS variable for border radius
      const radiusKey = typeof props.rounding === 'number' 
        ? this.numberToRadiusKey(props.rounding) 
        : props.rounding;
      classes.push(`rounded-[var(--radius-${radiusKey})]`);
    }

    if (typeof props.shadow === 'string' || typeof props.shadow === 'number') {
      const shadowKey = typeof props.shadow === 'number'
        ? this.numberToShadowKey(props.shadow)
        : props.shadow;
      classes.push(`shadow-[var(--shadow-${shadowKey})]`);
    }

    return classes;
  }

  /**
   * Check if prop is a color property
   */
  private isColorProp(key: string): boolean {
    return key.toLowerCase().includes('color') || 
           key === 'bg' || 
           key === 'text' || 
           key === 'border';
  }

  /**
   * Map color value to CSS variable
   */
  private mapColorToCSSVar(color: string, tokens: DesignTokens): string | null {
    // Check if color matches any token color
    for (const [key, value] of Object.entries(tokens.colors)) {
      const valueStr = String(value);
      if (valueStr.toLowerCase() === color.toLowerCase()) {
        return `var(--color-${key})`;
      }
    }

    // If color is already a token name
    if (tokens.colors[color as keyof typeof tokens.colors]) {
      return `var(--color-${color})`;
    }

    // Return as-is if not a token
    return null;
  }

  /**
   * Convert number to radius key
   */
  private numberToRadiusKey(value: number): string {
    const map: Record<number, string> = {
      0: 'none',
      1: 'sm',
      2: 'md',
      3: 'lg',
      4: 'xl',
      5: 'full',
    };
    return map[value] || 'md';
  }

  /**
   * Convert number to shadow key
   */
  private numberToShadowKey(value: number): string {
    const map: Record<number, string> = {
      0: 'none',
      1: 'sm',
      2: 'md',
      3: 'lg',
      4: 'xl',
      5: '2xl',
    };
    return map[value] || 'md';
  }

  /**
   * Indent code
   */
  private indentCode(code: string, spaces: number): string {
    const indent = ' '.repeat(spaces);
    return code.split('\n').map(line => indent + line).join('\n');
  }
}

/**
 * Quick helper function
 */
export function generateWithTokens(
  element: BaseElement,
  componentName: string,
  tokens?: DesignTokens,
  options?: TokenAwareGeneratorOptions
): string {
  const generator = new TokenAwareGenerator(options);
  return generator.generate(element, componentName, tokens);
}
