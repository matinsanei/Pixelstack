/**
 * Component Style Generator
 * تبدیل بین فرمت‌های مختلف استایل (CSS, Tailwind, Styled-components, CSS Modules)
 * با پشتیبانی از responsive design و theming
 */

export type StyleFormat = 'css' | 'tailwind' | 'styled-components' | 'css-modules' | 'emotion' | 'sass';

export type ResponsiveBreakpoint = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface CSSProperties {
  [key: string]: string | number | CSSProperties;
}

export interface ResponsiveStyles {
  base?: CSSProperties;
  sm?: CSSProperties;
  md?: CSSProperties;
  lg?: CSSProperties;
  xl?: CSSProperties;
  '2xl'?: CSSProperties;
}

export interface ThemeVariables {
  colors?: Record<string, string>;
  spacing?: Record<string, string>;
  fontSize?: Record<string, string>;
  fontFamily?: Record<string, string>;
  borderRadius?: Record<string, string>;
  boxShadow?: Record<string, string>;
}

export interface GeneratedStyle {
  format: StyleFormat;
  code: string;
  imports?: string[];
  themeConfig?: string;
}

export class ComponentStyleGenerator {
  private theme: ThemeVariables;

  constructor(theme: ThemeVariables = {}) {
    this.theme = {
      colors: {
        primary: '#3B82F6',
        secondary: '#8B5CF6',
        success: '#10B981',
        danger: '#EF4444',
        warning: '#F59E0B',
        info: '#06B6D4',
        light: '#F3F4F6',
        dark: '#1F2937',
        ...theme.colors,
      },
      spacing: {
        xs: '0.25rem',
        sm: '0.5rem',
        md: '1rem',
        lg: '1.5rem',
        xl: '2rem',
        '2xl': '3rem',
        ...theme.spacing,
      },
      fontSize: {
        xs: '0.75rem',
        sm: '0.875rem',
        base: '1rem',
        lg: '1.125rem',
        xl: '1.25rem',
        '2xl': '1.5rem',
        '3xl': '1.875rem',
        '4xl': '2.25rem',
        ...theme.fontSize,
      },
      fontFamily: {
        sans: 'ui-sans-serif, system-ui, sans-serif',
        serif: 'ui-serif, Georgia, serif',
        mono: 'ui-monospace, monospace',
        ...theme.fontFamily,
      },
      borderRadius: {
        none: '0',
        sm: '0.125rem',
        base: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem',
        full: '9999px',
        ...theme.borderRadius,
      },
      boxShadow: {
        sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        base: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
        ...theme.boxShadow,
      },
    };
  }

  /**
   * تبدیل CSS به Tailwind classes
   */
  cssToTailwind(styles: CSSProperties): string {
    const classes: string[] = [];

    for (const [property, value] of Object.entries(styles)) {
      // Skip nested objects as they cannot be converted to simple Tailwind classes
      if (typeof value === 'object' && value !== null) {
        continue;
      }
      
      if (typeof value === 'object') continue; // Skip nested objects
      const tailwindClass = this.convertCSSPropertyToTailwind(property, value as string | number);
      if (tailwindClass) {
        classes.push(tailwindClass);
      }
    }

    return classes.join(' ');
  }

