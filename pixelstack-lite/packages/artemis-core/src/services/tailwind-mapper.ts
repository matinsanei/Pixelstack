/**
 * @file tailwind-mapper.ts
 * @description Tailwind Variable Mapping Service
 * Maps UI control values (sliders, toggles) to Tailwind CSS classes
 * Part of Parametric UI Orchestrator system
 */

import type { TailwindVariableMap } from '../types';

/**
 * Comprehensive Tailwind class mapping tables
 */
export const TAILWIND_MAPS: TailwindVariableMap = {
  spacing: {
    0: '0',
    1: '1',
    2: '2',
    3: '3',
    4: '4',
    5: '5',
    6: '6',
    7: '7',
    8: '8',
    9: '9',
    10: '10',
    11: '11',
    12: '12',
    14: '14',
    16: '16',
    20: '20',
    24: '24',
    28: '28',
    32: '32',
    36: '36',
    40: '40',
    44: '44',
    48: '48',
    52: '52',
    56: '56',
    60: '60',
    64: '64',
    72: '72',
    80: '80',
    96: '96',
  },
  
  rounding: {
    0: 'none',
    1: 'sm',
    2: 'md',
    3: 'lg',
    4: 'xl',
    5: 'full',
  },
  
  opacity: {
    0: '0',
    5: '5',
    10: '10',
    20: '20',
    25: '25',
    30: '30',
    40: '40',
    50: '50',
    60: '60',
    70: '70',
    75: '75',
    80: '80',
    90: '90',
    95: '95',
    100: '100',
  },
  
  shadow: {
    0: 'none',
    1: 'sm',
    2: '',
    3: 'md',
    4: 'lg',
    5: 'xl',
    6: '2xl',
  },
  
  fontSize: {
    0: 'xs',
    1: 'sm',
    2: 'base',
    3: 'lg',
    4: 'xl',
    5: '2xl',
    6: '3xl',
    7: '4xl',
    8: '5xl',
    9: '6xl',
    10: '7xl',
    11: '8xl',
    12: '9xl',
  },
  
  fontWeight: {
    100: 'thin',
    200: 'extralight',
    300: 'light',
    400: 'normal',
    500: 'medium',
    600: 'semibold',
    700: 'bold',
    800: 'extrabold',
    900: 'black',
  },
};

/**
 * Tailwind Mapper Service
 */
export class TailwindMapper {
  /**
   * Map spacing value to Tailwind padding class
   * @param value Slider value (0-96)
   * @param side Optional: t, r, b, l, x, y
   * @returns Tailwind class like "p-4" or "px-8"
   */
  static toPadding(value: number, side?: 't' | 'r' | 'b' | 'l' | 'x' | 'y'): string {
    const spacing = TAILWIND_MAPS.spacing[value] || '0';
    const prefix = side ? `p${side}` : 'p';
    return `${prefix}-${spacing}`;
  }

  /**
   * Map spacing value to Tailwind margin class
   * @param value Slider value (0-96)
   * @param side Optional: t, r, b, l, x, y
   * @returns Tailwind class like "m-4" or "mx-8"
   */
  static toMargin(value: number, side?: 't' | 'r' | 'b' | 'l' | 'x' | 'y'): string {
    const spacing = TAILWIND_MAPS.spacing[value] || '0';
    const prefix = side ? `m${side}` : 'm';
    return `${prefix}-${spacing}`;
  }

  /**
   * Map spacing value to Tailwind gap class
   * @param value Slider value (0-96)
   * @returns Tailwind class like "gap-4"
   */
  static toGap(value: number): string {
    const spacing = TAILWIND_MAPS.spacing[value] || '0';
    return `gap-${spacing}`;
  }

  /**
   * Map rounding value to Tailwind border-radius class
   * @param value Slider value (0-5)
   * @returns Tailwind class like "rounded-md" or "rounded-full"
   */
  static toRounding(value: number): string {
    const rounding = TAILWIND_MAPS.rounding[value] || 'none';
    return rounding === 'none' ? 'rounded-none' : `rounded-${rounding}`;
  }

  /**
   * Map opacity value to Tailwind opacity class
   * @param value Slider value (0-100)
   * @returns Tailwind class like "opacity-50"
   */
  static toOpacity(value: number): string {
    const opacity = TAILWIND_MAPS.opacity[value] || '0';
    return `opacity-${opacity}`;
  }

  /**
   * Map shadow value to Tailwind shadow class
   * @param value Slider value (0-6)
   * @returns Tailwind class like "shadow-md"
   */
  static toShadow(value: number): string {
    const shadow = TAILWIND_MAPS.shadow[value];
    if (!shadow) return 'shadow-none';
    return shadow === '' ? 'shadow' : `shadow-${shadow}`;
  }

