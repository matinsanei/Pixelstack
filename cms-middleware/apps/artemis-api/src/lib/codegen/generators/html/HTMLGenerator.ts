import type { AnyElement } from 'artemis-core';
import { ElementType } from 'artemis-core';

/**
 * Options for HTML generation
 */
export interface HTMLGeneratorOptions {
  /** Include CSS in style tag */
  includeStyles?: boolean;
  /** CSS framework to use (none, tailwind, bootstrap) */
  cssFramework?: 'none' | 'tailwind' | 'bootstrap';
  /** Minify output */
  minify?: boolean;
  /** Include responsive meta tags */
  responsive?: boolean;
  /** Document title */
  title?: string;
  /** Include external CSS links */
  externalCSS?: string[];
  /** Include external JS scripts */
  externalJS?: string[];
}

/**
 * Generated HTML output
 */
export interface GeneratedHTML {
  /** Generated HTML code */
  html: string;
  /** Generated CSS code */
  css: string;
  /** External dependencies */
  dependencies: Array<{ name: string; version: string; cdn?: string }>;
}

/**
 * HTML/CSS Generator
 * Converts Artemis elements to vanilla HTML/CSS
 */
export class HTMLGenerator {
  private options: Required<HTMLGeneratorOptions>;

  constructor(options: HTMLGeneratorOptions = {}) {
    this.options = {
      includeStyles: true,
      cssFramework: 'none',
      minify: false,
      responsive: true,
      title: 'Artemis Page',
      externalCSS: [],
      externalJS: [],
      ...options,
    };
  }

  /**
   * Generate HTML and CSS from element tree
   */
  generate(element: AnyElement): GeneratedHTML {
    const css = this.options.includeStyles ? this.generateCSS(element) : '';
    const body = this.generateElement(element);
    const html = this.generateDocument(body, css);
    const dependencies = this.extractDependencies();

    return {
      html: this.options.minify ? this.minifyHTML(html) : html,
      css: this.options.minify ? this.minifyCSS(css) : css,
      dependencies,
    };
  }

  /**
   * Generate complete HTML document
   */
  private generateDocument(body: string, css: string): string {
    const indent = this.options.minify ? '' : '  ';
    const newline = this.options.minify ? '' : '\n';

    let html = `<!DOCTYPE html>${newline}<html lang="en">${newline}`;
    html += `<head>${newline}`;
    html += `${indent}<meta charset="UTF-8">${newline}`;

    if (this.options.responsive) {
      html += `${indent}<meta name="viewport" content="width=device-width, initial-scale=1.0">${newline}`;
    }

    html += `${indent}<title>${this.options.title}</title>${newline}`;

    // External CSS
    for (const cssLink of this.options.externalCSS) {
      html += `${indent}<link rel="stylesheet" href="${cssLink}">${newline}`;
    }

    // Framework-specific CSS
    if (this.options.cssFramework === 'tailwind') {
      html += `${indent}<script src="https://cdn.tailwindcss.com"></script>${newline}`;
    } else if (this.options.cssFramework === 'bootstrap') {
      html += `${indent}<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">${newline}`;
    }

    // Inline CSS
    if (css) {
      html += `${indent}<style>${newline}${css}${newline}${indent}</style>${newline}`;
    }

    html += `</head>${newline}`;
    html += `<body>${newline}`;
    html += body;
    html += `${newline}</body>${newline}`;

    // External JS
    for (const jsLink of this.options.externalJS) {
      html += `${indent}<script src="${jsLink}"></script>${newline}`;
    }

    html += `</html>`;
    return html;
  }

  /**
   * Generate HTML element
   */
  private generateElement(element: AnyElement, depth: number = 0): string {
    const indent = this.options.minify ? '' : '  '.repeat(depth + 1);
    const newline = this.options.minify ? '' : '\n';
    
    const tag = this.getHTMLTag(element.type);
    const className = this.generateClassName(element);
    const id = this.generateElementId(element);
    const attributes = this.generateAttributes(element);
    
    let html = `${indent}<${tag}`;
    
    if (id) {
      html += ` id="${id}"`;
    }
    
    if (className) {
      html += ` class="${className}"`;
    }
    
    if (attributes) {
      html += ` ${attributes}`;
    }
    
    html += `>`;

    // Handle content
    if ('content' in element && typeof element.content === 'string') {
      html += element.content;
    }

    // Handle children
    if ('children' in element && Array.isArray(element.children)) {
      html += newline;
      for (const child of element.children) {
        html += this.generateElement(child as AnyElement, depth + 1);
        html += newline;
      }
      html += indent;
    }

    html += `</${tag}>`;
    return html;
  }

