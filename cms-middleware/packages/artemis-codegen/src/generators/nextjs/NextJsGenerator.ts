import type { AnyElement } from 'artemis-core';

/**
 * Next.js generation options
 */
export interface NextJsGeneratorOptions {
  /** Use App Router (Next.js 13+) or Pages Router */
  router?: 'app' | 'pages';
  /** Use TypeScript */
  typescript?: boolean;
  /** Use Tailwind CSS */
  tailwind?: boolean;
  /** Use src directory */
  srcDir?: boolean;
  /** Generate Server Components by default */
  serverComponents?: boolean;
  /** Image optimization configuration */
  imageOptimization?: {
    domains?: string[];
    formats?: ('image/avif' | 'image/webp')[];
  };
  /** Metadata configuration */
  metadata?: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
}

/**
 * Generated Next.js file
 */
export interface GeneratedNextJsFile {
  /** File path relative to project root */
  path: string;
  /** File content */
  content: string;
  /** File type */
  type: 'page' | 'layout' | 'component' | 'config' | 'style';
}

/**
 * Generated Next.js project
 */
export interface GeneratedNextJsProject {
  /** All generated files */
  files: GeneratedNextJsFile[];
  /** Dependencies needed */
  dependencies: Array<{ name: string; version: string; type: 'dependencies' | 'devDependencies' }>;
  /** Scripts to add to package.json */
  scripts: Record<string, string>;
  /** Next.js configuration */
  nextConfig: string;
}

/**
 * Next.js code generator
 * Generates Next.js projects with App Router or Pages Router
 */
export class NextJsGenerator {
  private options: Required<NextJsGeneratorOptions>;

  constructor(options: NextJsGeneratorOptions = {}) {
    this.options = {
      router: options.router || 'app',
      typescript: options.typescript !== false,
      tailwind: options.tailwind !== false,
      srcDir: options.srcDir !== false,
      serverComponents: options.serverComponents !== false,
      imageOptimization: options.imageOptimization || { domains: [], formats: ['image/webp'] },
      metadata: options.metadata || {
        title: 'Next.js App',
        description: 'Generated with Artemis',
        keywords: [],
      },
    };
  }

  /**
   * Generate complete Next.js project
   */
  generate(element: AnyElement, pageName: string = 'page'): GeneratedNextJsProject {
    const files: GeneratedNextJsFile[] = [];

    // Generate based on router type
    if (this.options.router === 'app') {
      files.push(...this.generateAppRouter(element, pageName));
    } else {
      files.push(...this.generatePagesRouter(element, pageName));
    }

    // Generate configuration files
    files.push(this.generateNextConfig());
    files.push(this.generateTsConfig());

    if (this.options.tailwind) {
      files.push(this.generateTailwindConfig());
      files.push(this.generateGlobalStyles());
    }

    const dependencies = this.getDependencies();
    const scripts = this.getScripts();
    const nextConfig = this.generateNextConfigContent();

    return {
      files,
      dependencies,
      scripts,
      nextConfig,
    };
  }

  /**
   * Generate App Router structure (Next.js 13+)
   */
  private generateAppRouter(element: AnyElement, pageName: string): GeneratedNextJsFile[] {
    const files: GeneratedNextJsFile[] = [];
    const baseDir = this.options.srcDir ? 'src/app' : 'app';
    const ext = this.options.typescript ? 'tsx' : 'jsx';

    // Generate root layout
    files.push({
      path: `${baseDir}/layout.${ext}`,
      content: this.generateRootLayout(),
      type: 'layout',
    });

    // Generate page
    files.push({
      path: `${baseDir}/${pageName}/page.${ext}`,
      content: this.generateAppRouterPage(element, pageName),
      type: 'page',
    });

    // Generate metadata
    if (this.options.metadata) {
      files.push({
        path: `${baseDir}/${pageName}/metadata.${this.options.typescript ? 'ts' : 'js'}`,
        content: this.generateMetadata(),
        type: 'config',
      });
    }

    return files;
  }

  /**
   * Generate Pages Router structure (Next.js 12 and earlier)
   */
  private generatePagesRouter(element: AnyElement, pageName: string): GeneratedNextJsFile[] {
    const files: GeneratedNextJsFile[] = [];
    const baseDir = this.options.srcDir ? 'src/pages' : 'pages';
    const ext = this.options.typescript ? 'tsx' : 'jsx';

    // Generate _app
    files.push({
      path: `${baseDir}/_app.${ext}`,
      content: this.generateAppPage(),
      type: 'page',
    });

    // Generate _document
    files.push({
      path: `${baseDir}/_document.${ext}`,
      content: this.generateDocumentPage(),
      type: 'page',
    });

    // Generate page
    files.push({
      path: `${baseDir}/${pageName}.${ext}`,
      content: this.generatePagesRouterPage(element, pageName),
      type: 'page',
    });

    return files;
  }

