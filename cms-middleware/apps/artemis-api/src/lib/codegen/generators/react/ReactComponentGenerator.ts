/**
 * React Component Generator
 * Converts Artemis elements to production-ready React components
 */

import type { AnyElement } from 'artemis-core';

export interface ReactGeneratorOptions {
  typescript?: boolean;
  styleFormat?: 'tailwind' | 'css-modules' | 'styled-components' | 'emotion';
  componentType?: 'functional' | 'class';
  hooks?: boolean;
  propTypes?: boolean;
  exportType?: 'named' | 'default';
}

export interface GeneratedComponent {
  name: string;
  code: string;
  imports: string[];
  props?: string;
  styles?: string;
  dependencies?: string[];
  metadata?: ComponentMetadata;
}

export interface ComponentMetadata {
  optimizations?: {
    useMemo: boolean;
    useCallback: boolean;
    reactMemo: boolean;
    reason?: string;
  };
  complexity?: {
    childrenCount: number;
    hasEffects: boolean;
    hasInteractivity: boolean;
    styleCount: number;
  };
}

export interface OptimizationOptions {
  useMemo?: boolean;
  useCallback?: boolean;
  autoDetect?: boolean;
}

export class ReactComponentGenerator {
  private options: Required<ReactGeneratorOptions>;

  constructor(options: ReactGeneratorOptions = {}) {
    this.options = {
      typescript: options.typescript ?? true,
      styleFormat: options.styleFormat ?? 'tailwind',
      componentType: options.componentType ?? 'functional',
      hooks: options.hooks ?? true,
      propTypes: options.propTypes ?? false,
      exportType: options.exportType ?? 'named',
    };
  }

  /**
   * Generate React component from Artemis element
   */
  generate(element: AnyElement, name: string): GeneratedComponent {
    const imports = this.generateImports(element);
    const props = this.generateProps(element, name);
    const code = this.generateComponent(element, name, props);
    const styles = this.generateStyles(element);
    const dependencies = this.extractDependencies(element);

    return {
      name,
      code,
      imports,
      props,
      styles,
      dependencies,
    };
  }

  /**
   * Generate React component with performance optimizations
   */
  generateWithOptimizations(
    element: AnyElement,
    name: string,
    options: OptimizationOptions = {}
  ): GeneratedComponent {
    const baseResult = this.generate(element, name);
    
    // Auto-detect if optimizations are needed
    const shouldOptimize = options.autoDetect
      ? this.shouldOptimizeComponent(element)
      : (options.useMemo || options.useCallback);

    if (!shouldOptimize) {
      return baseResult;
    }

    // Calculate complexity metrics
    const complexity = this.calculateComplexity(element);
    
    // Determine which optimizations to apply
    const useMemo = options.useMemo ?? (options.autoDetect ? complexity.childrenCount > 2 : false);
    const useCallback = options.useCallback ?? (options.autoDetect ? complexity.hasInteractivity : false);
    
    const optimizations = {
      useMemo,
      useCallback,
      reactMemo: shouldOptimize,
      reason: options.autoDetect ? this.getOptimizationReason(complexity) : undefined,
    };

    // Wrap component with React.memo
    let optimizedCode = baseResult.code;
    if (optimizations.reactMemo) {
      optimizedCode = this.wrapWithReactMemo(optimizedCode, name);
    }

    // Add useMemo and useCallback hooks
    if (useMemo || useCallback) {
      optimizedCode = this.addOptimizationHooks(
        optimizedCode,
        name,
        useMemo,
        useCallback
      );
    }

    // Update imports to include React hooks
    const updatedImports = this.updateImportsForOptimizations(
      baseResult.imports,
      optimizations
    );

    return {
      ...baseResult,
      code: optimizedCode,
      imports: updatedImports,
      metadata: {
        optimizations,
        complexity,
      },
    };
  }

  /**
   * Generate imports for component
   */
  private generateImports(_element: AnyElement): string[] {
    const imports: string[] = [];

    // React import
    if (this.options.componentType === 'functional' && this.options.hooks) {
      imports.push("import React, { useState, useEffect, useCallback } from 'react';");
    } else {
      imports.push("import React from 'react';");
    }

    // Style imports
    if (this.options.styleFormat === 'css-modules') {
      imports.push("import styles from './styles.module.css';");
    } else if (this.options.styleFormat === 'styled-components') {
      imports.push("import styled from 'styled-components';");
    } else if (this.options.styleFormat === 'emotion') {
      imports.push("import { css } from '@emotion/react';");
    }

    // PropTypes
    if (this.options.propTypes) {
      imports.push("import PropTypes from 'prop-types';");
    }

    // TODO: Extract custom component imports from element metadata
    // TODO: Extract npm package imports (GSAP, Three.js, etc.)

    return imports;
  }