  /**
   * Generate CSS for element tree
   */
  private generateCSS(element: AnyElement, css: string = ''): string {
    const id = this.generateElementId(element);
    const selector = id ? `#${id}` : `.element-${element.id}`;
    
    const styles = this.generateElementStyles(element);
    if (styles) {
      css += `${selector} {\n${styles}}\n\n`;
    }

    // Process children recursively
    if ('children' in element && Array.isArray(element.children)) {
      for (const child of element.children) {
        css = this.generateCSS(child as AnyElement, css);
      }
    }

    return css;
  }

  /**
   * Generate CSS styles for a single element
   */
  private generateElementStyles(element: AnyElement): string {
    let css = '';
    const styles = element.styles;

    if (!styles) return css;

    // Layout styles
    if (styles.layout) {
      const layout = styles.layout;
      if (layout.width) css += `  width: ${layout.width};\n`;
      if (layout.height) css += `  height: ${layout.height};\n`;
      if (layout.minWidth) css += `  min-width: ${layout.minWidth};\n`;
      if (layout.maxWidth) css += `  max-width: ${layout.maxWidth};\n`;
      if (layout.minHeight) css += `  min-height: ${layout.minHeight};\n`;
      if (layout.maxHeight) css += `  max-height: ${layout.maxHeight};\n`;
      if (layout.position) css += `  position: ${layout.position};\n`;
      if (layout.top) css += `  top: ${layout.top};\n`;
      if (layout.right) css += `  right: ${layout.right};\n`;
      if (layout.bottom) css += `  bottom: ${layout.bottom};\n`;
      if (layout.left) css += `  left: ${layout.left};\n`;
      if (layout.zIndex !== undefined) css += `  z-index: ${layout.zIndex};\n`;
    }

    // Spacing styles
    if (styles.spacing) {
      const spacing = styles.spacing;
      if (spacing.margin) {
        const m = spacing.margin;
        if (m.top) css += `  margin-top: ${m.top};\n`;
        if (m.right) css += `  margin-right: ${m.right};\n`;
        if (m.bottom) css += `  margin-bottom: ${m.bottom};\n`;
        if (m.left) css += `  margin-left: ${m.left};\n`;
      }
      if (spacing.padding) {
        const p = spacing.padding;
        if (p.top) css += `  padding-top: ${p.top};\n`;
        if (p.right) css += `  padding-right: ${p.right};\n`;
        if (p.bottom) css += `  padding-bottom: ${p.bottom};\n`;
        if (p.left) css += `  padding-left: ${p.left};\n`;
      }
    }

    // Typography styles
    if (styles.typography) {
      const typo = styles.typography;
      if (typo.fontFamily) css += `  font-family: ${typo.fontFamily};\n`;
      if (typo.fontSize) css += `  font-size: ${typo.fontSize};\n`;
      if (typo.fontWeight) css += `  font-weight: ${typo.fontWeight};\n`;
      if (typo.lineHeight) css += `  line-height: ${typo.lineHeight};\n`;
      if (typo.textAlign) css += `  text-align: ${typo.textAlign};\n`;
      if (typo.color) css += `  color: ${typo.color};\n`;
      if (typo.textDecoration) css += `  text-decoration: ${typo.textDecoration};\n`;
      if (typo.textTransform) css += `  text-transform: ${typo.textTransform};\n`;
      if (typo.letterSpacing) css += `  letter-spacing: ${typo.letterSpacing};\n`;
    }

    // Border styles
    if (styles.border) {
      const border = styles.border;
      if (border.width) css += `  border-width: ${border.width};\n`;
      if (border.style) css += `  border-style: ${border.style};\n`;
      if (border.color) css += `  border-color: ${border.color};\n`;
      if (border.radius) css += `  border-radius: ${border.radius};\n`;
    }

    // Background styles
    if (styles.background) {
      const bg = styles.background;
      if (bg.color) css += `  background-color: ${bg.color};\n`;
      if (bg.image) css += `  background-image: url(${bg.image});\n`;
      if (bg.size) css += `  background-size: ${bg.size};\n`;
      if (bg.position) css += `  background-position: ${bg.position};\n`;
      if (bg.repeat) css += `  background-repeat: ${bg.repeat};\n`;
    }

    // Flexbox styles
    if (styles.flex) {
      const flex = styles.flex;
      css += `  display: flex;\n`;
      if (flex.flexDirection) css += `  flex-direction: ${flex.flexDirection};\n`;
      if (flex.flexWrap) css += `  flex-wrap: ${flex.flexWrap};\n`;
      if (flex.justifyContent) css += `  justify-content: ${flex.justifyContent};\n`;
      if (flex.alignItems) css += `  align-items: ${flex.alignItems};\n`;
      if (flex.alignContent) css += `  align-content: ${flex.alignContent};\n`;
      if (flex.gap) css += `  gap: ${flex.gap};\n`;
    }

    // Grid styles
    if (styles.grid) {
      const grid = styles.grid;
      css += `  display: grid;\n`;
      if (grid.gridTemplateColumns) css += `  grid-template-columns: ${grid.gridTemplateColumns};\n`;
      if (grid.gridTemplateRows) css += `  grid-template-rows: ${grid.gridTemplateRows};\n`;
      if (grid.gridTemplateAreas) css += `  grid-template-areas: ${grid.gridTemplateAreas};\n`;
      if (grid.gap) css += `  gap: ${grid.gap};\n`;
      if (grid.columnGap) css += `  column-gap: ${grid.columnGap};\n`;
      if (grid.rowGap) css += `  row-gap: ${grid.rowGap};\n`;
      if (grid.justifyItems) css += `  justify-items: ${grid.justifyItems};\n`;
      if (grid.alignItems) css += `  align-items: ${grid.alignItems};\n`;
      if (grid.justifyContent) css += `  justify-content: ${grid.justifyContent};\n`;
      if (grid.alignContent) css += `  align-content: ${grid.alignContent};\n`;
    }

    // Transform styles
    if (element.transform) {
      const transforms: string[] = [];
      const t = element.transform;
      
      if (t.x !== 0 || t.y !== 0) {
        transforms.push(`translate(${t.x}px, ${t.y}px)`);
      }
      if (t.rotation !== 0) {
        transforms.push(`rotate(${t.rotation}deg)`);
      }
      if (t.scaleX !== 1 || t.scaleY !== 1) {
        transforms.push(`scale(${t.scaleX}, ${t.scaleY})`);
      }
      if (t.skewX !== 0 || t.skewY !== 0) {
        transforms.push(`skew(${t.skewX}deg, ${t.skewY}deg)`);
      }
      
      if (transforms.length > 0) {
        css += `  transform: ${transforms.join(' ')};\n`;
      }
    }

    // Effects
    if (styles.effects) {
      const effects = styles.effects;
      if (effects.opacity !== undefined) css += `  opacity: ${effects.opacity};\n`;
      if (effects.boxShadow) css += `  box-shadow: ${effects.boxShadow};\n`;
      if (effects.textShadow) css += `  text-shadow: ${effects.textShadow};\n`;
      if (effects.filter) css += `  filter: ${effects.filter};\n`;
    }

    return css;
  }