  /**
   * Generate root layout for App Router
   */
  private generateRootLayout(): string {
    const imports: string[] = [];
    
    if (this.options.tailwind) {
      imports.push("import './globals.css'");
    }

    if (this.options.typescript) {
      imports.push("import type { Metadata } from 'next'");
    }

    let code = imports.join('\n') + '\n\n';

    if (this.options.typescript) {
      code += `export const metadata: Metadata = {\n`;
      code += `  title: '${this.options.metadata.title}',\n`;
      code += `  description: '${this.options.metadata.description}',\n`;
      if (this.options.metadata.keywords && this.options.metadata.keywords.length > 0) {
        code += `  keywords: ${JSON.stringify(this.options.metadata.keywords)},\n`;
      }
      code += `}\n\n`;
    }

    code += `export default function RootLayout({\n`;
    code += `  children,\n`;
    code += `}: {\n`;
    code += `  children: React.ReactNode\n`;
    code += `}) {\n`;
    code += `  return (\n`;
    code += `    <html lang="en">\n`;
    code += `      <body>{children}</body>\n`;
    code += `    </html>\n`;
    code += `  )\n`;
    code += `}\n`;

    return code;
  }

  /**
   * Generate App Router page
   */
  private generateAppRouterPage(_element: AnyElement, pageName: string): string {
    const useClient = !this.options.serverComponents;
    let code = '';

    if (useClient) {
      code += "'use client'\n\n";
    }

    code += `export default function ${this.capitalize(pageName)}() {\n`;
    code += `  return (\n`;
    code += `    <main className="min-h-screen p-8">\n`;
    code += `      <div className="max-w-7xl mx-auto">\n`;
    code += `        <h1 className="text-4xl font-bold mb-8">${this.capitalize(pageName)}</h1>\n`;
    code += `        {/* Generated content will go here */}\n`;
    code += `      </div>\n`;
    code += `    </main>\n`;
    code += `  )\n`;
    code += `}\n`;

    return code;
  }

  /**
   * Generate Pages Router page
   */
  private generatePagesRouterPage(_element: AnyElement, pageName: string): string {
    let code = '';

    if (this.options.typescript) {
      code += "import type { NextPage } from 'next'\n\n";
    }

    const typeDef = this.options.typescript ? ': NextPage' : '';

    code += `const ${this.capitalize(pageName)}${typeDef} = () => {\n`;
    code += `  return (\n`;
    code += `    <div className="min-h-screen p-8">\n`;
    code += `      <div className="max-w-7xl mx-auto">\n`;
    code += `        <h1 className="text-4xl font-bold mb-8">${this.capitalize(pageName)}</h1>\n`;
    code += `        {/* Generated content will go here */}\n`;
    code += `      </div>\n`;
    code += `    </div>\n`;
    code += `  )\n`;
    code += `}\n\n`;
    code += `export default ${this.capitalize(pageName)}\n`;

    return code;
  }

  /**
   * Generate _app.tsx for Pages Router
   */
  private generateAppPage(): string {
    let code = '';

    if (this.options.typescript) {
      code += "import type { AppProps } from 'next/app'\n";
    }

    if (this.options.tailwind) {
      code += "import '@/styles/globals.css'\n\n";
    }

    code += `export default function App({ Component, pageProps }`;
    if (this.options.typescript) {
      code += `: AppProps`;
    }
    code += `) {\n`;
    code += `  return <Component {...pageProps} />\n`;
    code += `}\n`;

    return code;
  }

  /**
   * Generate _document.tsx for Pages Router
   */
  private generateDocumentPage(): string {
    let code = "import { Html, Head, Main, NextScript } from 'next/document'\n\n";

    code += `export default function Document() {\n`;
    code += `  return (\n`;
    code += `    <Html lang="en">\n`;
    code += `      <Head />\n`;
    code += `      <body>\n`;
    code += `        <Main />\n`;
    code += `        <NextScript />\n`;
    code += `      </body>\n`;
    code += `    </Html>\n`;
    code += `  )\n`;
    code += `}\n`;

    return code;
  }

  /**
   * Generate metadata
   */
  private generateMetadata(): string {
    let code = '';

    if (this.options.typescript) {
      code += "import type { Metadata } from 'next'\n\n";
      code += `export const metadata: Metadata = {\n`;
    } else {
      code += `export const metadata = {\n`;
    }

    code += `  title: '${this.options.metadata.title}',\n`;
    code += `  description: '${this.options.metadata.description}',\n`;

    if (this.options.metadata.keywords && this.options.metadata.keywords.length > 0) {
      code += `  keywords: ${JSON.stringify(this.options.metadata.keywords)},\n`;
    }

    code += `}\n`;

    return code;
  }