  /**
   * تبدیل یک property CSS به Tailwind class
   */
  private convertCSSPropertyToTailwind(property: string, value: string | number): string {
    const val = String(value);

    // Colors
    if (property === 'color') {
      return this.colorToTailwind('text', val);
    }
    if (property === 'backgroundColor' || property === 'background-color') {
      return this.colorToTailwind('bg', val);
    }
    if (property === 'borderColor' || property === 'border-color') {
      return this.colorToTailwind('border', val);
    }

    // Spacing
    if (property === 'padding') {
      return `p-${this.spacingToTailwind(val)}`;
    }
    if (property === 'paddingTop' || property === 'padding-top') {
      return `pt-${this.spacingToTailwind(val)}`;
    }
    if (property === 'paddingRight' || property === 'padding-right') {
      return `pr-${this.spacingToTailwind(val)}`;
    }
    if (property === 'paddingBottom' || property === 'padding-bottom') {
      return `pb-${this.spacingToTailwind(val)}`;
    }
    if (property === 'paddingLeft' || property === 'padding-left') {
      return `pl-${this.spacingToTailwind(val)}`;
    }
    if (property === 'margin') {
      return `m-${this.spacingToTailwind(val)}`;
    }
    if (property === 'marginTop' || property === 'margin-top') {
      return `mt-${this.spacingToTailwind(val)}`;
    }
    if (property === 'marginRight' || property === 'margin-right') {
      return `mr-${this.spacingToTailwind(val)}`;
    }
    if (property === 'marginBottom' || property === 'margin-bottom') {
      return `mb-${this.spacingToTailwind(val)}`;
    }
    if (property === 'marginLeft' || property === 'margin-left') {
      return `ml-${this.spacingToTailwind(val)}`;
    }

    // Typography
    if (property === 'fontSize' || property === 'font-size') {
      return `text-${this.fontSizeToTailwind(val)}`;
    }
    if (property === 'fontWeight' || property === 'font-weight') {
      return `font-${this.fontWeightToTailwind(val)}`;
    }
    if (property === 'textAlign' || property === 'text-align') {
      return `text-${val}`;
    }
    if (property === 'fontFamily' || property === 'font-family') {
      return `font-${this.fontFamilyToTailwind(val)}`;
    }

    // Display & Layout
    if (property === 'display') {
      return val === 'flex' ? 'flex' : val === 'grid' ? 'grid' : val === 'block' ? 'block' : `${val}`;
    }
    if (property === 'flexDirection' || property === 'flex-direction') {
      return val === 'row' ? 'flex-row' : val === 'column' ? 'flex-col' : `flex-${val}`;
    }
    if (property === 'justifyContent' || property === 'justify-content') {
      return `justify-${this.justifyContentToTailwind(val)}`;
    }
    if (property === 'alignItems' || property === 'align-items') {
      return `items-${this.alignItemsToTailwind(val)}`;
    }
    if (property === 'gap') {
      return `gap-${this.spacingToTailwind(val)}`;
    }

    // Border
    if (property === 'borderRadius' || property === 'border-radius') {
      return `rounded-${this.borderRadiusToTailwind(val)}`;
    }
    if (property === 'borderWidth' || property === 'border-width') {
      return val === '1px' ? 'border' : `border-${val.replace('px', '')}`;
    }

    // Effects
    if (property === 'boxShadow' || property === 'box-shadow') {
      return `shadow-${this.boxShadowToTailwind(val)}`;
    }
    if (property === 'opacity') {
      return `opacity-${Math.round(parseFloat(val) * 100)}`;
    }

    // Dimensions
    if (property === 'width') {
      return `w-${this.dimensionToTailwind(val)}`;
    }
    if (property === 'height') {
      return `h-${this.dimensionToTailwind(val)}`;
    }
    if (property === 'maxWidth' || property === 'max-width') {
      return `max-w-${this.dimensionToTailwind(val)}`;
    }
    if (property === 'minWidth' || property === 'min-width') {
      return `min-w-${this.dimensionToTailwind(val)}`;
    }

    // Position
    if (property === 'position') {
      return val;
    }

    return '';
  }

  /**
   * تبدیل رنگ به Tailwind class
   */
  private colorToTailwind(prefix: string, color: string): string {
    const colorMap: Record<string, string> = {
      '#3B82F6': 'blue-500',
      '#8B5CF6': 'purple-500',
      '#10B981': 'green-500',
      '#EF4444': 'red-500',
      '#F59E0B': 'amber-500',
      '#06B6D4': 'cyan-500',
      '#F3F4F6': 'gray-100',
      '#1F2937': 'gray-800',
      '#FFFFFF': 'white',
      '#000000': 'black',
      'transparent': 'transparent',
    };

    return `${prefix}-${colorMap[color] || color.replace('#', '')}`;
  }