  /**
   * Generate TypeScript props interface or PropTypes
   */
  private generateProps(element: AnyElement, name: string): string | undefined {
    if (!this.options.typescript && !this.options.propTypes) {
      return undefined;
    }

    // Extract props from element metadata and styles
    const propsList: string[] = [];
    
    // Always include className for customization
    propsList.push('className?: string;');
    
    // Add children prop
    propsList.push('children?: React.ReactNode;');
    
    // Extract event handlers from element metadata
    // TODO: Get from element.metadata.events when implemented
    const hasInteractivity = this.hasInteractivity(element);
    if (hasInteractivity) {
      propsList.push('onClick?: () => void;');
      propsList.push('onMouseEnter?: () => void;');
      propsList.push('onMouseLeave?: () => void;');
    }
    
    // Add style prop only if needed for dynamic styling
    if (this.options.styleFormat !== 'tailwind') {
      propsList.push('style?: React.CSSProperties;');
    }

    if (this.options.typescript) {
      const interfaceName = `${this.capitalizeFirst(name)}Props`;
      return `interface ${interfaceName} {
  ${propsList.join('\n  ')}
}`;
    }

    if (this.options.propTypes) {
      const propsMapping = propsList.map(prop => {
        const [propName] = prop.split(':');
        const cleanName = propName.replace('?', '').trim();
        if (cleanName === 'className') return `${cleanName}: PropTypes.string`;
        if (cleanName === 'style') return `${cleanName}: PropTypes.object`;
        if (cleanName === 'children') return `${cleanName}: PropTypes.node`;
        if (cleanName.startsWith('on')) return `${cleanName}: PropTypes.func`;
        return `${cleanName}: PropTypes.any`;
      });
      
      return `${this.capitalizeFirst(name)}.propTypes = {
  ${propsMapping.join(',\n  ')},
};`;
    }

    return undefined;
  }

  /**
   * Generate component code
   */
  private generateComponent(element: AnyElement, name: string, props?: string): string {
    const propsInterface = props || '';
    const componentName = this.capitalizeFirst(name);
    
    if (this.options.componentType === 'functional') {
      return this.generateFunctionalComponent(element, componentName, propsInterface);
    } else {
      return this.generateClassComponent(element, componentName, propsInterface);
    }
  }

  /**
   * Generate functional component
   */
  private generateFunctionalComponent(
    element: AnyElement,
    name: string,
    propsInterface: string
  ): string {
    let component = '';

    // Props interface
    if (propsInterface) {
      component += `${propsInterface}\n\n`;
    }

    // Extract prop names for destructuring
    const hasInteractivity = this.hasInteractivity(element);
    const propNames = ['className', 'children'];
    if (hasInteractivity) {
      propNames.push('onClick', 'onMouseEnter', 'onMouseLeave');
    }
    
    const propsType = this.options.typescript ? `: ${name}Props` : '';
    const propsDestructure = `{ ${propNames.join(', ')} }`;

    // Component definition with destructuring
    component += `export ${this.options.exportType === 'default' ? 'default ' : ''}function ${name}(${propsDestructure}${propsType}) {\n`;

    // State (if needed)
    if (hasInteractivity) {
      component += `  const [state, setState] = useState({});\n\n`;
    }

    // Effects (if needed)
    if (this.hasEffects(element)) {
      component += `  useEffect(() => {\n`;
      component += `    // Component mounted\n`;
      component += `    return () => {\n`;
      component += `      // Cleanup\n`;
      component += `    };\n`;
      component += `  }, []);\n\n`;
    }

    // JSX return
    component += `  return (\n`;
    component += this.generateJSX(element, 2);
    component += `  );\n`;
    component += `}\n`;

    return component;
  }

  /**
   * Generate class component
   */
  private generateClassComponent(
    element: AnyElement,
    name: string,
    propsInterface: string
  ): string {
    let component = '';

    // Props interface
    if (propsInterface) {
      component += `${propsInterface}\n\n`;
    }

    // Class definition
    component += `export ${this.options.exportType === 'default' ? 'default ' : ''}class ${name} extends React.Component`;
    
    if (this.options.typescript) {
      component += `<${name}Props>`;
    }
    
    component += ` {\n`;

    // State
    if (this.hasInteractivity(element)) {
      component += `  state = {};\n\n`;
    }

    // Lifecycle methods
    component += `  componentDidMount() {\n`;
    component += `    // Component mounted\n`;
    component += `  }\n\n`;

    component += `  componentWillUnmount() {\n`;
    component += `    // Cleanup\n`;
    component += `  }\n\n`;

    // Event handlers
    const handlers = this.generateEventHandlers(element);
    if (handlers) {
      component += `${handlers}\n`;
    }

    // Render
    component += `  render() {\n`;
    component += `    return (\n`;
    component += this.generateJSX(element, 3);
    component += `    );\n`;
    component += `  }\n`;
    component += `}\n`;

    return component;
  }

