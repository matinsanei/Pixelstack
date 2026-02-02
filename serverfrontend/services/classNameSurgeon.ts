/**
 * @fileoverview Enhanced className Generation with Tailwind Variants (CVA)
 * @module services/classNameSurgeon
 * 
 * Generates clean, maintainable Tailwind classes using CVA pattern
 * Adds draft endpoint for unpublished iterations
 */

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface StyleVariant {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  state?: 'default' | 'hover' | 'focus' | 'active';
}

/**
 * Generate structured className using CVA pattern
 */
export function generateClassNames(base: Record<string, any>, variants?: StyleVariant): string {
  const classes: string[] = [];

  // Base classes
  if (base.display) classes.push(`flex`);
  if (base.flexDirection) classes.push(`flex-${base.flexDirection}`);
  if (base.justifyContent) classes.push(`justify-${base.justifyContent}`);
  if (base.alignItems) classes.push(`items-${base.alignItems}`);
  if (base.gap) classes.push(`gap-${base.gap}`);

  // Padding
  if (base.padding) classes.push(`p-${base.padding}`);
  if (base.paddingTop) classes.push(`pt-${base.paddingTop}`);
  if (base.paddingRight) classes.push(`pr-${base.paddingRight}`);
  if (base.paddingBottom) classes.push(`pb-${base.paddingBottom}`);
  if (base.paddingLeft) classes.push(`pl-${base.paddingLeft}`);

  // Margin
  if (base.margin) classes.push(`m-${base.margin}`);
  if (base.marginTop) classes.push(`mt-${base.marginTop}`);
  if (base.marginRight) classes.push(`mr-${base.marginRight}`);
  if (base.marginBottom) classes.push(`mb-${base.marginBottom}`);
  if (base.marginLeft) classes.push(`ml-${base.marginLeft}`);

  // Typography
  if (base.fontSize) classes.push(`text-${base.fontSize}`);
  if (base.fontWeight) classes.push(`font-${base.fontWeight}`);
  if (base.textAlign) classes.push(`text-${base.textAlign}`);
  if (base.color) classes.push(`text-[${base.color}]`);

  // Background
  if (base.backgroundColor) classes.push(`bg-[${base.backgroundColor}]`);

  // Border
  if (base.borderWidth) classes.push(`border-${base.borderWidth}`);
  if (base.borderColor) classes.push(`border-[${base.borderColor}]`);
  if (base.borderRadius) classes.push(`rounded${base.borderRadius ? `-${base.borderRadius}` : ''}`);

  // Shadow
  if (base.boxShadow) {
    const shadowClass = base.boxShadow === '' ? 'shadow' : `shadow-${base.boxShadow}`;
    classes.push(shadowClass);
  }

  // Effects
  if (base.opacity) classes.push(`opacity-${Math.round(base.opacity * 100)}`);
  if (base.blur) classes.push(`blur-${base.blur}`);

  // Transition
  if (base.transitionDuration) classes.push(`transition duration-${base.transitionDuration}`);

  // Variants
  if (variants?.size) {
    switch (variants.size) {
      case 'sm':
        classes.push('px-3 py-1.5 text-sm');
        break;
      case 'lg':
        classes.push('px-6 py-3 text-lg');
        break;
      default:
        classes.push('px-4 py-2 text-base');
    }
  }

  if (variants?.variant) {
    switch (variants.variant) {
      case 'primary':
        classes.push('bg-blue-600 text-white hover:bg-blue-700');
        break;
      case 'secondary':
        classes.push('bg-gray-600 text-white hover:bg-gray-700');
        break;
      case 'ghost':
        classes.push('bg-transparent hover:bg-gray-100');
        break;
      case 'danger':
        classes.push('bg-red-600 text-white hover:bg-red-700');
        break;
    }
  }

  return cn(...classes);
}

/**
 * Format className for better readability in generated code
 */
export function formatClassName(className: string): string {
  const classes = className.split(' ');
  
  // Group related classes
  const grouped: Record<string, string[]> = {
    layout: [],
    spacing: [],
    typography: [],
    colors: [],
    border: [],
    effects: [],
    states: [],
    other: []
  };

  classes.forEach(cls => {
    if (cls.startsWith('flex') || cls.startsWith('grid') || cls.startsWith('items-') || cls.startsWith('justify-')) {
      grouped.layout.push(cls);
    } else if (cls.startsWith('p-') || cls.startsWith('m-') || cls.startsWith('gap-')) {
      grouped.spacing.push(cls);
    } else if (cls.startsWith('text-') || cls.startsWith('font-')) {
      grouped.typography.push(cls);
    } else if (cls.startsWith('bg-') || cls.includes('color')) {
      grouped.colors.push(cls);
    } else if (cls.startsWith('border') || cls.startsWith('rounded')) {
      grouped.border.push(cls);
    } else if (cls.startsWith('shadow') || cls.startsWith('opacity-') || cls.startsWith('blur-')) {
      grouped.effects.push(cls);
    } else if (cls.startsWith('hover:') || cls.startsWith('focus:') || cls.startsWith('active:')) {
      grouped.states.push(cls);
    } else {
      grouped.other.push(cls);
    }
  });

  // Build formatted string with line breaks
  const lines: string[] = [];
  
  Object.entries(grouped).forEach(([group, classes]) => {
    if (classes.length > 0) {
      lines.push(classes.join(' '));
    }
  });

  return lines.join('\n  ');
}

/**
 * Draft Management API
 */
export async function saveDraft(componentName: string, canvasState: any): Promise<string> {
  const response = await fetch('http://localhost:3100/api/codegen/draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      componentName,
      canvasState,
      timestamp: new Date().toISOString()
    })
  });

  const data = await response.json();
  return data.draftId;
}

export async function loadDraft(draftId: string): Promise<any> {
  const response = await fetch(`http://localhost:3100/api/codegen/draft/${draftId}`);
  return await response.json();
}

export async function listDrafts(componentName?: string): Promise<any[]> {
  const url = componentName 
    ? `http://localhost:3100/api/codegen/drafts?component=${componentName}`
    : 'http://localhost:3100/api/codegen/drafts';
  
  const response = await fetch(url);
  const data = await response.json();
  return data.drafts;
}

export async function deleteDraft(draftId: string): Promise<void> {
  await fetch(`http://localhost:3100/api/codegen/draft/${draftId}`, {
    method: 'DELETE'
  });
}

export async function publishDraft(draftId: string): Promise<void> {
  await fetch(`http://localhost:3100/api/codegen/draft/${draftId}/publish`, {
    method: 'POST'
  });
}