  /**
   * تبدیل spacing به Tailwind value
   */
  private spacingToTailwind(value: string): string {
    const spacingMap: Record<string, string> = {
      '0': '0',
      '0.25rem': '1',
      '0.5rem': '2',
      '0.75rem': '3',
      '1rem': '4',
      '1.25rem': '5',
      '1.5rem': '6',
      '2rem': '8',
      '2.5rem': '10',
      '3rem': '12',
      '4rem': '16',
    };

    return spacingMap[value] || value.replace('rem', '').replace('px', '');
  }

  /**
   * تبدیل font size به Tailwind value
   */
  private fontSizeToTailwind(value: string): string {
    const fontSizeMap: Record<string, string> = {
      '0.75rem': 'xs',
      '0.875rem': 'sm',
      '1rem': 'base',
      '1.125rem': 'lg',
      '1.25rem': 'xl',
      '1.5rem': '2xl',
      '1.875rem': '3xl',
      '2.25rem': '4xl',
    };

    return fontSizeMap[value] || value;
  }

  /**
   * تبدیل font weight به Tailwind value
   */
  private fontWeightToTailwind(value: string): string {
    const weightMap: Record<string, string> = {
      '100': 'thin',
      '200': 'extralight',
      '300': 'light',
      '400': 'normal',
      '500': 'medium',
      '600': 'semibold',
      '700': 'bold',
      '800': 'extrabold',
      '900': 'black',
    };

    return weightMap[value] || value;
  }

  /**
   * تبدیل font family به Tailwind value
   */
  private fontFamilyToTailwind(value: string): string {
    if (value.includes('sans')) return 'sans';
    if (value.includes('serif')) return 'serif';
    if (value.includes('mono')) return 'mono';
    return 'sans';
  }

  /**
   * تبدیل justify-content به Tailwind value
   */
  private justifyContentToTailwind(value: string): string {
    const map: Record<string, string> = {
      'flex-start': 'start',
      'flex-end': 'end',
      'center': 'center',
      'space-between': 'between',
      'space-around': 'around',
      'space-evenly': 'evenly',
    };
    return map[value] || value;
  }

  /**
   * تبدیل align-items به Tailwind value
   */
  private alignItemsToTailwind(value: string): string {
    const map: Record<string, string> = {
      'flex-start': 'start',
      'flex-end': 'end',
      'center': 'center',
      'baseline': 'baseline',
      'stretch': 'stretch',
    };
    return map[value] || value;
  }

  /**
   * تبدیل border radius به Tailwind value
   */
  private borderRadiusToTailwind(value: string): string {
    const map: Record<string, string> = {
      '0': 'none',
      '0.125rem': 'sm',
      '0.25rem': '',
      '0.375rem': 'md',
      '0.5rem': 'lg',
      '0.75rem': 'xl',
      '1rem': '2xl',
      '9999px': 'full',
    };
    return map[value] || value;
  }

  /**
   * تبدیل box shadow به Tailwind value
   */
  private boxShadowToTailwind(value: string): string {
    if (value.includes('1px 2px')) return 'sm';
    if (value.includes('1px 3px')) return '';
    if (value.includes('4px 6px')) return 'md';
    if (value.includes('10px 15px')) return 'lg';
    if (value.includes('20px 25px')) return 'xl';
    return 'md';
  }

  /**
   * تبدیل dimension به Tailwind value
   */
  private dimensionToTailwind(value: string): string {
    if (value === '100%') return 'full';
    if (value === 'auto') return 'auto';
    if (value.endsWith('rem')) {
      const num = parseFloat(value);
      return String(num * 4);
    }
    if (value.endsWith('px')) {
      return value.replace('px', '');
    }
    return value;
  }

  /**
   * تبدیل Tailwind classes به CSS
   */
  tailwindToCSS(classes: string): CSSProperties {
    const classList = classes.split(' ').filter(Boolean);
    const styles: CSSProperties = {};

    for (const className of classList) {
      const cssProps = this.convertTailwindClassToCSS(className);
      Object.assign(styles, cssProps);
    }

    return styles;
  }