  /**
   * Generate JSX for element
   */
  private generateJSX(element: AnyElement, indent: number = 0): string {
    const indentStr = '  '.repeat(indent);
    const tagName = this.getHTMLTag(element);
    const className = this.generateClassName(element);
    const style = this.generateInlineStyle(element);
    const attributes = this.generateAttributes(element);

    let jsx = `${indentStr}<${tagName}`;

    // ClassName
    if (className) {
      jsx += ` className="${className}"`;
    }

    // Inline style
    if (style && this.options.styleFormat === 'tailwind') {
      // Tailwind uses className, no inline styles
    } else if (style) {
      jsx += ` style={${JSON.stringify(style)}}`;
    }

    // Other attributes
    if (attributes) {
      jsx += ` ${attributes}`;
    }

    jsx += '>\n';

    // Children - Render the children prop
    if (element.type === 'text') {
      // For text elements, render the content directly
      jsx += `${indentStr}  ${this.escapeJSX(element.content || '')}\n`;
    } else {
      // For container elements, render the {children} prop
      // This allows users to pass children when using the component
      jsx += `${indentStr}  {children}\n`;
    }

    jsx += `${indentStr}</${tagName}>\n`;

    return jsx;
  }

  /**
   * Generate event handlers
   */
  private generateEventHandlers(_element: AnyElement): string | null {
    // TODO: Extract event handlers from element metadata
    return null;
  }

  /**
   * Generate styles
   */
  private generateStyles(element: AnyElement): string | undefined {
    if (this.options.styleFormat === 'tailwind') {
      return undefined; // Tailwind uses utility classes
    }

    if (this.options.styleFormat === 'css-modules') {
      return this.generateCSSModule(element);
    }

    if (this.options.styleFormat === 'styled-components') {
      return this.generateStyledComponent(element);
    }

    return undefined;
  }

  /**
   * Generate CSS Module
   */
  private generateCSSModule(element: AnyElement): string {
    let css = `.container {\n`;
    
    // Layout
    const layout = element.styles?.layout;
    if (layout) {
      if (layout.width) css += `  width: ${layout.width};\n`;
      if (layout.height) css += `  height: ${layout.height};\n`;
      if (layout.position) css += `  position: ${layout.position};\n`;
    }

    // Spacing
    const spacing = element.styles?.spacing;
    if (spacing?.padding) {
      css += `  padding-top: ${spacing.padding.top};\n`;
      css += `  padding-right: ${spacing.padding.right};\n`;
      css += `  padding-bottom: ${spacing.padding.bottom};\n`;
      css += `  padding-left: ${spacing.padding.left};\n`;
    }
    if (spacing?.margin) {
      css += `  margin-top: ${spacing.margin.top};\n`;
      css += `  margin-right: ${spacing.margin.right};\n`;
      css += `  margin-bottom: ${spacing.margin.bottom};\n`;
      css += `  margin-left: ${spacing.margin.left};\n`;
    }

    // Typography
    const typography = element.styles?.typography;
    if (typography) {
      if (typography.fontSize) css += `  font-size: ${typography.fontSize};\n`;
      if (typography.fontWeight) css += `  font-weight: ${typography.fontWeight};\n`;
      if (typography.color) css += `  color: ${typography.color};\n`;
    }

    css += `}\n`;
    return css;
  }

  /**
   * Generate Styled Component
   */
  private generateStyledComponent(element: AnyElement): string {
    const tagName = this.getHTMLTag(element);
    
    let styled = `const StyledElement = styled.${tagName}\`\n`;

    // Layout
    const layout = element.styles?.layout;
    if (layout) {
      if (layout.width) styled += `  width: ${layout.width};\n`;
      if (layout.height) styled += `  height: ${layout.height};\n`;
      if (layout.position) styled += `  position: ${layout.position};\n`;
    }

    // Spacing
    const spacing = element.styles?.spacing;
    if (spacing?.padding) {
      styled += `  padding-top: ${spacing.padding.top};\n`;
      styled += `  padding-right: ${spacing.padding.right};\n`;
      styled += `  padding-bottom: ${spacing.padding.bottom};\n`;
      styled += `  padding-left: ${spacing.padding.left};\n`;
    }
    if (spacing?.margin) {
      styled += `  margin-top: ${spacing.margin.top};\n`;
      styled += `  margin-right: ${spacing.margin.right};\n`;
      styled += `  margin-bottom: ${spacing.margin.bottom};\n`;
      styled += `  margin-left: ${spacing.margin.left};\n`;
    }

    // Typography
    const typography = element.styles?.typography;
    if (typography) {
      if (typography.fontSize) styled += `  font-size: ${typography.fontSize};\n`;
      if (typography.fontWeight) styled += `  font-weight: ${typography.fontWeight};\n`;
      if (typography.color) styled += `  color: ${typography.color};\n`;
    }

    styled += `\`;\n`;
    return styled;
  }