  /**
   * Map font size value to Tailwind text size class
   * @param value Slider value (0-12)
   * @returns Tailwind class like "text-lg"
   */
  static toFontSize(value: number): string {
    const size = TAILWIND_MAPS.fontSize[value] || 'base';
    return `text-${size}`;
  }

  /**
   * Map font weight value to Tailwind font weight class
   * @param value Font weight (100-900)
   * @returns Tailwind class like "font-bold"
   */
  static toFontWeight(value: number): string {
    const weight = TAILWIND_MAPS.fontWeight[value] || 'normal';
    return `font-${weight}`;
  }

  /**
   * Map width value to Tailwind width class
   * @param value Width in Tailwind scale (0-96) or percentage
   * @returns Tailwind class like "w-full", "w-1/2", or "w-64"
   */
  static toWidth(value: string | number): string {
    if (value === 'full') return 'w-full';
    if (value === 'auto') return 'w-auto';
    if (value === 'screen') return 'w-screen';
    if (typeof value === 'string' && value.includes('/')) return `w-${value}`;
    
    const spacing = TAILWIND_MAPS.spacing[value as number];
    return spacing ? `w-${spacing}` : 'w-auto';
  }

  /**
   * Map height value to Tailwind height class
   * @param value Height in Tailwind scale (0-96) or special value
   * @returns Tailwind class like "h-full", "h-screen", or "h-64"
   */
  static toHeight(value: string | number): string {
    if (value === 'full') return 'h-full';
    if (value === 'auto') return 'h-auto';
    if (value === 'screen') return 'h-screen';
    
    const spacing = TAILWIND_MAPS.spacing[value as number];
    return spacing ? `h-${spacing}` : 'h-auto';
  }

  /**
   * Convert color object to Tailwind color classes
   * @param colorValue Color in hex, rgb, or Tailwind color name
   * @param type 'bg', 'text', 'border'
   * @returns Tailwind class like "bg-blue-500"
   */
  static toColor(colorValue: string, type: 'bg' | 'text' | 'border' = 'bg'): string {
    // If it's already a Tailwind class, return as-is
    if (colorValue.match(/^(bg|text|border)-/)) {
      return colorValue;
    }
    
    // Parse Tailwind color format: "blue-500", "red-600", etc.
    if (colorValue.match(/^[a-z]+-\d{3}$/)) {
      return `${type}-${colorValue}`;
    }
    
    // For hex/rgb/etc, return as arbitrary value
    return `${type}-[${colorValue}]`;
  }

  /**
   * Batch convert prop values to Tailwind classes
   * @param props Component props object
   * @returns Array of Tailwind classes
   */
  static propsToClasses(props: Record<string, unknown>): string[] {
    const classes: string[] = [];

    // Handle common props
    if (typeof props.padding === 'number') {
      classes.push(this.toPadding(props.padding));
    }
    if (typeof props.margin === 'number') {
      classes.push(this.toMargin(props.margin));
    }
    if (typeof props.rounding === 'number') {
      classes.push(this.toRounding(props.rounding));
    }
    if (typeof props.shadow === 'number') {
      classes.push(this.toShadow(props.shadow));
    }
    if (typeof props.opacity === 'number') {
      classes.push(this.toOpacity(props.opacity));
    }
    if (typeof props.fontSize === 'number') {
      classes.push(this.toFontSize(props.fontSize));
    }
    if (typeof props.fontWeight === 'number') {
      classes.push(this.toFontWeight(props.fontWeight));
    }
    if (typeof props.bgColor === 'string') {
      classes.push(this.toColor(props.bgColor, 'bg'));
    }
    if (typeof props.textColor === 'string') {
      classes.push(this.toColor(props.textColor, 'text'));
    }
    if (typeof props.borderColor === 'string') {
      classes.push(this.toColor(props.borderColor, 'border'));
    }

    return classes.filter(Boolean);
  }

  /**
   * Combine classes with deduplication
   * @param classes Array of class strings
   * @returns Combined class string
   */
  static combineClasses(...classes: (string | undefined | null)[]): string {
    return classes
      .filter(Boolean)
      .join(' ')
      .split(' ')
      .filter((cls, idx, arr) => arr.indexOf(cls) === idx) // Deduplicate
      .join(' ');
  }
}

/**
 * Utility function for quick prop-to-class conversion
 */
export function mapPropsToTailwind(props: Record<string, unknown>): string {
  return TailwindMapper.combineClasses(...TailwindMapper.propsToClasses(props));
}