  /**
   * تبدیل یک Tailwind class به CSS properties
   */
  private convertTailwindClassToCSS(className: string): CSSProperties {
    // Colors
    if (className.startsWith('text-') && !['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', 'left', 'center', 'right', 'justify'].some(size => className.includes(size))) {
      return { color: this.tailwindColorToHex(className.replace('text-', '')) };
    }
    if (className.startsWith('bg-')) {
      return { backgroundColor: this.tailwindColorToHex(className.replace('bg-', '')) };
    }

    // Spacing
    if (className.startsWith('p-') && !className.startsWith('pt-') && !className.startsWith('pr-') && !className.startsWith('pb-') && !className.startsWith('pl-')) {
      return { padding: this.tailwindSpacingToRem(className.replace('p-', '')) };
    }
    if (className.startsWith('pt-')) {
      return { paddingTop: this.tailwindSpacingToRem(className.replace('pt-', '')) };
    }
    if (className.startsWith('pr-')) {
      return { paddingRight: this.tailwindSpacingToRem(className.replace('pr-', '')) };
    }
    if (className.startsWith('pb-')) {
      return { paddingBottom: this.tailwindSpacingToRem(className.replace('pb-', '')) };
    }
    if (className.startsWith('pl-')) {
      return { paddingLeft: this.tailwindSpacingToRem(className.replace('pl-', '')) };
    }
    if (className.startsWith('m-') && !className.startsWith('mt-') && !className.startsWith('mr-') && !className.startsWith('mb-') && !className.startsWith('ml-')) {
      return { margin: this.tailwindSpacingToRem(className.replace('m-', '')) };
    }

    // Typography
    if (className.startsWith('text-')) {
      const size = className.replace('text-', '');
      if (['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'].includes(size)) {
        return { fontSize: this.theme.fontSize![size] || size };
      }
      if (['left', 'center', 'right', 'justify'].includes(size)) {
        return { textAlign: size };
      }
    }
    if (className.startsWith('font-')) {
      const weight = className.replace('font-', '');
      if (['thin', 'light', 'normal', 'medium', 'semibold', 'bold'].includes(weight)) {
        const weightMap: Record<string, string> = {
          thin: '100',
          light: '300',
          normal: '400',
          medium: '500',
          semibold: '600',
          bold: '700',
        };
        const mappedWeight = weightMap[weight];
        if (mappedWeight) {
          return { fontWeight: mappedWeight };
        }
      }
    }

    // Display & Layout
    if (className === 'flex') return { display: 'flex' };
    if (className === 'grid') return { display: 'grid' };
    if (className === 'block') return { display: 'block' };
    if (className === 'flex-row') return { flexDirection: 'row' };
    if (className === 'flex-col') return { flexDirection: 'column' };
    if (className.startsWith('justify-')) {
      const value = className.replace('justify-', '');
      const map: Record<string, string> = {
        start: 'flex-start',
        end: 'flex-end',
        center: 'center',
        between: 'space-between',
        around: 'space-around',
      };
      return { justifyContent: map[value] || value };
    }
    if (className.startsWith('items-')) {
      const value = className.replace('items-', '');
      const map: Record<string, string> = {
        start: 'flex-start',
        end: 'flex-end',
        center: 'center',
        baseline: 'baseline',
        stretch: 'stretch',
      };
      return { alignItems: map[value] || value };
    }

    // Border
    if (className.startsWith('rounded')) {
      const size = className.replace('rounded-', '').replace('rounded', '');
      return { borderRadius: this.theme.borderRadius![size || 'base'] || '0.25rem' };
    }
    if (className === 'border') {
      return { borderWidth: '1px' };
    }

    // Effects
    if (className.startsWith('shadow-')) {
      const size = className.replace('shadow-', '');
      const shadowValue = this.theme.boxShadow?.[size] || this.theme.boxShadow?.base;
      if (shadowValue) {
        return { boxShadow: shadowValue };
      }
    }

    // Dimensions
    if (className.startsWith('w-')) {
      const width = className.replace('w-', '');
      return { width: width === 'full' ? '100%' : `${parseInt(width) / 4}rem` };
    }
    if (className.startsWith('h-')) {
      const height = className.replace('h-', '');
      return { height: height === 'full' ? '100%' : `${parseInt(height) / 4}rem` };
    }

    return {};
  }