  /**
   * Generate className for element
   */
  private generateClassName(element: AnyElement): string {
    if (this.options.styleFormat !== 'tailwind') {
      return 'container';
    }

    const classes: string[] = [];

    // Layout - Use standard Tailwind utilities
    const layout = element.styles?.layout;
    if (layout) {
      // Width mapping
      if (layout.width === '100%') classes.push('w-full');
      else if (layout.width === '50%') classes.push('w-1/2');
      else if (layout.width === '33.333%') classes.push('w-1/3');
      else if (layout.width === '25%') classes.push('w-1/4');
      else if (layout.width === 'auto') classes.push('w-auto');
      else if (layout.width) classes.push(`w-[${layout.width}]`);

      // Height mapping
      if (layout.height === '100vh') classes.push('h-screen');
      else if (layout.height === '100%') classes.push('h-full');
      else if (layout.height === '50vh') classes.push('h-[50vh]');
      else if (layout.height === 'auto') classes.push('h-auto');
      else if (layout.height) classes.push(`h-[${layout.height}]`);

      // Position
      if (layout.position === 'relative') classes.push('relative');
      else if (layout.position === 'absolute') classes.push('absolute');
      else if (layout.position === 'fixed') classes.push('fixed');
      else if (layout.position === 'sticky') classes.push('sticky');
    }

    // Flexbox - Complete mapping
    const flex = element.styles?.flex;
    if (flex) {
      if (flex.display === 'flex') classes.push('flex');
      
      // Flex direction
      if (flex.flexDirection === 'column') classes.push('flex-col');
      else if (flex.flexDirection === 'row-reverse') classes.push('flex-row-reverse');
      else if (flex.flexDirection === 'column-reverse') classes.push('flex-col-reverse');
      
      // Align items
      if (flex.alignItems === 'center') classes.push('items-center');
      else if (flex.alignItems === 'flex-start') classes.push('items-start');
      else if (flex.alignItems === 'flex-end') classes.push('items-end');
      else if (flex.alignItems === 'stretch') classes.push('items-stretch');
      else if (flex.alignItems === 'baseline') classes.push('items-baseline');
      
      // Justify content
      if (flex.justifyContent === 'center') classes.push('justify-center');
      else if (flex.justifyContent === 'flex-start') classes.push('justify-start');
      else if (flex.justifyContent === 'flex-end') classes.push('justify-end');
      else if (flex.justifyContent === 'space-between') classes.push('justify-between');
      else if (flex.justifyContent === 'space-around') classes.push('justify-around');
      else if (flex.justifyContent === 'space-evenly') classes.push('justify-evenly');
      
      // Flex wrap
      if (flex.flexWrap === 'wrap') classes.push('flex-wrap');
      else if (flex.flexWrap === 'wrap-reverse') classes.push('flex-wrap-reverse');
      else if (flex.flexWrap === 'nowrap') classes.push('flex-nowrap');
      
      // Gap
      if (flex.gap) {
        const gapValue = parseInt(flex.gap as string);
        if (gapValue === 4) classes.push('gap-1');
        else if (gapValue === 8) classes.push('gap-2');
        else if (gapValue === 12) classes.push('gap-3');
        else if (gapValue === 16) classes.push('gap-4');
        else if (gapValue === 20) classes.push('gap-5');
        else classes.push(`gap-[${flex.gap}]`);
      }
    }

    // Grid layout
    const grid = element.styles?.grid;
    if (grid) {
      if (grid.display === 'grid') classes.push('grid');
      
      // Grid columns
      if (grid.gridTemplateColumns) {
        const cols = grid.gridTemplateColumns;
        if (cols === 'repeat(2, 1fr)' || cols === '1fr 1fr') classes.push('grid-cols-2');
        else if (cols === 'repeat(3, 1fr)' || cols === '1fr 1fr 1fr') classes.push('grid-cols-3');
        else if (cols === 'repeat(4, 1fr)') classes.push('grid-cols-4');
        else if (cols === 'repeat(6, 1fr)') classes.push('grid-cols-6');
        else if (cols === 'repeat(12, 1fr)') classes.push('grid-cols-12');
        else classes.push(`grid-cols-[${cols}]`);
      }
      
      // Grid gap
      if (grid.gap) {
        const gapValue = parseInt(grid.gap as string);
        if (gapValue === 16) classes.push('gap-4');
        else if (gapValue === 20) classes.push('gap-5');
        else if (gapValue === 24) classes.push('gap-6');
        else classes.push(`gap-[${grid.gap}]`);
      }
    }

    // Background
    const background = element.styles?.background;
    if (background?.color) {
      const bgColor = background.color;
      // Hex to Tailwind mapping
      if (bgColor === '#ffffff' || bgColor === '#fff') classes.push('bg-white');
      else if (bgColor === '#000000' || bgColor === '#000') classes.push('bg-black');
      else if (bgColor === '#1a1a2e') classes.push('bg-slate-900');
      else if (bgColor === '#f3f4f6') classes.push('bg-gray-100');
      else if (bgColor === '#3b82f6') classes.push('bg-blue-500');
      else if (bgColor === '#8b5cf6') classes.push('bg-purple-500');
      else if (bgColor === '#ef4444') classes.push('bg-red-500');
      else classes.push(`bg-[${bgColor}]`);
    }

    // Spacing - Padding
    const spacing = element.styles?.spacing;
    if (spacing?.padding) {
      const { top, right, bottom, left } = spacing.padding;
      // Check if all sides are equal
      if (top === right && right === bottom && bottom === left) {
        const val = parseInt(top);
        if (val === 0) classes.push('p-0');
        else if (val === 4) classes.push('p-1');
        else if (val === 8) classes.push('p-2');
        else if (val === 12) classes.push('p-3');
        else if (val === 16) classes.push('p-4');
        else if (val === 20) classes.push('p-5');
        else if (val === 40) classes.push('p-10');
        else classes.push(`p-[${top}]`);
      } else {
        // Different values
        if (top) {
          const val = parseInt(top);
          if (val === 20) classes.push('pt-5');
          else if (val === 40) classes.push('pt-10');
          else classes.push(`pt-[${top}]`);
        }
        if (right) {
          const val = parseInt(right);
          if (val === 20) classes.push('pr-5');
          else classes.push(`pr-[${right}]`);
        }
        if (bottom) {
          const val = parseInt(bottom);
          if (val === 20) classes.push('pb-5');
          else if (val === 40) classes.push('pb-10');
          else classes.push(`pb-[${bottom}]`);
        }
        if (left) {
          const val = parseInt(left);
          if (val === 20) classes.push('pl-5');
          else classes.push(`pl-[${left}]`);
        }
      }
    }

    // Typography
    const typography = element.styles?.typography;
    if (typography) {
      // Font size
      if (typography.fontSize) {
        const size = typography.fontSize;
        if (size === '12px') classes.push('text-xs');
        else if (size === '14px') classes.push('text-sm');
        else if (size === '16px') classes.push('text-base');
        else if (size === '18px') classes.push('text-lg');
        else if (size === '20px') classes.push('text-xl');
        else if (size === '24px') classes.push('text-2xl');
        else if (size === '30px') classes.push('text-3xl');
        else if (size === '36px') classes.push('text-4xl');
        else classes.push(`text-[${size}]`);
      }
      
      // Font weight
      if (typography.fontWeight) {
        const weight = typography.fontWeight;
        if (weight === 300) classes.push('font-light');
        else if (weight === 400 || weight === 'normal') classes.push('font-normal');
        else if (weight === 500) classes.push('font-medium');
        else if (weight === 600) classes.push('font-semibold');
        else if (weight === 700 || weight === 'bold') classes.push('font-bold');
        else classes.push(`font-[${weight}]`);
      }
      
      // Text color
      if (typography.color) {
        const color = typography.color;
        if (color === '#ffffff' || color === '#fff') classes.push('text-white');
        else if (color === '#000000' || color === '#000') classes.push('text-black');
        else if (color === '#6b7280') classes.push('text-gray-500');
        else if (color === '#3b82f6') classes.push('text-blue-500');
        else classes.push(`text-[${color}]`);
      }
    }

    // Border styles
    const border = element.styles?.border;
    if (border) {
      // Border width
      if (border.width === '1px') classes.push('border');
      else if (border.width === '2px') classes.push('border-2');
      else if (border.width === '4px') classes.push('border-4');
      else if (border.width === '8px') classes.push('border-8');
      else if (border.width !== '0px') classes.push(`border-[${border.width}]`);

      // Border style
      if (border.style === 'dashed') classes.push('border-dashed');
      else if (border.style === 'dotted') classes.push('border-dotted');
      else if (border.style === 'double') classes.push('border-double');
      else if (border.style === 'none') classes.push('border-none');

      // Border color
      if (border.color) {
        const color = border.color;
        if (color === '#e5e7eb') classes.push('border-gray-200');
        else if (color === '#d1d5db') classes.push('border-gray-300');
        else if (color === '#9ca3af') classes.push('border-gray-400');
        else if (color === '#000000' || color === '#000') classes.push('border-black');
        else classes.push(`border-[${color}]`);
      }

      // Border radius
      if (border.radius) {
        const { topLeft, topRight, bottomRight, bottomLeft } = border.radius;
        // Check if all corners are equal
        if (topLeft === topRight && topRight === bottomRight && bottomRight === bottomLeft) {
          const val = parseInt(topLeft);
          if (val === 0) classes.push('rounded-none');
          else if (val === 4) classes.push('rounded');
          else if (val === 6) classes.push('rounded-md');
          else if (val === 8) classes.push('rounded-lg');
          else if (val === 12) classes.push('rounded-xl');
          else if (val === 16) classes.push('rounded-2xl');
          else if (val === 9999) classes.push('rounded-full');
          else classes.push(`rounded-[${topLeft}]`);
        }
      }
    }

    // Effects (shadows, opacity, filters)
    const effects = element.styles?.effects;
    if (effects) {
      // Opacity
      if (effects.opacity !== undefined) {
        const opacity = Math.round(effects.opacity * 100);
        if (opacity === 0) classes.push('opacity-0');
        else if (opacity === 5) classes.push('opacity-5');
        else if (opacity === 10) classes.push('opacity-10');
        else if (opacity === 25) classes.push('opacity-25');
        else if (opacity === 50) classes.push('opacity-50');
        else if (opacity === 75) classes.push('opacity-75');
        else if (opacity === 90) classes.push('opacity-90');
        else if (opacity === 95) classes.push('opacity-95');
        else if (opacity === 100) classes.push('opacity-100');
        else classes.push(`opacity-[${opacity}]`);
      }

      // Box shadow
      if (effects.boxShadow && effects.boxShadow.length > 0) {
        const shadow = effects.boxShadow[0];
        // Detect shadow size by blur radius
        if (shadow.blur <= 3) classes.push('shadow-sm');
        else if (shadow.blur <= 6) classes.push('shadow');
        else if (shadow.blur <= 10) classes.push('shadow-md');
        else if (shadow.blur <= 15) classes.push('shadow-lg');
        else if (shadow.blur <= 25) classes.push('shadow-xl');
        else classes.push('shadow-2xl');
      }

      // Filters
      if (effects.filter) {
        const filter = effects.filter;
        
        // Blur
        if (filter.blur !== undefined) {
          if (filter.blur === 0) classes.push('blur-none');
          else if (filter.blur <= 4) classes.push('blur-sm');
          else if (filter.blur <= 8) classes.push('blur');
          else if (filter.blur <= 12) classes.push('blur-md');
          else if (filter.blur <= 16) classes.push('blur-lg');
          else classes.push('blur-xl');
        }

        // Brightness
        if (filter.brightness !== undefined) {
          const brightness = Math.round(filter.brightness * 100);
          if (brightness === 0) classes.push('brightness-0');
          else if (brightness === 50) classes.push('brightness-50');
          else if (brightness === 75) classes.push('brightness-75');
          else if (brightness === 90) classes.push('brightness-90');
          else if (brightness === 100) classes.push('brightness-100');
          else if (brightness === 110) classes.push('brightness-110');
          else if (brightness === 120 || brightness === 125) classes.push('brightness-125');
          else if (brightness === 150) classes.push('brightness-150');
          else if (brightness >= 200) classes.push('brightness-200');
          else classes.push(`brightness-[${brightness}%]`);
        }

        // Grayscale
        if (filter.grayscale !== undefined) {
          if (filter.grayscale === 0) classes.push('grayscale-0');
          else if (filter.grayscale === 1) classes.push('grayscale');
        }
      }
    }

    // Responsive breakpoints
    const responsive = element.styles?.responsive;
    if (responsive) {
      const breakpoints: Array<'sm' | 'md' | 'lg' | 'xl' | '2xl'> = ['sm', 'md', 'lg', 'xl', '2xl'];
      
      for (const breakpoint of breakpoints) {
        const breakpointStyles = responsive[breakpoint];
        if (!breakpointStyles) continue;

        // Responsive layout
        if (breakpointStyles.layout) {
          const layout = breakpointStyles.layout;
          
          // Width
          if (layout.width === '100%') classes.push(`${breakpoint}:w-full`);
          else if (layout.width === '50%') classes.push(`${breakpoint}:w-1/2`);
          else if (layout.width === '33.333%') classes.push(`${breakpoint}:w-1/3`);
          else if (layout.width === '25%') classes.push(`${breakpoint}:w-1/4`);
          else if (layout.width === 'auto') classes.push(`${breakpoint}:w-auto`);
          else if (layout.width) classes.push(`${breakpoint}:w-[${layout.width}]`);

          // Height
          if (layout.height === '100vh') classes.push(`${breakpoint}:h-screen`);
          else if (layout.height === '100%') classes.push(`${breakpoint}:h-full`);
          else if (layout.height === 'auto') classes.push(`${breakpoint}:h-auto`);
          else if (layout.height) classes.push(`${breakpoint}:h-[${layout.height}]`);
        }

        // Responsive flex
        if (breakpointStyles.flex) {
          const flex = breakpointStyles.flex;
          
          if (flex.flexDirection === 'column') classes.push(`${breakpoint}:flex-col`);
          else if (flex.flexDirection === 'row') classes.push(`${breakpoint}:flex-row`);
          else if (flex.flexDirection === 'row-reverse') classes.push(`${breakpoint}:flex-row-reverse`);
          else if (flex.flexDirection === 'column-reverse') classes.push(`${breakpoint}:flex-col-reverse`);

          if (flex.alignItems === 'center') classes.push(`${breakpoint}:items-center`);
          else if (flex.alignItems === 'flex-start') classes.push(`${breakpoint}:items-start`);
          else if (flex.alignItems === 'flex-end') classes.push(`${breakpoint}:items-end`);

          if (flex.justifyContent === 'center') classes.push(`${breakpoint}:justify-center`);
          else if (flex.justifyContent === 'flex-start') classes.push(`${breakpoint}:justify-start`);
          else if (flex.justifyContent === 'flex-end') classes.push(`${breakpoint}:justify-end`);
          else if (flex.justifyContent === 'space-between') classes.push(`${breakpoint}:justify-between`);
        }

        // Responsive typography
        if (breakpointStyles.typography) {
          const typo = breakpointStyles.typography;
          
          if (typo.fontSize) {
            const size = typo.fontSize;
            if (size === '12px') classes.push(`${breakpoint}:text-xs`);
            else if (size === '14px') classes.push(`${breakpoint}:text-sm`);
            else if (size === '16px') classes.push(`${breakpoint}:text-base`);
            else if (size === '18px') classes.push(`${breakpoint}:text-lg`);
            else if (size === '20px') classes.push(`${breakpoint}:text-xl`);
            else if (size === '24px') classes.push(`${breakpoint}:text-2xl`);
            else if (size === '30px') classes.push(`${breakpoint}:text-3xl`);
            else classes.push(`${breakpoint}:text-[${size}]`);
          }
        }

        // Responsive spacing
        if (breakpointStyles.spacing?.padding) {
          const { top, right, bottom, left } = breakpointStyles.spacing.padding;
          
          // Check if all sides are equal
          if (top && top === right && right === bottom && bottom === left) {
            const val = parseInt(top);
            if (val === 0) classes.push(`${breakpoint}:p-0`);
            else if (val === 16) classes.push(`${breakpoint}:p-4`);
            else if (val === 20) classes.push(`${breakpoint}:p-5`);
            else if (val === 40) classes.push(`${breakpoint}:p-10`);
            else classes.push(`${breakpoint}:p-[${top}]`);
          }
        }
      }
    }

    return classes.join(' ');
  }

