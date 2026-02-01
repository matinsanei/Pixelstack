/**
 * تست‌های Component Style Generator
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ComponentStyleGenerator,
  type CSSProperties,
  type ResponsiveStyles,
  type ThemeVariables,
} from './ComponentStyleGenerator';

describe('ComponentStyleGenerator', () => {
  let generator: ComponentStyleGenerator;

  beforeEach(() => {
    generator = new ComponentStyleGenerator();
  });

  describe('مقداردهی اولیه', () => {
    it('باید با theme پیش‌فرض راه‌اندازی شود', () => {
      const theme = generator.getTheme();
      
      expect(theme.colors).toBeDefined();
      expect(theme.spacing).toBeDefined();
      expect(theme.fontSize).toBeDefined();
      expect(theme.colors!.primary).toBe('#3B82F6');
    });

    it('باید theme سفارشی را بپذیرد', () => {
      const customTheme: ThemeVariables = {
        colors: {
          primary: '#FF0000',
          secondary: '#00FF00',
        },
      };

      const customGenerator = new ComponentStyleGenerator(customTheme);
      const theme = customGenerator.getTheme();

      expect(theme.colors!.primary).toBe('#FF0000');
      expect(theme.colors!.secondary).toBe('#00FF00');
    });

    it('باید theme سفارشی را با theme پیش‌فرض ادغام کند', () => {
      const customTheme: ThemeVariables = {
        colors: {
          primary: '#FF0000',
        },
      };

      const customGenerator = new ComponentStyleGenerator(customTheme);
      const theme = customGenerator.getTheme();

      expect(theme.colors!.primary).toBe('#FF0000');
      expect(theme.colors!.success).toBe('#10B981'); // از theme پیش‌فرض
    });
  });

  describe('تبدیل CSS به Tailwind', () => {
    it('باید رنگ‌ها را تبدیل کند', () => {
      const styles: CSSProperties = {
        color: '#3B82F6',
        backgroundColor: '#10B981',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toContain('text-blue-500');
      expect(result).toContain('bg-green-500');
    });

    it('باید spacing را تبدیل کند', () => {
      const styles: CSSProperties = {
        padding: '1rem',
        margin: '2rem',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toContain('p-4');
      expect(result).toContain('m-8');
    });

    it('باید padding های جداگانه را تبدیل کند', () => {
      const styles: CSSProperties = {
        paddingTop: '0.5rem',
        paddingRight: '1rem',
        paddingBottom: '1.5rem',
        paddingLeft: '2rem',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toContain('pt-2');
      expect(result).toContain('pr-4');
      expect(result).toContain('pb-6');
      expect(result).toContain('pl-8');
    });

    it('باید margin های جداگانه را تبدیل کند', () => {
      const styles: CSSProperties = {
        marginTop: '1rem',
        marginBottom: '2rem',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toContain('mt-4');
      expect(result).toContain('mb-8');
    });

    it('باید typography را تبدیل کند', () => {
      const styles: CSSProperties = {
        fontSize: '1.25rem',
        fontWeight: '700',
        textAlign: 'center',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toContain('text-xl');
      expect(result).toContain('font-bold');
      expect(result).toContain('text-center');
    });

    it('باید display و layout را تبدیل کند', () => {
      const styles: CSSProperties = {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '1rem',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toContain('flex');
      expect(result).toContain('flex-col');
      expect(result).toContain('justify-center');
      expect(result).toContain('items-center');
      expect(result).toContain('gap-4');
    });

    it('باید border را تبدیل کند', () => {
      const styles: CSSProperties = {
        borderRadius: '0.5rem',
        borderWidth: '1px',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toContain('rounded-lg');
      expect(result).toContain('border');
    });

    it('باید dimensions را تبدیل کند', () => {
      const styles: CSSProperties = {
        width: '100%',
        height: '4rem',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toContain('w-full');
      expect(result).toContain('h-16');
    });

    it('باید justify-content variants را تبدیل کند', () => {
      expect(generator.cssToTailwind({ justifyContent: 'flex-start' })).toContain('justify-start');
      expect(generator.cssToTailwind({ justifyContent: 'flex-end' })).toContain('justify-end');
      expect(generator.cssToTailwind({ justifyContent: 'space-between' })).toContain('justify-between');
    });

    it('باید align-items variants را تبدیل کند', () => {
      expect(generator.cssToTailwind({ alignItems: 'flex-start' })).toContain('items-start');
      expect(generator.cssToTailwind({ alignItems: 'flex-end' })).toContain('items-end');
      expect(generator.cssToTailwind({ alignItems: 'stretch' })).toContain('items-stretch');
    });
  });

  describe('تبدیل Tailwind به CSS', () => {
    it('باید رنگ‌ها را تبدیل کند', () => {
      const result = generator.tailwindToCSS('text-blue-500 bg-green-500');
      
      expect(result.color).toBe('#3B82F6');
      expect(result.backgroundColor).toBe('#10B981');
    });

    it('باید spacing را تبدیل کند', () => {
      const result = generator.tailwindToCSS('p-4 m-8');
      
      expect(result.padding).toBe('1rem');
      expect(result.margin).toBe('2rem');
    });

    it('باید padding های جداگانه را تبدیل کند', () => {
      const result = generator.tailwindToCSS('pt-2 pr-4 pb-6 pl-8');
      
      expect(result.paddingTop).toBe('0.5rem');
      expect(result.paddingRight).toBe('1rem');
      expect(result.paddingBottom).toBe('1.5rem');
      expect(result.paddingLeft).toBe('2rem');
    });

    it('باید typography را تبدیل کند', () => {
      const result = generator.tailwindToCSS('text-xl font-bold text-center');
      
      expect(result.fontSize).toBe('1.25rem');
      expect(result.fontWeight).toBe('700');
      expect(result.textAlign).toBe('center');
    });

    it('باید display و layout را تبدیل کند', () => {
      const result = generator.tailwindToCSS('flex flex-col justify-center items-center');
      
      expect(result.display).toBe('flex');
      expect(result.flexDirection).toBe('column');
      expect(result.justifyContent).toBe('center');
      expect(result.alignItems).toBe('center');
    });

    it('باید border را تبدیل کند', () => {
      const result = generator.tailwindToCSS('rounded-lg border');
      
      expect(result.borderRadius).toBe('0.5rem');
      expect(result.borderWidth).toBe('1px');
    });

    it('باید dimensions را تبدیل کند', () => {
      const result = generator.tailwindToCSS('w-full h-16');
      
      expect(result.width).toBe('100%');
      expect(result.height).toBe('4rem');
    });

    it('باید font sizes مختلف را تبدیل کند', () => {
      expect(generator.tailwindToCSS('text-xs').fontSize).toBe('0.75rem');
      expect(generator.tailwindToCSS('text-sm').fontSize).toBe('0.875rem');
      expect(generator.tailwindToCSS('text-base').fontSize).toBe('1rem');
      expect(generator.tailwindToCSS('text-lg').fontSize).toBe('1.125rem');
      expect(generator.tailwindToCSS('text-2xl').fontSize).toBe('1.5rem');
    });
  });

  describe('تبدیل CSS به Styled Components', () => {
    it('باید کد Styled Components تولید کند', () => {
      const styles: CSSProperties = {
        color: '#3B82F6',
        padding: '1rem',
        borderRadius: '0.5rem',
      };

      const result = generator.cssToStyledComponents(styles);
      
      expect(result.format).toBe('styled-components');
      expect(result.code).toContain('import styled from');
      expect(result.code).toContain('color: #3B82F6');
      expect(result.code).toContain('padding: 1rem');
      expect(result.code).toContain('border-radius: 0.5rem');
      expect(result.imports).toContain('styled-components');
    });

    it('باید نام component سفارشی را بپذیرد', () => {
      const styles: CSSProperties = { color: 'red' };
      const result = generator.cssToStyledComponents(styles, 'MyButton');
      
      expect(result.code).toContain('export const MyButton');
    });

    it('باید camelCase را به kebab-case تبدیل کند', () => {
      const styles: CSSProperties = {
        backgroundColor: '#000',
        fontSize: '1rem',
        paddingTop: '2rem',
      };

      const result = generator.cssToStyledComponents(styles);
      
      expect(result.code).toContain('background-color');
      expect(result.code).toContain('font-size');
      expect(result.code).toContain('padding-top');
    });
  });

  describe('تبدیل CSS به CSS Modules', () => {
    it('باید کد CSS Modules تولید کند', () => {
      const styles: CSSProperties = {
        color: '#3B82F6',
        padding: '1rem',
      };

      const result = generator.cssToCSSModules(styles);
      
      expect(result.format).toBe('css-modules');
      expect(result.code).toContain('.component {');
      expect(result.code).toContain('color: #3B82F6');
      expect(result.code).toContain('padding: 1rem');
    });

    it('باید نام class سفارشی را بپذیرد', () => {
      const styles: CSSProperties = { color: 'red' };
      const result = generator.cssToCSSModules(styles, 'myButton');
      
      expect(result.code).toContain('.myButton {');
    });
  });

  describe('تبدیل CSS به Emotion', () => {
    it('باید کد Emotion تولید کند', () => {
      const styles: CSSProperties = {
        color: '#3B82F6',
        padding: '1rem',
      };

      const result = generator.cssToEmotion(styles);
      
      expect(result.format).toBe('emotion');
      expect(result.code).toContain('import { css } from');
      expect(result.code).toContain('"color"');
      expect(result.code).toContain('"padding"');
      expect(result.imports).toContain('@emotion/react');
    });
  });

  describe('تبدیل CSS به SASS', () => {
    it('باید کد SASS تولید کند', () => {
      const styles: CSSProperties = {
        color: '#3B82F6',
        padding: '1rem',
      };

      const result = generator.cssToSass(styles);
      
      expect(result.format).toBe('sass');
      expect(result.code).toContain('.component {');
      expect(result.code).toContain('color: #3B82F6');
      expect(result.code).toContain('padding: 1rem');
    });

    it('باید نام class سفارشی را بپذیرد', () => {
      const styles: CSSProperties = { color: 'red' };
      const result = generator.cssToSass(styles, 'myButton');
      
      expect(result.code).toContain('.myButton {');
    });
  });

  describe('Responsive Styles', () => {
    it('باید responsive Tailwind classes تولید کند', () => {
      const styles: ResponsiveStyles = {
        base: { padding: '1rem' },
        md: { padding: '2rem' },
        lg: { padding: '3rem' },
      };

      const result = generator.generateResponsiveStyles(styles, 'tailwind');
      
      expect(result.code).toContain('p-4');
      expect(result.code).toContain('md:p-8');
      expect(result.code).toContain('lg:p-12');
    });

    it('باید responsive Styled Components تولید کند', () => {
      const styles: ResponsiveStyles = {
        base: { padding: '1rem' },
        md: { padding: '2rem' },
      };

      const result = generator.generateResponsiveStyles(styles, 'styled-components');
      
      expect(result.code).toContain('padding: 1rem');
      expect(result.code).toContain('@media (min-width: 768px)');
      expect(result.code).toContain('padding: 2rem');
    });

    it('باید responsive CSS تولید کند', () => {
      const styles: ResponsiveStyles = {
        base: { padding: '1rem' },
        lg: { padding: '3rem' },
      };

      const result = generator.generateResponsiveStyles(styles, 'css');
      
      expect(result.code).toContain('padding: 1rem');
      expect(result.code).toContain('@media (min-width: 1024px)');
      expect(result.code).toContain('padding: 3rem');
    });

    it('باید همه breakpoints را پشتیبانی کند', () => {
      const styles: ResponsiveStyles = {
        base: { padding: '1rem' },
        sm: { padding: '1.5rem' },
        md: { padding: '2rem' },
        lg: { padding: '2.5rem' },
        xl: { padding: '3rem' },
        '2xl': { padding: '4rem' },
      };

      const result = generator.generateResponsiveStyles(styles, 'tailwind');
      
      expect(result.code).toContain('p-4');
      expect(result.code).toContain('sm:p-6');
      expect(result.code).toContain('md:p-8');
      expect(result.code).toContain('lg:p-10');
      expect(result.code).toContain('xl:p-12');
      expect(result.code).toContain('2xl:p-16');
    });
  });

  describe('Theme Management', () => {
    it('باید theme فعلی را برگرداند', () => {
      const theme = generator.getTheme();
      
      expect(theme).toBeDefined();
      expect(theme.colors).toBeDefined();
      expect(theme.spacing).toBeDefined();
    });

    it('باید theme جدید را تنظیم کند', () => {
      const newTheme: ThemeVariables = {
        colors: {
          primary: '#FF0000',
        },
      };

      generator.setTheme(newTheme);
      const theme = generator.getTheme();

      expect(theme.colors!.primary).toBe('#FF0000');
    });

    it('باید theme جدید را با theme موجود ادغام کند', () => {
      const newTheme: ThemeVariables = {
        colors: {
          custom: '#123456',
        },
      };

      generator.setTheme(newTheme);
      const theme = generator.getTheme();

      expect(theme.colors!.custom).toBe('#123456');
      expect(theme.colors!.primary).toBe('#3B82F6'); // باید همچنان موجود باشد
    });
  });

  describe('Complex Conversions', () => {
    it('باید استایل‌های پیچیده را به Tailwind تبدیل کند', () => {
      const styles: CSSProperties = {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '2rem',
        backgroundColor: '#3B82F6',
        borderRadius: '0.5rem',
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
      };

      const result = generator.cssToTailwind(styles);
      
      expect(result).toContain('flex');
      expect(result).toContain('flex-col');
      expect(result).toContain('justify-between');
      expect(result).toContain('items-center');
      expect(result).toContain('p-8');
      expect(result).toContain('bg-blue-500');
      expect(result).toContain('rounded-lg');
      expect(result).toContain('shadow-md');
    });

    it('باید استایل‌های پیچیده را به Styled Components تبدیل کند', () => {
      const styles: CSSProperties = {
        display: 'flex',
        flexDirection: 'row',
        gap: '1rem',
        padding: '1.5rem',
        backgroundColor: '#FFFFFF',
        borderRadius: '0.75rem',
        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
      };

      const result = generator.cssToStyledComponents(styles, 'Card');
      
      expect(result.code).toContain('export const Card');
      expect(result.code).toContain('display: flex');
      expect(result.code).toContain('flex-direction: row');
      expect(result.code).toContain('gap: 1rem');
      expect(result.code).toContain('padding: 1.5rem');
      expect(result.code).toContain('background-color: #FFFFFF');
      expect(result.code).toContain('border-radius: 0.75rem');
    });
  });

  describe('Edge Cases', () => {
    it('باید استایل‌های خالی را handle کند', () => {
      const result = generator.cssToTailwind({});
      expect(result).toBe('');
    });

    it('باید مقادیر نامعتبر را نادیده بگیرد', () => {
      const styles: CSSProperties = {
        unknownProperty: 'value',
      };

      const result = generator.cssToTailwind(styles);
      expect(result).toBe('');
    });

    it('باید Tailwind classes خالی را handle کند', () => {
      const result = generator.tailwindToCSS('');
      expect(result).toEqual({});
    });

    it('باید Tailwind classes نامعتبر را نادیده بگیرد', () => {
      const result = generator.tailwindToCSS('invalid-class another-invalid');
      expect(Object.keys(result).length).toBe(0);
    });
  });

  describe('Performance', () => {
    it('باید تبدیل‌های بزرگ را سریع انجام دهد', () => {
      const largeStyles: CSSProperties = {};
      for (let i = 0; i < 100; i++) {
        largeStyles[`property${i}`] = `value${i}`;
      }

      const startTime = Date.now();
      generator.cssToStyledComponents(largeStyles);
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(100);
    });

    it('باید Tailwind classes زیاد را سریع پردازش کند', () => {
      const classes = Array(100)
        .fill('p-4 m-2 text-blue-500')
        .join(' ');

      const startTime = Date.now();
      generator.tailwindToCSS(classes);
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(100);
    });
  });

  describe('Real-World Examples', () => {
    it('باید Button component را به همه formats تبدیل کند', () => {
      const buttonStyles: CSSProperties = {
        display: 'inline-flex',
        padding: '0.5rem 1rem',
        backgroundColor: '#3B82F6',
        color: '#FFFFFF',
        borderRadius: '0.375rem',
        fontWeight: '600',
        fontSize: '0.875rem',
      };

      const tailwind = generator.cssToTailwind(buttonStyles);
      const styledComponents = generator.cssToStyledComponents(buttonStyles, 'Button');
      const cssModules = generator.cssToCSSModules(buttonStyles, 'button');
      const emotion = generator.cssToEmotion(buttonStyles);
      const sass = generator.cssToSass(buttonStyles, 'button');

      expect(tailwind).toBeTruthy();
      expect(styledComponents.code).toContain('Button');
      expect(cssModules.code).toContain('.button');
      expect(emotion.code).toContain('css');
      expect(sass.code).toContain('.button');
    });

    it('باید Card component responsive را تولید کند', () => {
      const cardStyles: ResponsiveStyles = {
        base: {
          padding: '1rem',
          backgroundColor: '#FFFFFF',
          borderRadius: '0.5rem',
        },
        md: {
          padding: '1.5rem',
        },
        lg: {
          padding: '2rem',
        },
      };

      const tailwind = generator.generateResponsiveStyles(cardStyles, 'tailwind');
      const styledComponents = generator.generateResponsiveStyles(cardStyles, 'styled-components');
      const css = generator.generateResponsiveStyles(cardStyles, 'css');

      expect(tailwind.code).toContain('p-4');
      expect(tailwind.code).toContain('md:p-6');
      expect(tailwind.code).toContain('lg:p-8');

      expect(styledComponents.code).toContain('@media');
      expect(css.code).toContain('@media');
    });
  });

  describe('Format Detection', () => {
    it('باید format های مختلف را شناسایی کند', () => {
      const styles: CSSProperties = { color: 'red' };

      const tailwind = generator.cssToTailwind(styles);
      const styledComponents = generator.cssToStyledComponents(styles);
      const cssModules = generator.cssToCSSModules(styles);
      const emotion = generator.cssToEmotion(styles);
      const sass = generator.cssToSass(styles);

      expect(typeof tailwind).toBe('string');
      expect(styledComponents.format).toBe('styled-components');
      expect(cssModules.format).toBe('css-modules');
      expect(emotion.format).toBe('emotion');
      expect(sass.format).toBe('sass');
    });
  });

  describe('Bidirectional Conversion', () => {
    it('باید CSS ↔ Tailwind دو طرفه را پشتیبانی کند', () => {
      const originalStyles: CSSProperties = {
        padding: '1rem',
        backgroundColor: '#3B82F6',
      };

      const tailwind = generator.cssToTailwind(originalStyles);
      const backToCSS = generator.tailwindToCSS(tailwind);

      expect(backToCSS.padding).toBe('1rem');
      expect(backToCSS.backgroundColor).toBe('#3B82F6');
    });
  });
});