  /**
   * تبدیل Tailwind color به hex
   */
  private tailwindColorToHex(color: string): string {
    const colorMap: Record<string, string> = {
      'blue-500': '#3B82F6',
      'purple-500': '#8B5CF6',
      'green-500': '#10B981',
      'red-500': '#EF4444',
      'amber-500': '#F59E0B',
      'cyan-500': '#06B6D4',
      'gray-100': '#F3F4F6',
      'gray-800': '#1F2937',
      'white': '#FFFFFF',
      'black': '#000000',
      'transparent': 'transparent',
    };

    return colorMap[color] || `#${color}`;
  }

  /**
   * تبدیل Tailwind spacing به rem
   */
  private tailwindSpacingToRem(value: string): string {
    const num = parseInt(value);
    if (isNaN(num)) return value;
    return `${num / 4}rem`;
  }

  /**
   * تبدیل CSS به Styled Components
   */
  cssToStyledComponents(styles: CSSProperties, componentName: string = 'StyledComponent'): GeneratedStyle {
    const cssString = this.cssPropertiesToString(styles, 2);
    
    const code = `import styled from 'styled-components';

export const ${componentName} = styled.div\`
${cssString}
\`;`;

    return {
      format: 'styled-components',
      code,
      imports: ['styled-components'],
    };
  }

  /**
   * تبدیل CSS properties به string
   */
  private cssPropertiesToString(styles: CSSProperties, indent: number = 0): string {
    const lines: string[] = [];
    const indentStr = ' '.repeat(indent);

    for (const [property, value] of Object.entries(styles)) {
      if (typeof value === 'object') {
        lines.push(`${indentStr}${property} {`);
        lines.push(this.cssPropertiesToString(value as CSSProperties, indent + 2));
        lines.push(`${indentStr}}`);
      } else {
        const cssProperty = this.camelToKebabCase(property);
        lines.push(`${indentStr}${cssProperty}: ${value};`);
      }
    }

    return lines.join('\n');
  }

  /**
   * تبدیل camelCase به kebab-case
   */
  private camelToKebabCase(str: string): string {
    return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  }

  /**
   * تبدیل CSS به CSS Modules
   */
  cssToCSSModules(styles: CSSProperties, className: string = 'component'): GeneratedStyle {
    const cssString = this.cssPropertiesToString(styles, 2);
    
    const code = `.${className} {
${cssString}
}`;

    return {
      format: 'css-modules',
      code,
    };
  }

  /**
   * تبدیل CSS به Emotion
   */
  cssToEmotion(styles: CSSProperties): GeneratedStyle {
    const jsObject = JSON.stringify(styles, null, 2);
    
    const code = `import { css } from '@emotion/react';

export const styles = css(${jsObject});`;

    return {
      format: 'emotion',
      code,
      imports: ['@emotion/react'],
    };
  }

  /**
   * تبدیل CSS به SASS
   */
  cssToSass(styles: CSSProperties, className: string = 'component'): GeneratedStyle {
    const sassString = this.cssPropertiesToSass(styles, 2);
    
    const code = `.${className} {
${sassString}
}`;

    return {
      format: 'sass',
      code,
    };
  }