  /**
   * Generate inline style object
   */
  private generateInlineStyle(_element: AnyElement): Record<string, any> | null {
    if (this.options.styleFormat === 'tailwind') {
      return null;
    }

    const style: Record<string, any> = {};

    // TODO: Convert element styles to React style object

    return Object.keys(style).length > 0 ? style : null;
  }

  /**
   * Generate HTML attributes
   */
  private generateAttributes(_element: AnyElement): string {
    const attrs: string[] = [];

    // TODO: Extract attributes from element metadata
    // Examples: id, data-*, aria-*, role, etc.

    return attrs.join(' ');
  }

  /**
   * Extract npm dependencies
   */
  private extractDependencies(_element: AnyElement): string[] {
    const deps: string[] = [];

    // React is always needed
    deps.push('react');

    // Style dependencies
    if (this.options.styleFormat === 'styled-components') {
      deps.push('styled-components');
    } else if (this.options.styleFormat === 'emotion') {
      deps.push('@emotion/react');
    }

    if (this.options.propTypes) {
      deps.push('prop-types');
    }

    // TODO: Extract custom dependencies from element metadata
    // Examples: gsap, three, framer-motion, etc.

    return deps;
  }

  /**
   * Helper: Get HTML tag for element type
   */
  private getHTMLTag(element: AnyElement): string {
    const tagMap: Record<string, string> = {
      container: 'div',
      text: 'p',
      button: 'button',
      input: 'input',
      image: 'img',
      // TODO: Add more mappings
    };

    return tagMap[element.type] || 'div';
  }