  /**
   * Generate next.config file
   */
  private generateNextConfig(): GeneratedNextJsFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    
    return {
      path: `next.config.${ext}`,
      content: this.generateNextConfigContent(),
      type: 'config',
    };
  }

  /**
   * Generate next.config content
   */
  private generateNextConfigContent(): string {
    let code = '';

    if (this.options.typescript) {
      code += "import type { NextConfig } from 'next'\n\n";
      code += `const nextConfig: NextConfig = {\n`;
    } else {
      code += `/** @type {import('next').NextConfig} */\n`;
      code += `const nextConfig = {\n`;
    }

    // Image optimization
    if (this.options.imageOptimization?.domains && this.options.imageOptimization.domains.length > 0) {
      code += `  images: {\n`;
      code += `    domains: ${JSON.stringify(this.options.imageOptimization.domains)},\n`;
      if (this.options.imageOptimization.formats) {
        code += `    formats: ${JSON.stringify(this.options.imageOptimization.formats)},\n`;
      }
      code += `  },\n`;
    }

    code += `}\n\n`;
    code += `export default nextConfig\n`;

    return code;
  }

  /**
   * Generate tsconfig.json
   */
  private generateTsConfig(): GeneratedNextJsFile {
    const config = {
      compilerOptions: {
        target: 'ES2017',
        lib: ['dom', 'dom.iterable', 'esnext'],
        allowJs: true,
        skipLibCheck: true,
        strict: true,
        noEmit: true,
        esModuleInterop: true,
        module: 'esnext',
        moduleResolution: 'bundler',
        resolveJsonModule: true,
        isolatedModules: true,
        jsx: 'preserve',
        incremental: true,
        plugins: [
          {
            name: 'next',
          },
        ],
        paths: {
          '@/*': [this.options.srcDir ? './src/*' : './*'],
        },
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    };

    return {
      path: 'tsconfig.json',
      content: JSON.stringify(config, null, 2),
      type: 'config',
    };
  }

  /**
   * Generate Tailwind config
   */
  private generateTailwindConfig(): GeneratedNextJsFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    
    let code = '';
    
    if (this.options.typescript) {
      code += "import type { Config } from 'tailwindcss'\n\n";
      code += `const config: Config = {\n`;
    } else {
      code += `/** @type {import('tailwindcss').Config} */\n`;
      code += `module.exports = {\n`;
    }

    code += `  content: [\n`;
    if (this.options.router === 'app') {
      code += `    './src/app/**/*.{js,ts,jsx,tsx,mdx}',\n`;
      code += `    './src/components/**/*.{js,ts,jsx,tsx,mdx}',\n`;
    } else {
      code += `    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',\n`;
      code += `    './src/components/**/*.{js,ts,jsx,tsx,mdx}',\n`;
    }
    code += `  ],\n`;
    code += `  theme: {\n`;
    code += `    extend: {},\n`;
    code += `  },\n`;
    code += `  plugins: [],\n`;
    code += `}\n`;

    if (this.options.typescript) {
      code += `\nexport default config\n`;
    }

    return {
      path: `tailwind.config.${ext}`,
      content: code,
      type: 'config',
    };
  }

  /**
   * Generate global styles
   */
  private generateGlobalStyles(): GeneratedNextJsFile {
    const baseDir = this.options.router === 'app' 
      ? (this.options.srcDir ? 'src/app' : 'app')
      : (this.options.srcDir ? 'src/styles' : 'styles');

    const content = `@tailwind base;
@tailwind components;
@tailwind utilities;
`;

    return {
      path: `${baseDir}/globals.css`,
      content,
      type: 'style',
    };
  }

  /**
   * Get project dependencies
   */
  private getDependencies(): Array<{ name: string; version: string; type: 'dependencies' | 'devDependencies' }> {
    const deps: Array<{ name: string; version: string; type: 'dependencies' | 'devDependencies' }> = [
      { name: 'next', version: '^14.0.0', type: 'dependencies' },
      { name: 'react', version: '^18.2.0', type: 'dependencies' },
      { name: 'react-dom', version: '^18.2.0', type: 'dependencies' },
    ];

    if (this.options.typescript) {
      deps.push(
        { name: 'typescript', version: '^5.0.0', type: 'devDependencies' },
        { name: '@types/node', version: '^20.0.0', type: 'devDependencies' },
        { name: '@types/react', version: '^18.2.0', type: 'devDependencies' },
        { name: '@types/react-dom', version: '^18.2.0', type: 'devDependencies' }
      );
    }

    if (this.options.tailwind) {
      deps.push(
        { name: 'tailwindcss', version: '^3.4.0', type: 'devDependencies' },
        { name: 'postcss', version: '^8.4.0', type: 'devDependencies' },
        { name: 'autoprefixer', version: '^10.4.0', type: 'devDependencies' }
      );
    }

    return deps;
  }

  /**
   * Get npm scripts
   */
  private getScripts(): Record<string, string> {
    return {
      dev: 'next dev',
      build: 'next build',
      start: 'next start',
      lint: 'next lint',
    };
  }

  /**
   * Capitalize string
   */
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /**
   * Generate Image component wrapper
   */
  generateImageComponent(src: string, alt: string, width?: number, height?: number): string {
    let code = "import Image from 'next/image'\n\n";
    
    code += `<Image\n`;
    code += `  src="${src}"\n`;
    code += `  alt="${alt}"\n`;
    if (width) code += `  width={${width}}\n`;
    if (height) code += `  height={${height}}\n`;
    code += `/>\n`;

    return code;
  }

  /**
   * Generate Link component wrapper
   */
  generateLinkComponent(href: string, children: string): string {
    let code = "import Link from 'next/link'\n\n";
    
    code += `<Link href="${href}">\n`;
    code += `  ${children}\n`;
    code += `</Link>\n`;

    return code;
  }
}