  /**
   * تبدیل CSS properties به SASS string
   */
  private cssPropertiesToSass(styles: CSSProperties, indent: number = 0): string {
    const lines: string[] = [];
    const indentStr = ' '.repeat(indent);

    for (const [property, value] of Object.entries(styles)) {
      if (typeof value === 'object') {
        lines.push(`${indentStr}${property} {`);
        lines.push(this.cssPropertiesToSass(value as CSSProperties, indent + 2));
        lines.push(`${indentStr}}`);
      } else {
        const cssProperty = this.camelToKebabCase(property);
        lines.push(`${indentStr}${cssProperty}: ${value}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * ساخت responsive styles
   */
  generateResponsiveStyles(styles: ResponsiveStyles, format: StyleFormat): GeneratedStyle {
    if (format === 'tailwind') {
      return this.generateResponsiveTailwind(styles);
    } else if (format === 'styled-components') {
      return this.generateResponsiveStyledComponents(styles);
    } else if (format === 'css') {
      return this.generateResponsiveCSS(styles);
    }

    return { format, code: '' };
  }

  /**
   * ساخت responsive Tailwind classes
   */
  private generateResponsiveTailwind(styles: ResponsiveStyles): GeneratedStyle {
    const classes: string[] = [];

    if (styles.base) {
      classes.push(this.cssToTailwind(styles.base));
    }

    const breakpoints: ResponsiveBreakpoint[] = ['sm', 'md', 'lg', 'xl', '2xl'];
    for (const bp of breakpoints) {
      if (styles[bp]) {
        const bpClasses = this.cssToTailwind(styles[bp]!)
          .split(' ')
          .map(cls => `${bp}:${cls}`)
          .join(' ');
        classes.push(bpClasses);
      }
    }

    return {
      format: 'tailwind',
      code: classes.join(' '),
    };
  }

  /**
   * ساخت responsive Styled Components
   */
  private generateResponsiveStyledComponents(styles: ResponsiveStyles): GeneratedStyle {
    const breakpoints = {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    };

    let cssString = '';

    if (styles.base) {
      cssString += this.cssPropertiesToString(styles.base, 2) + '\n\n';
    }

    const bps: ResponsiveBreakpoint[] = ['sm', 'md', 'lg', 'xl', '2xl'];
    for (const bp of bps) {
      if (styles[bp]) {
        cssString += `  @media (min-width: ${breakpoints[bp]}) {\n`;
        cssString += this.cssPropertiesToString(styles[bp]!, 4) + '\n';
        cssString += '  }\n\n';
      }
    }

    const code = `import styled from 'styled-components';

export const ResponsiveComponent = styled.div\`
${cssString}
\`;`;

    return {
      format: 'styled-components',
      code,
      imports: ['styled-components'],
    };
  }

  /**
   * ساخت responsive CSS
   */
  private generateResponsiveCSS(styles: ResponsiveStyles): GeneratedStyle {
    const breakpoints = {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    };

    let cssString = '.component {\n';

    if (styles.base) {
      cssString += this.cssPropertiesToString(styles.base, 2) + '\n';
    }

    cssString += '}\n\n';

    const bps: ResponsiveBreakpoint[] = ['sm', 'md', 'lg', 'xl', '2xl'];
    for (const bp of bps) {
      if (styles[bp]) {
        cssString += `@media (min-width: ${breakpoints[bp]}) {\n`;
        cssString += '  .component {\n';
        cssString += this.cssPropertiesToString(styles[bp]!, 4) + '\n';
        cssString += '  }\n';
        cssString += '}\n\n';
      }
    }

    return {
      format: 'css',
      code: cssString,
    };
  }

  /**
   * دریافت theme configuration
   */
  getTheme(): ThemeVariables {
    return this.theme;
  }

  /**
   * تنظیم theme جدید
   */
  setTheme(theme: ThemeVariables): void {
    // Deep merge colors
    if (theme.colors) {
      this.theme.colors = { ...this.theme.colors, ...theme.colors };
    }
    // Deep merge spacing
    if (theme.spacing) {
      this.theme.spacing = { ...this.theme.spacing, ...theme.spacing };
    }
    // Deep merge fontSize
    if (theme.fontSize) {
      this.theme.fontSize = { ...this.theme.fontSize, ...theme.fontSize };
    }
    // Deep merge fontFamily
    if (theme.fontFamily) {
      this.theme.fontFamily = { ...this.theme.fontFamily, ...theme.fontFamily };
    }
    // Deep merge borderRadius
    if (theme.borderRadius) {
      this.theme.borderRadius = { ...this.theme.borderRadius, ...theme.borderRadius };
    }
    // Deep merge boxShadow
    if (theme.boxShadow) {
      this.theme.boxShadow = { ...this.theme.boxShadow, ...theme.boxShadow };
    }
  }
}