  /**
   * Helper: Check if element has interactivity
   */
  private hasInteractivity(_element: AnyElement): boolean {
    // TODO: Check element metadata for event handlers
    return false;
  }

  /**
   * Helper: Check if element needs effects
   */
  private hasEffects(_element: AnyElement): boolean {
    // TODO: Check element metadata for animations, API calls, etc.
    return false;
  }

  /**
   * Helper: Capitalize first letter
   */
  private capitalizeFirst(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /**
   * Helper: Escape JSX special characters
   */
  private escapeJSX(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/{/g, '&#x7B;')
      .replace(/}/g, '&#x7D;');
  }

  /**
   * Calculate component complexity metrics
   */
  private calculateComplexity(element: AnyElement): NonNullable<ComponentMetadata['complexity']> {
    const childrenCount = element.children?.length || 0;
    const hasEffects = this.hasEffects(element);
    const hasInteractivity = this.hasInteractivity(element);
    
    // Count style properties
    let styleCount = 0;
    if (element.styles) {
      styleCount += element.styles.layout ? 1 : 0;
      styleCount += element.styles.typography ? 1 : 0;
      styleCount += element.styles.spacing ? 1 : 0;
      styleCount += element.styles.border ? 1 : 0;
      styleCount += element.styles.background ? 1 : 0;
      styleCount += element.styles.effects ? 1 : 0;
      styleCount += element.styles.responsive ? Object.keys(element.styles.responsive).length : 0;
    }

    return {
      childrenCount,
      hasEffects,
      hasInteractivity,
      styleCount,
    };
  }