  /**
   * Get HTML tag name for element type
   */
  private getHTMLTag(type: ElementType): string {
    const tagMap: Record<string, string> = {
      container: 'div',
      div: 'div',
      section: 'section',
      article: 'article',
      header: 'header',
      footer: 'footer',
      nav: 'nav',
      aside: 'aside',
      text: 'p',
      heading: 'h1',
      image: 'img',
      button: 'button',
      input: 'input',
      form: 'form',
      link: 'a',
      list: 'ul',
      listItem: 'li',
      video: 'video',
      audio: 'audio',
      canvas: 'canvas',
      svg: 'svg',
    };

    return tagMap[type as string] || 'div';
  }

  /**
   * Generate class name for element
   */
  private generateClassName(element: AnyElement): string {
    const classes: string[] = [];

    // Add type-based class
    classes.push(`artemis-${element.type}`);

    // Add custom classes if available
    if ('className' in element && typeof element.className === 'string') {
      classes.push(element.className);
    }

    // Add Tailwind classes if framework is enabled
    if (this.options.cssFramework === 'tailwind') {
      const tailwindClasses = this.generateTailwindClasses(element);
      if (tailwindClasses) {
        classes.push(tailwindClasses);
      }
    }

    // Add Bootstrap classes if framework is enabled
    if (this.options.cssFramework === 'bootstrap') {
      const bootstrapClasses = this.generateBootstrapClasses(element);
      if (bootstrapClasses) {
        classes.push(bootstrapClasses);
      }
    }

    return classes.join(' ');
  }

