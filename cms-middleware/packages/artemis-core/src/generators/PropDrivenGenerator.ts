/**
 * @file PropDrivenGenerator.ts
 * @description Prop-Driven Component Generator
 * Generates clean TSX with prop spreading and variant patterns
 * Part of Parametric UI Orchestrator system
 */

import type { BaseElement } from '../types';
import { TailwindMapper } from '../services/tailwind-mapper';

export interface PropDrivenGeneratorOptions {
  typescript?: boolean;
  includeVariant?: boolean;
  useSpreadOperator?: boolean;
  includeComments?: boolean;
}

/**
 * Generate prop-driven TSX component code
 */
export class PropDrivenGenerator {
  private options: Required<PropDrivenGeneratorOptions>;

  constructor(options: PropDrivenGeneratorOptions = {}) {
    this.options = {
      typescript: options.typescript ?? true,
      includeVariant: options.includeVariant ?? true,
      useSpreadOperator: options.useSpreadOperator ?? true,
      includeComments: options.includeComments ?? false,
    };
  }

  /**
   * Generate component code from element
   */
  generate(element: BaseElement, componentName?: string): string {
    const name = componentName || this.inferComponentName(element);
    const props = element.componentProps || {};
    const variant = element.variant;

    // Generate prop string
    const propStrings: string[] = [];

    // Add variant first if present
    if (variant && this.options.includeVariant) {
      propStrings.push(`variant="${variant}"`);
    }

    // Convert props to JSX attributes
    for (const [key, value] of Object.entries(props)) {
      if (key === 'children' || key === 'variant') continue; // Skip special props
      
      if (typeof value === 'string') {
        propStrings.push(`${key}="${value}"`);
      } else if (typeof value === 'number') {
        propStrings.push(`${key}={${value}}`);
      } else if (typeof value === 'boolean') {
        if (value) {
          propStrings.push(key); // Boolean true: <Component disabled />
        } else {
          propStrings.push(`${key}={false}`);
        }
      } else if (value !== null && value !== undefined) {
        propStrings.push(`${key}={${JSON.stringify(value)}}`);
      }
    }

    // Generate Tailwind classes from props
    if (props && Object.keys(props).length > 0) {
      const tailwindClasses = TailwindMapper.propsToClasses(props);
      if (tailwindClasses.length > 0) {
        const classString = tailwindClasses.join(' ');
        propStrings.push(`className="${classString}"`);
      }
    }

    // Add spread operator for data binding (if enabled)
    if (this.options.useSpreadOperator) {
      propStrings.push('{...data}');
    }

    // Build component JSX
    const propsString = propStrings.join(' ');
    const children = props.children;

    let jsx: string;
    if (children) {
      jsx = `<${name} ${propsString}>\n  ${children}\n</${name}>`;
    } else if (element.children && element.children.length > 0) {
      jsx = `<${name} ${propsString}>\n  {children}\n</${name}>`;
    } else {
      jsx = `<${name} ${propsString} />`;
    }

    // Add comment if enabled
    if (this.options.includeComments) {
      const comment = `// ${name} - Parametric UI Component\n`;
      return comment + jsx;
    }

    return jsx;
  }

  /**
   * Generate full component file
   */
  generateComponentFile(element: BaseElement, componentName?: string): string {
    const name = componentName || this.inferComponentName(element);
    const jsx = this.generate(element, name);

    // Generate interface if TypeScript
    let interfaceCode = '';
    if (this.options.typescript && element.propSchema) {
      interfaceCode = this.generatePropsInterface(name, element);
    }

    // Build imports
    const imports: string[] = [
      "import React from 'react';",
    ];

    // Add component imports if needed
    if (element.type === 'component') {
      imports.push(`import { ${name} } from '@/components/${name}';`);
    }

    const code = `${imports.join('\n')}

${interfaceCode}
export function ${name}Component({ data }${this.options.typescript ? `: { data: any }` : ''}) {
  return (
    ${this.indentCode(jsx, 4)}
  );
}

export default ${name}Component;
`;

    return code;
  }

  /**
   * Generate TypeScript props interface
   */
  private generatePropsInterface(componentName: string, element: BaseElement): string {
    if (!element.propSchema) return '';

    const fields = element.propSchema.fields;
    const props: string[] = [];

    for (const field of fields) {
      let type = 'unknown';
      switch (field.type) {
        case 'text':
        case 'icon':
        case 'image':
        case 'color':
          type = 'string';
          break;
        case 'number':
        case 'slider':
          type = 'number';
          break;
        case 'boolean':
        case 'toggle':
          type = 'boolean';
          break;
        case 'select':
          if (field.options) {
            const values = field.options.map((opt: { value: string | number }) => `'${opt.value}'`).join(' | ');
            type = values;
          } else {
            type = 'string';
          }
          break;
        default:
          type = 'unknown';
      }

      const optional = field.required ? '' : '?';
      const comment = field.description ? `  /** ${field.description} */\n` : '';
      props.push(`${comment}  ${field.name}${optional}: ${type};`);
    }

    return `interface ${componentName}Props {
${props.join('\n')}
  data?: Record<string, unknown>;
}

`;
  }

  /**
   * Infer component name from element type
   */
  private inferComponentName(element: BaseElement): string {
    if (element.metadata?.name) {
      return this.capitalizeFirst(element.metadata.name);
    }

    if (element.type === 'component') {
      return element.id.split('-')[0] || 'Component';
    }

    switch (element.type) {
      case 'button':
        return 'PixelButton';
      case 'input':
        return 'PixelInput';
      case 'container':
        return 'PixelContainer';
      case 'section':
        return 'PixelSection';
      default:
        return 'PixelComponent';
    }
  }

  /**
   * Capitalize first letter
   */
  private capitalizeFirst(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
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
 * Quick generator function
 */
export function generatePropDrivenTSX(
  element: BaseElement,
  componentName?: string,
  options?: PropDrivenGeneratorOptions
): string {
  const generator = new PropDrivenGenerator(options);
  return generator.generate(element, componentName);
}

/**
 * Generate component file
 */
export function generateComponentFile(
  element: BaseElement,
  componentName?: string,
  options?: PropDrivenGeneratorOptions
): string {
  const generator = new PropDrivenGenerator(options);
  return generator.generateComponentFile(element, componentName);
}
