// src/features/installation/css-extractor.service.ts
import { logger } from '../../config/logger';
import tailwindcss from 'tailwindcss';
import postcss from 'postcss';

export interface CssExtractionResult {
  css: string;
}

export class CssExtractorService {
  private static instance: CssExtractorService;

  public static getInstance(): CssExtractorService {
    if (!CssExtractorService.instance) {
      CssExtractorService.instance = new CssExtractorService();
    }
    return CssExtractorService.instance;
  }

  /**
   * استخراج کلاس‌های Tailwind از کد جاوااسکریپت باندل‌شده
   */
  private extractClasses(jsCode: string): string[] {
    const classes = new Set<string>();
    const regex = /className:\s*["'`]([^"'`]+)["'`]/g;
    let match;
    while ((match = regex.exec(jsCode)) !== null) {
      match[1].split(/\s+/).forEach(cls => {
        if (cls.trim()) classes.add(cls.trim());
      });
    }
    return Array.from(classes);
  }

  /**
   * تولید CSS با Tailwind به صورت درون‌حافظه‌ای
   */
  async generateCSS(classes: string[]): Promise<string> {
    if (classes.length === 0) return '';

    const virtualContent = `<div class="${classes.join(' ')}"></div>`;

    try {
      const result = await postcss([
        tailwindcss({
          content: [{ raw: virtualContent, extension: 'html' }],
          theme: { extend: {} },
          plugins: [],
        }) as any, // 🔥 اصلاح: cast کل خروجی tailwindcss
      ]).process('@tailwind base; @tailwind components; @tailwind utilities;', {
        from: undefined,
      });

      return result.css;
    } catch (error) {
      logger.error({ error }, '[CSS Extractor] Tailwind generation failed');
      return '';
    }
  }

  /**
   * پردازش کامل: استخراج + تولید CSS از کد JS نهایی
   */
  async processBundle(jsCode: string, pluginId: string): Promise<CssExtractionResult> {
    logger.info({ pluginId }, '[CSS Extractor] Extracting Tailwind classes from bundle');
    const classes = this.extractClasses(jsCode);
    if (classes.length === 0) {
      logger.info({ pluginId }, '[CSS Extractor] No classes found');
      return { css: '' };
    }

    logger.info({ pluginId, count: classes.length }, '[CSS Extractor] Generating CSS');
    const css = await this.generateCSS(classes);
    logger.info({ pluginId, cssLength: css.length }, '[CSS Extractor] CSS generated');
    return { css };
  }
}

export const cssExtractorService = CssExtractorService.getInstance();