  /**
   * Generate Tailwind CSS classes
   */
  private generateTailwindClasses(_element: AnyElement): string {
    const classes: string[] = [];
    const styles = _element.styles;

    if (!styles) return '';

    // Layout
    if (styles.flex) classes.push('flex');
    if (styles.grid) classes.push('grid');

    // Spacing
    if (styles.spacing) {
      if (styles.spacing.padding) classes.push('p-4');
      if (styles.spacing.margin) classes.push('m-4');
    }

    return classes.join(' ');
  }

  /**
   * Generate Bootstrap classes
   */
  private generateBootstrapClasses(_element: AnyElement): string {
    const classes: string[] = [];
    const styles = _element.styles;

    if (!styles) return '';

    // Container
    if (_element.type === 'container') {
      classes.push('container');
    }

    // Layout
    if (styles.flex) classes.push('d-flex');
    if (styles.grid) classes.push('d-grid');

    return classes.join(' ');
  }

  /**
   * Generate element ID
   */
  private generateElementId(element: AnyElement): string {
    // Use custom ID if available
    if ('htmlId' in element && typeof element.htmlId === 'string') {
      return element.htmlId;
    }
    
    // Use element ID as fallback
    return `element-${element.id}`;
  }

  /**
   * Generate additional HTML attributes
   */
  private generateAttributes(element: AnyElement): string {
    const attrs: string[] = [];

    // Image attributes
    if (element.type === 'image' && 'src' in element) {
      attrs.push(`src="${element.src}"`);
      if ('alt' in element) {
        attrs.push(`alt="${element.alt || ''}"`);
      }
    }

    // Link attributes - commented out as 'link' is not in Element Type enum
    // if (element.type === 'link' && 'href' in element) {
    //   attrs.push(`href="${(element as any).href}"`);
    //   if ('target' in element) {
    //     attrs.push(`target="${(element as any).target}"`);
    //   }
    // }

    // Input attributes
    if (element.type === 'input') {
      if ('inputType' in element) attrs.push(`type="${element.inputType}"`);
      if ('placeholder' in element) attrs.push(`placeholder="${element.placeholder}"`);
      if ('value' in element) attrs.push(`value="${element.value}"`);
      if ('name' in element) attrs.push(`name="${element.name}"`);
    }

    // Button attributes
    if (element.type === 'button') {
      if ('buttonType' in element) attrs.push(`type="${element.buttonType}"`);
    }

    // Video/Audio attributes - commented out as these types are not in ElementType enum
    // if (element.type === 'video' || element.type === 'audio') {
    //   if ('src' in element) attrs.push(`src="${(element as any).src}"`);
    //   if ('controls' in element && (element as any).controls) attrs.push('controls');
    //   if ('autoplay' in element && (element as any).autoplay) attrs.push('autoplay');
    //   if ('loop' in element && (element as any).loop) attrs.push('loop');
    // }

    return attrs.join(' ');
  }

  /**
   * Extract external dependencies
   */
  private extractDependencies(): Array<{ name: string; version: string; cdn?: string }> {
    const deps: Array<{ name: string; version: string; cdn?: string }> = [];

    if (this.options.cssFramework === 'tailwind') {
      deps.push({
        name: 'tailwindcss',
        version: 'latest',
        cdn: 'https://cdn.tailwindcss.com',
      });
    }

    if (this.options.cssFramework === 'bootstrap') {
      deps.push({
        name: 'bootstrap',
        version: '5.3.0',
        cdn: 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
      });
    }

    return deps;
  }

  /**
   * Minify HTML
   */
  private minifyHTML(html: string): string {
    return html
      .replace(/\n\s+/g, '')
      .replace(/>\s+</g, '><')
      .trim();
  }

  /**
   * Minify CSS
   */
  private minifyCSS(css: string): string {
    return css
      .replace(/\n\s+/g, '')
      .replace(/\s*{\s*/g, '{')
      .replace(/\s*}\s*/g, '}')
      .replace(/\s*:\s*/g, ':')
      .replace(/\s*;\s*/g, ';')
      .trim();
  }
}