  /**
   * Determine if component should be optimized
   */
  private shouldOptimizeComponent(element: AnyElement): boolean {
    const complexity = this.calculateComplexity(element);
    
    // Optimize if:
    // - Has 3+ children (complex tree)
    // - Has 5+ style properties (heavy styling)
    // - Has interactivity + effects (performance critical)
    return (
      complexity.childrenCount >= 3 ||
      complexity.styleCount >= 5 ||
      (complexity.hasInteractivity && complexity.hasEffects)
    );
  }

  /**
   * Get human-readable optimization reason
   */
  private getOptimizationReason(complexity: NonNullable<ComponentMetadata['complexity']>): string {
    const reasons: string[] = [];
    
    if (complexity.childrenCount >= 3) {
      reasons.push(`${complexity.childrenCount} children (complex tree)`);
    }
    if (complexity.styleCount >= 5) {
      reasons.push(`${complexity.styleCount} style properties (heavy styling)`);
    }
    if (complexity.hasInteractivity && complexity.hasEffects) {
      reasons.push('interactive with effects (performance critical)');
    }
    
    return reasons.join(', ');
  }

  /**
   * Wrap component with React.memo
   */
  private wrapWithReactMemo(code: string, componentName: string): string {
    // Find the export statement
    const exportRegex = /export (?:default )?function (\w+)/;
    const match = code.match(exportRegex);
    
    if (!match) return code;
    
    // Remove export from function declaration
    let modifiedCode = code.replace(exportRegex, 'function $1');
    
    // Add React.memo wrapper at the end
    modifiedCode += `\n\nexport default React.memo(${componentName});`;
    
    return modifiedCode;
  }

