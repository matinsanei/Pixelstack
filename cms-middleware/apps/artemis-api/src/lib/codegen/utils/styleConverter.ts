/**
 * @file utils/styleConverter.ts
 * @description Convert Artemis styles to various formats
 */

import type { AnyElement } from '../types';

/**
 * Convert styles to Tailwind classes
 */
export function stylesToTailwind(element: AnyElement): string {
  const classes: string[] = [];
  const styles = element.styles;
  
  // Layout
  if (styles.layout) {
    const { width, height, position } = styles.layout;
    
    if (width) {
      const w = parseInt(width.toString());
      if (w === 0) classes.push('w-0');
      else if (width === '100%') classes.push('w-full');
      else if (width === 'auto') classes.push('w-auto');
      else classes.push(`w-[${width}]`);
    }
    
    if (height) {
      const h = parseInt(height.toString());
      if (h === 0) classes.push('h-0');
      else if (height === '100%') classes.push('h-full');
      else if (height === 'auto') classes.push('h-auto');
      else classes.push(`h-[${height}]`);
    }
    
    if (position === 'relative') classes.push('relative');
    if (position === 'absolute') classes.push('absolute');
    if (position === 'fixed') classes.push('fixed');
    if (position === 'sticky') classes.push('sticky');
  }
  
  // Spacing
  if (styles.spacing) {
    const { padding, margin } = styles.spacing;
    
    if (padding) {
      if (typeof padding === 'string') {
        const p = parseInt(padding);
        if (p === 0) classes.push('p-0');
        else if (p === 4) classes.push('p-1');
        else if (p === 8) classes.push('p-2');
        else if (p === 12) classes.push('p-3');
        else if (p === 16) classes.push('p-4');
        else classes.push(`p-[${padding}]`);
      }
    }
    
    if (margin) {
      if (typeof margin === 'string') {
        const m = parseInt(margin);
        if (m === 0) classes.push('m-0');
        else if (m === 4) classes.push('m-1');
        else if (m === 8) classes.push('m-2');
        else if (m === 12) classes.push('m-3');
        else if (m === 16) classes.push('m-4');
        else classes.push(`m-[${margin}]`);
      }
    }
  }
  
  // Typography
  if (styles.typography) {
    const { fontSize, fontWeight, textAlign, color } = styles.typography;
    
    if (fontSize) {
      const size = parseInt(fontSize.toString());
      if (size === 12) classes.push('text-xs');
      else if (size === 14) classes.push('text-sm');
      else if (size === 16) classes.push('text-base');
      else if (size === 18) classes.push('text-lg');
      else if (size === 20) classes.push('text-xl');
      else if (size === 24) classes.push('text-2xl');
      else classes.push(`text-[${fontSize}]`);
    }
    
    if (fontWeight === 'bold' || fontWeight === 700) classes.push('font-bold');
    if (fontWeight === 'normal' || fontWeight === 400) classes.push('font-normal');
    if (fontWeight === 300) classes.push('font-light');
    
    if (textAlign === 'center') classes.push('text-center');
    if (textAlign === 'left') classes.push('text-left');
    if (textAlign === 'right') classes.push('text-right');
    
    if (color && typeof color === 'string') {
      classes.push(`text-[${color}]`);
    }
  }
  
  // Border
  if (styles.border) {
    const border = styles.border as any;
    const { radius } = styles.border;
    
    if (radius) {
      const topLeft = parseInt(radius.topLeft.toString());
      if (topLeft === 0) classes.push('rounded-none');
      else if (topLeft === 4) classes.push('rounded');
      else if (topLeft === 8) classes.push('rounded-lg');
      else if (topLeft === 16) classes.push('rounded-2xl');
      else classes.push(`rounded-[${radius.topLeft}]`);
    }
    
    if (border.width) {
      const width = parseInt(border.width.toString());
      if (width === 0) classes.push('border-0');
      else if (width === 1) classes.push('border');
      else if (width === 2) classes.push('border-2');
      else classes.push(`border-[${border.width}]`);
    }
    
    if (border.color) {
      classes.push(`border-[${border.color}]`);
    }
  }
  
  // Background
  if (styles.background?.color) {
    classes.push(`bg-[${styles.background.color}]`);
  }
  
  // Effects
  if (styles.effects) {
    const { opacity, boxShadow } = styles.effects;
    
    if (opacity !== undefined) {
      if (opacity === 0) classes.push('opacity-0');
      else if (opacity === 0.5) classes.push('opacity-50');
      else if (opacity === 1) classes.push('opacity-100');
      else classes.push(`opacity-[${opacity}]`);
    }
    
    if (boxShadow && boxShadow.length > 0) {
      const shadow = boxShadow[0];
      if (shadow && shadow.blur !== undefined) {
        if (shadow.blur < 5) classes.push('shadow-sm');
        else if (shadow.blur < 15) classes.push('shadow-md');
        else classes.push('shadow-lg');
      }
    }
  }
  
  return classes.join(' ');
}