  /**
   * Add optimization hooks (useMemo, useCallback) to component
   */
  private addOptimizationHooks(
    code: string,
    _componentName: string,
    addUseMemo: boolean,
    addUseCallback: boolean
  ): string {
    // Find the return statement
    const returnIndex = code.indexOf('return (');
    if (returnIndex === -1) return code;
    
    let hooks = '';
    
    if (addUseMemo) {
      hooks += `  // Memoize expensive calculations\n`;
      hooks += `  const memoizedValue = useMemo(() => {\n`;
      hooks += `    // Add your expensive calculations here\n`;
      hooks += `    return {};\n`;
      hooks += `  }, []);\n\n`;
    }
    
    if (addUseCallback) {
      hooks += `  // Memoize event handlers\n`;
      hooks += `  const handleClick = useCallback(() => {\n`;
      hooks += `    // Add your event handler logic here\n`;
      hooks += `  }, []);\n\n`;
    }
    
    // Insert hooks before return statement
    return code.slice(0, returnIndex) + hooks + code.slice(returnIndex);
  }

  /**
   * Update imports to include optimization hooks
   */
  private updateImportsForOptimizations(
    imports: string[],
    optimizations: { useMemo: boolean; useCallback: boolean; reactMemo: boolean }
  ): string[] {
    const updatedImports = [...imports];
    
    // Find React import and add hooks
    const reactImportIndex = updatedImports.findIndex(imp => imp.includes("from 'react'"));
    
    if (reactImportIndex !== -1) {
      let reactImport = updatedImports[reactImportIndex];
      
      // Add useMemo if needed
      if (optimizations.useMemo && !reactImport.includes('useMemo')) {
        reactImport = reactImport.replace("} from 'react'", ", useMemo } from 'react'");
      }
      
      // Add useCallback if needed
      if (optimizations.useCallback && !reactImport.includes('useCallback')) {
        reactImport = reactImport.replace("} from 'react'", ", useCallback } from 'react'");
      }
      
      updatedImports[reactImportIndex] = reactImport;
    }
    
    return updatedImports;
  }
}