/**
 * Convert styles to inline style object
 */
export function stylesToInline(element: AnyElement): Record<string, string | number> {
  const style: Record<string, string | number> = {};
  const styles = element.styles;
  
  // Layout
  if (styles.layout) {
    if (styles.layout.width) style.width = styles.layout.width;
    if (styles.layout.height) style.height = styles.layout.height;
    if (styles.layout.position) style.position = styles.layout.position;
  }
  
  // Spacing
  if (styles.spacing) {
    if (styles.spacing.padding) {
      const p = styles.spacing.padding;
      style.padding = `${p.top} ${p.right} ${p.bottom} ${p.left}`;
    }
    if (styles.spacing.margin) {
      const m = styles.spacing.margin;
      style.margin = `${m.top} ${m.right} ${m.bottom} ${m.left}`;
    }
  }
  
  // Typography
  if (styles.typography) {
    if (styles.typography.fontSize) style.fontSize = styles.typography.fontSize;
    if (styles.typography.fontWeight) style.fontWeight = styles.typography.fontWeight;
    if (styles.typography.textAlign) style.textAlign = styles.typography.textAlign;
    if (styles.typography.color) style.color = styles.typography.color;
  }
  
  // Border
  if (styles.border) {
    const { radius, width, color } = styles.border;
    if (radius) {
      style.borderRadius = `${radius.topLeft} ${radius.topRight} ${radius.bottomRight} ${radius.bottomLeft}`;
    }
    if (width) style.borderWidth = width;
    if (color) style.borderColor = color;
  }
  
  // Background
  if (styles.background?.color) {
    style.backgroundColor = styles.background.color;
  }
  
  // Effects
  if (styles.effects) {
    if (styles.effects.opacity !== undefined) style.opacity = styles.effects.opacity;
    if (styles.effects.boxShadow && styles.effects.boxShadow.length > 0) {
      const shadows = styles.effects.boxShadow.map(s => 
        `${s.inset ? 'inset ' : ''}${s.offsetX}px ${s.offsetY}px ${s.blur}px ${s.spread}px ${s.color}`
      ).join(', ');
      style.boxShadow = shadows;
    }
  }
  
  // Transform
  if (element.transform.rotation !== 0) {
    style.transform = `rotate(${element.transform.rotation}deg)`;
  }
  
  return style;
}

/**
 * Convert styles to CSS variables
 */
export function stylesToCSSVariables(element: AnyElement, prefix: string = '--'): {
  variables: Record<string, string>;
  className: string;
} {
  const variables: Record<string, string> = {};
  const elementId = element.id.replace(/[^a-zA-Z0-9]/g, '-');
  
  // Layout
  if (element.styles.layout?.width) {
    variables[`${prefix}${elementId}-width`] = element.styles.layout.width.toString();
  }
  if (element.styles.layout?.height) {
    variables[`${prefix}${elementId}-height`] = element.styles.layout.height.toString();
  }
  
  // Colors
  if (element.styles.background?.color) {
    variables[`${prefix}${elementId}-bg`] = element.styles.background.color;
  }
  if (element.styles.typography?.color) {
    variables[`${prefix}${elementId}-color`] = element.styles.typography.color.toString();
  }
  
  // Spacing
  if (element.styles.spacing?.padding) {
    variables[`${prefix}${elementId}-padding`] = element.styles.spacing.padding.toString();
  }
  if (element.styles.spacing?.margin) {
    variables[`${prefix}${elementId}-margin`] = element.styles.spacing.margin.toString();
  }
  
  return {
    variables,
    className: `element-${elementId}`,
  };
}

/**
 * Generate CSS module styles
 */
export function generateCSSModule(element: AnyElement): string {
  const className = `.element-${element.id.replace(/[^a-zA-Z0-9]/g, '-')}`;
  const styles: string[] = [];
  
  styles.push(`${className} {`);
  
  const inlineStyles = stylesToInline(element);
  for (const [key, value] of Object.entries(inlineStyles)) {
    const cssKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
    styles.push(`  ${cssKey}: ${value};`);
  }
  
  styles.push('}');
  
  return styles.join('\n');
}
