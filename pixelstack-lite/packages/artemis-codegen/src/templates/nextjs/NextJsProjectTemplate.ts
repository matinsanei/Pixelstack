/**
 * Next.js Project Template Generator
 * Generates complete Next.js projects with App Router or Pages Router
 * 
 * Features:
 * - Next.js 14+ with App Router or Pages Router
 * - TypeScript/JavaScript support
 * - Tailwind CSS with PostCSS
 * - ESLint + Prettier configuration
 * - Image optimization
 * - Metadata API (App Router)
 * - Server Components and Client Components
 * - API routes
 * - Environment variables
 * - Git configuration
 */

export interface NextJsProjectTemplateOptions {
  projectName: string;
  description?: string;
  author?: string;
  routerType?: 'app' | 'pages'; // Default: 'app'
  typescript?: boolean; // Default: true
  tailwind?: boolean; // Default: true
  eslint?: boolean; // Default: true
  prettier?: boolean; // Default: true
  srcDir?: boolean; // Use src directory, Default: true
  api?: boolean; // Include API routes, Default: true
  stateManagement?: 'zustand' | 'redux' | 'jotai' | 'none'; // Default: 'none'
  ui?: 'shadcn' | 'mui' | 'antd' | 'none'; // Default: 'none'
  git?: boolean; // Initialize git, Default: true
}

export interface GeneratedNextJsFile {
  path: string;
  content: string;
  description: string;
}

export interface GeneratedNextJsProject {
  files: GeneratedNextJsFile[];
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  scripts: Record<string, string>;
  projectStructure: string[];
}

export class NextJsProjectTemplate {
  private options: Required<NextJsProjectTemplateOptions>;

  constructor(options: NextJsProjectTemplateOptions) {
    this.options = {
      projectName: options.projectName,
      description: options.description || `A Next.js project built with Artemis`,
      author: options.author || '',
      routerType: options.routerType || 'app',
      typescript: options.typescript ?? true,
      tailwind: options.tailwind ?? true,
      eslint: options.eslint ?? true,
      prettier: options.prettier ?? true,
      srcDir: options.srcDir ?? true,
      api: options.api ?? true,
      stateManagement: options.stateManagement || 'none',
      ui: options.ui || 'none',
      git: options.git ?? true,
    };
  }

  /**
   * Generate complete Next.js project structure with all files
   */
  generate(): GeneratedNextJsProject {
    const files: GeneratedNextJsFile[] = [];

    // Core configuration files
    files.push(this.generatePackageJson());
    files.push(this.generateNextConfig());
    files.push(this.generateTsConfig());

    // Tailwind CSS files
    if (this.options.tailwind) {
      files.push(this.generateTailwindConfig());
      files.push(this.generatePostCssConfig());
      files.push(this.generateGlobalStyles());
    }

    // ESLint & Prettier
    if (this.options.eslint) {
      files.push(this.generateEslintConfig());
    }
    if (this.options.prettier) {
      files.push(this.generatePrettierConfig());
      files.push(this.generatePrettierIgnore());
    }

    // Router-specific files
    if (this.options.routerType === 'app') {
      files.push(...this.generateAppRouterFiles());
    } else {
      files.push(...this.generatePagesRouterFiles());
    }

    // API routes
    if (this.options.api) {
      files.push(...this.generateApiRoutes());
    }

    // State management
    if (this.options.stateManagement !== 'none') {
      files.push(this.generateStoreExample());
    }

    // Utility files
    files.push(this.generateUtilsIndex());
    if (this.options.tailwind) {
      files.push(this.generateCnUtil());
    }

    // Component examples
    files.push(this.generateButtonComponent());
    files.push(this.generateCardComponent());

    // Git & Environment
    if (this.options.git) {
      files.push(this.generateGitignore());
    }
    files.push(this.generateEnvExample());
    files.push(this.generateEnvLocal());

    // Documentation
    files.push(this.generateReadme());

    // Next.js specific files
    files.push(this.generateNextEnvDts());

    return {
      files,
      dependencies: this.getDependencies(),
      devDependencies: this.getDevDependencies(),
      scripts: this.getScripts(),
      projectStructure: this.getProjectStructure(),
    };
  }

  /**
   * Generate package.json
   */
  private generatePackageJson(): GeneratedNextJsFile {
    const pkg = {
      name: this.options.projectName,
      version: '0.1.0',
      private: true,
      description: this.options.description,
      author: this.options.author,
      scripts: this.getScripts(),
      dependencies: this.getDependencies(),
      devDependencies: this.getDevDependencies(),
    };

    return {
      path: 'package.json',
      content: JSON.stringify(pkg, null, 2),
      description: 'Package configuration with Next.js dependencies and scripts',
    };
  }

  /**
   * Generate next.config.js/mjs
   */
  private generateNextConfig(): GeneratedNextJsFile {
    const content = `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  ${this.options.tailwind ? '' : '// '}swcMinify: true,
  images: {
    domains: ['localhost'],
    formats: ['image/avif', 'image/webp'],
  },
  ${this.options.routerType === 'app' ? "experimental: {\n    serverActions: true,\n  }," : ''}
}

module.exports = nextConfig
`;

    return {
      path: 'next.config.js',
      content,
      description: 'Next.js configuration with image optimization',
    };
  }

  /**
   * Generate tsconfig.json
   */
  private generateTsConfig(): GeneratedNextJsFile {
    if (!this.options.typescript) {
      return {
        path: 'jsconfig.json',
        content: JSON.stringify(
          {
            compilerOptions: {
              target: 'ES2020',
              lib: ['DOM', 'DOM.Iterable', 'ES2020'],
              allowJs: true,
              skipLibCheck: true,
              strict: false,
              forceConsistentCasingInFileNames: true,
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
                '@/*': [`./${this.options.srcDir ? 'src/' : ''}*`],
              },
            },
            include: ['next-env.d.js', '**/*.js', '**/*.jsx', '.next/types/**/*.js'],
            exclude: ['node_modules'],
          },
          null,
          2
        ),
        description: 'JavaScript configuration for Next.js',
      };
    }

    const config = {
      compilerOptions: {
        target: 'ES2020',
        lib: ['DOM', 'DOM.Iterable', 'ES2020'],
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
          '@/*': [`./${this.options.srcDir ? 'src/' : ''}*`],
        },
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    };

    return {
      path: 'tsconfig.json',
      content: JSON.stringify(config, null, 2),
      description: 'TypeScript configuration for Next.js',
    };
  }

  /**
   * Generate App Router files
   */
  private generateAppRouterFiles(): GeneratedNextJsFile[] {
    const files: GeneratedNextJsFile[] = [];
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const baseDir = this.options.srcDir ? 'src/app' : 'app';

    // Root layout
    files.push({
      path: `${baseDir}/layout.${ext}`,
      content: this.generateAppRootLayout(),
      description: 'Root layout for App Router',
    });

    // Home page
    files.push({
      path: `${baseDir}/page.${ext}`,
      content: this.generateAppHomePage(),
      description: 'Home page component',
    });

    // About page
    files.push({
      path: `${baseDir}/about/page.${ext}`,
      content: this.generateAppAboutPage(),
      description: 'About page component',
    });

    // Loading state
    files.push({
      path: `${baseDir}/loading.${ext}`,
      content: this.generateLoadingComponent(),
      description: 'Loading component for Suspense',
    });

    // Error boundary
    files.push({
      path: `${baseDir}/error.${ext}`,
      content: this.generateErrorComponent(),
      description: 'Error boundary component',
    });

    // Not found page
    files.push({
      path: `${baseDir}/not-found.${ext}`,
      content: this.generateNotFoundComponent(),
      description: '404 Not Found page',
    });

    return files;
  }

  /**
   * Generate Pages Router files
   */
  private generatePagesRouterFiles(): GeneratedNextJsFile[] {
    const files: GeneratedNextJsFile[] = [];
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const baseDir = this.options.srcDir ? 'src/pages' : 'pages';

    // _app file
    files.push({
      path: `${baseDir}/_app.${ext}`,
      content: this.generatePagesApp(),
      description: 'Custom App component',
    });

    // _document file
    files.push({
      path: `${baseDir}/_document.${ext}`,
      content: this.generatePagesDocument(),
      description: 'Custom Document component',
    });

    // Index page
    files.push({
      path: `${baseDir}/index.${ext}`,
      content: this.generatePagesIndex(),
      description: 'Home page component',
    });

    // About page
    files.push({
      path: `${baseDir}/about.${ext}`,
      content: this.generatePagesAbout(),
      description: 'About page component',
    });

    // 404 page
    files.push({
      path: `${baseDir}/404.${ext}`,
      content: this.generatePages404(),
      description: '404 Not Found page',
    });

    return files;
  }

  /**
   * Generate App Router root layout
   */
  private generateAppRootLayout(): string {
    const tailwindImport = this.options.tailwind ? "import './globals.css'\n" : '';
    const typeAnnotation = this.options.typescript
      ? `: {
  children: React.ReactNode
}`
      : '';

    return `${this.options.typescript ? "import type { Metadata } from 'next'\n" : ''}${tailwindImport}
${this.options.typescript ? `export const metadata: Metadata = {
  title: '${this.options.projectName}',
  description: '${this.options.description}',
}

` : ''}export default function RootLayout({ children }${typeAnnotation}) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen flex flex-col">
          <header className="border-b">
            <div className="container mx-auto px-4 py-4">
              <h1 className="text-2xl font-bold">${this.options.projectName}</h1>
            </div>
          </header>
          <main className="flex-1">
            {children}
          </main>
          <footer className="border-t">
            <div className="container mx-auto px-4 py-6 text-center text-gray-600">
              © {new Date().getFullYear()} ${this.options.projectName}
            </div>
          </footer>
        </div>
      </body>
    </html>
  )
}
`;
  }

  /**
   * Generate App Router home page
   */
  private generateAppHomePage(): string {
    return `import Link from 'next/link'
import Button from '@/components/Button'

export default function Home() {
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto text-center">
        <h1 className="text-5xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          Welcome to ${this.options.projectName}
        </h1>
        <p className="text-xl text-gray-600 dark:text-gray-400 mb-8">
          ${this.options.description}
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/about">
            <Button>Learn More</Button>
          </Link>
          <Button variant="outline">Get Started</Button>
        </div>
      </div>

      <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="p-6 border rounded-lg">
          <h3 className="text-xl font-semibold mb-2">⚡️ Fast</h3>
          <p className="text-gray-600">Built with Next.js 14 for optimal performance</p>
        </div>
        <div className="p-6 border rounded-lg">
          <h3 className="text-xl font-semibold mb-2">🎨 Beautiful</h3>
          <p className="text-gray-600">Styled with Tailwind CSS</p>
        </div>
        <div className="p-6 border rounded-lg">
          <h3 className="text-xl font-semibold mb-2">🔷 Type-Safe</h3>
          <p className="text-gray-600">Full TypeScript support</p>
        </div>
      </div>
    </div>
  )
}
`;
  }

  /**
   * Generate App Router about page
   */
  private generateAppAboutPage(): string {
    return `${this.options.typescript ? "import type { Metadata } from 'next'\n\n" : ''}${this.options.typescript ? `export const metadata: Metadata = {
  title: 'About - ${this.options.projectName}',
  description: 'Learn more about ${this.options.projectName}',
}

` : ''}export default function About() {
  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold mb-6">About ${this.options.projectName}</h1>
      <div className="prose dark:prose-invert max-w-none">
        <p className="text-lg text-gray-600 dark:text-gray-400">
          ${this.options.description}
        </p>
        <h2 className="text-2xl font-semibold mt-8 mb-4">Features</h2>
        <ul className="list-disc list-inside space-y-2">
          <li>⚡️ Next.js 14 with ${this.options.routerType === 'app' ? 'App Router' : 'Pages Router'}</li>
          ${this.options.typescript ? '<li>🔷 TypeScript for type safety</li>' : ''}
          ${this.options.tailwind ? '<li>🎨 Tailwind CSS for styling</li>' : ''}
          ${this.options.api ? '<li>🔌 API routes</li>' : ''}
          ${this.options.stateManagement !== 'none' ? `<li>📦 ${this.options.stateManagement} for state management</li>` : ''}
        </ul>
      </div>
    </div>
  )
}
`;
  }

  /**
   * Generate loading component
   */
  private generateLoadingComponent(): string {
    return `export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
    </div>
  )
}
`;
  }

  /**
   * Generate error component
   */
  private generateErrorComponent(): string {
    const typeAnnotation = this.options.typescript
      ? `: {
  error: Error & { digest?: string }
  reset: () => void
}`
      : '';

    return `'use client'

export default function Error({ error, reset }${typeAnnotation}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h2 className="text-2xl font-bold mb-4">Something went wrong!</h2>
      <p className="text-gray-600 mb-4">{error.message}</p>
      <button
        onClick={reset}
        className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
      >
        Try again
      </button>
    </div>
  )
}
`;
  }

  /**
   * Generate not found component
   */
  private generateNotFoundComponent(): string {
    return `import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h1 className="text-9xl font-bold text-gray-300 dark:text-gray-700">404</h1>
      <p className="text-2xl text-gray-600 dark:text-gray-400 mb-8">
        Page not found
      </p>
      <Link
        href="/"
        className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
      >
        Go back home
      </Link>
    </div>
  )
}
`;
  }

  /**
   * Generate Pages Router _app
   */
  private generatePagesApp(): string {
    const tailwindImport = this.options.tailwind ? "import '@/styles/globals.css'\n" : '';
    const typeAnnotation = this.options.typescript ? ': AppProps' : '';
    const typeImport = this.options.typescript ? "import type { AppProps } from 'next/app'\n\n" : '';

    return `${typeImport}${tailwindImport}
export default function App({ Component, pageProps }${typeAnnotation}) {
  return <Component {...pageProps} />
}
`;
  }

  /**
   * Generate Pages Router _document
   */
  private generatePagesDocument(): string {
    const imports = this.options.typescript
      ? "import { Html, Head, Main, NextScript } from 'next/document'"
      : "import { Html, Head, Main, NextScript } from 'next/document'";

    return `${imports}

export default function Document() {
  return (
    <Html lang="en">
      <Head />
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
`;
  }

  /**
   * Generate Pages Router index
   */
  private generatePagesIndex(): string {
    const typeAnnotation = this.options.typescript ? ': NextPage' : '';
    const typeImport = this.options.typescript ? "import type { NextPage } from 'next'\n" : '';

    return `${typeImport}import Link from 'next/link'
import Button from '@/components/Button'

const Home${typeAnnotation} = () => {
  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold">${this.options.projectName}</h1>
        </div>
      </header>
      
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl font-bold mb-6">
            Welcome to ${this.options.projectName}
          </h1>
          <p className="text-xl text-gray-600 mb-8">
            ${this.options.description}
          </p>
          <div className="flex gap-4 justify-center">
            <Link href="/about">
              <Button>Learn More</Button>
            </Link>
          </div>
        </div>
      </main>
      
      <footer className="border-t">
        <div className="container mx-auto px-4 py-6 text-center text-gray-600">
          © {new Date().getFullYear()} ${this.options.projectName}
        </div>
      </footer>
    </div>
  )
}

export default Home
`;
  }

  /**
   * Generate Pages Router about
   */
  private generatePagesAbout(): string {
    const typeAnnotation = this.options.typescript ? ': NextPage' : '';
    const typeImport = this.options.typescript ? "import type { NextPage } from 'next'\n\n" : '';

    return `${typeImport}const About${typeAnnotation} = () => {
  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold">${this.options.projectName}</h1>
        </div>
      </header>
      
      <main className="container mx-auto px-4 py-12">
        <h1 className="text-4xl font-bold mb-6">About ${this.options.projectName}</h1>
        <p className="text-lg text-gray-600">
          ${this.options.description}
        </p>
      </main>
    </div>
  )
}

export default About
`;
  }

  /**
   * Generate Pages Router 404
   */
  private generatePages404(): string {
    return `import Link from 'next/link'

export default function Custom404() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h1 className="text-9xl font-bold text-gray-300">404</h1>
      <p className="text-2xl text-gray-600 mb-8">Page not found</p>
      <Link
        href="/"
        className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
      >
        Go back home
      </Link>
    </div>
  )
}
`;
  }

  /**
   * Generate API routes
   */
  private generateApiRoutes(): GeneratedNextJsFile[] {
    const files: GeneratedNextJsFile[] = [];
    const ext = this.options.typescript ? 'ts' : 'js';

    if (this.options.routerType === 'app') {
      const baseDir = this.options.srcDir ? 'src/app' : 'app';
      
      // App Router API route
      files.push({
        path: `${baseDir}/api/hello/route.${ext}`,
        content: this.generateAppApiRoute(),
        description: 'Example API route for App Router',
      });
    } else {
      const baseDir = this.options.srcDir ? 'src/pages' : 'pages';
      
      // Pages Router API route
      files.push({
        path: `${baseDir}/api/hello.${ext}`,
        content: this.generatePagesApiRoute(),
        description: 'Example API route for Pages Router',
      });
    }

    return files;
  }

  /**
   * Generate App Router API route
   */
  private generateAppApiRoute(): string {
    return `import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    message: 'Hello from ${this.options.projectName} API!',
    timestamp: new Date().toISOString(),
  })
}

export async function POST(request${this.options.typescript ? ': Request' : ''}) {
  const body = await request.json()
  return NextResponse.json({
    message: 'Data received',
    data: body,
  })
}
`;
  }

  /**
   * Generate Pages Router API route
   */
  private generatePagesApiRoute(): string {
    const typeImport = this.options.typescript
      ? "import type { NextApiRequest, NextApiResponse } from 'next'\n\n"
      : '';
    const typeAnnotation = this.options.typescript
      ? '(req: NextApiRequest, res: NextApiResponse)'
      : '(req, res)';

    return `${typeImport}export default function handler${typeAnnotation} {
  res.status(200).json({
    message: 'Hello from ${this.options.projectName} API!',
    timestamp: new Date().toISOString(),
  })
}
`;
  }

  /**
   * Generate state management store
   */
  private generateStoreExample(): GeneratedNextJsFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    const baseDir = this.options.srcDir ? 'src/store' : 'store';
    let content = '';

    switch (this.options.stateManagement) {
      case 'zustand':
        content = `import { create } from 'zustand'

${this.options.typescript ? `interface StoreState {
  count: number
  increment: () => void
  decrement: () => void
  reset: () => void
}

` : ''}export const useStore = create${this.options.typescript ? '<StoreState>' : ''}((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
  decrement: () => set((state) => ({ count: state.count - 1 })),
  reset: () => set({ count: 0 }),
}))
`;
        break;

      case 'redux':
        content = `import { configureStore, createSlice } from '@reduxjs/toolkit'

const counterSlice = createSlice({
  name: 'counter',
  initialState: { value: 0 },
  reducers: {
    increment: (state) => {
      state.value += 1
    },
    decrement: (state) => {
      state.value -= 1
    },
    reset: (state) => {
      state.value = 0
    },
  },
})

export const { increment, decrement, reset } = counterSlice.actions

export const store = configureStore({
  reducer: {
    counter: counterSlice.reducer,
  },
})

${this.options.typescript ? `export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
` : ''}`;
        break;

      case 'jotai':
        content = `import { atom } from 'jotai'

export const countAtom = atom(0)
`;
        break;
    }

    return {
      path: `${baseDir}/index.${ext}`,
      content,
      description: `${this.options.stateManagement} store configuration`,
    };
  }

  /**
   * Generate Tailwind config
   */
  private generateTailwindConfig(): GeneratedNextJsFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    const content = `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    ${this.options.srcDir ? "'./src/**/*.{js,ts,jsx,tsx,mdx}'," : ''}
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
`;

    return {
      path: `tailwind.config.${ext}`,
      content,
      description: 'Tailwind CSS configuration',
    };
  }

  /**
   * Generate PostCSS config
   */
  private generatePostCssConfig(): GeneratedNextJsFile {
    const content = `module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
`;

    return {
      path: 'postcss.config.js',
      content,
      description: 'PostCSS configuration for Tailwind CSS',
    };
  }

  /**
   * Generate global styles
   */
  private generateGlobalStyles(): GeneratedNextJsFile {
    const baseDir = this.options.routerType === 'app'
      ? this.options.srcDir ? 'src/app' : 'app'
      : this.options.srcDir ? 'src/styles' : 'styles';
    
    const filename = this.options.routerType === 'app' ? 'globals.css' : 'globals.css';

    const content = `@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
  }

  .dark {
    --background: 222.2 84% 4.9%;
    --foreground: 210 40% 98%;
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
  }
}
`;

    return {
      path: `${baseDir}/${filename}`,
      content,
      description: 'Global styles with Tailwind directives',
    };
  }

  /**
   * Generate ESLint config
   */
  private generateEslintConfig(): GeneratedNextJsFile {
    const content = `{
  "extends": [
    "next/core-web-vitals"${this.options.typescript ? ',\n    "next/typescript"' : ''}
  ],
  "rules": {
    ${this.options.typescript ? '"@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }]' : '"no-unused-vars": ["error", { "argsIgnorePattern": "^_" }]'}
  }
}
`;

    return {
      path: '.eslintrc.json',
      content,
      description: 'ESLint configuration for Next.js',
    };
  }

  /**
   * Generate Prettier config
   */
  private generatePrettierConfig(): GeneratedNextJsFile {
    const content = `{
  "semi": false,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5",
  "printWidth": 100,
  "arrowParens": "avoid"
}
`;

    return {
      path: '.prettierrc',
      content,
      description: 'Prettier code formatting configuration',
    };
  }

  /**
   * Generate .prettierignore
   */
  private generatePrettierIgnore(): GeneratedNextJsFile {
    const content = `.next
out
node_modules
.git
*.lock
package-lock.json
pnpm-lock.yaml
public
`;

    return {
      path: '.prettierignore',
      content,
      description: 'Files to ignore for Prettier formatting',
    };
  }

  /**
   * Generate utils index
   */
  private generateUtilsIndex(): GeneratedNextJsFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    const baseDir = this.options.srcDir ? 'src/lib' : 'lib';
    const content = this.options.tailwind ? `export { cn } from './cn'\n` : `// Add utility functions here\n`;

    return {
      path: `${baseDir}/utils.${ext}`,
      content,
      description: 'Utility functions index',
    };
  }

  /**
   * Generate cn utility
   */
  private generateCnUtil(): GeneratedNextJsFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    const baseDir = this.options.srcDir ? 'src/lib' : 'lib';
    const content = `import { clsx${this.options.typescript ? ', type ClassValue' : ''} } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs${this.options.typescript ? ': ClassValue[]' : ''}) {
  return twMerge(clsx(inputs))
}
`;

    return {
      path: `${baseDir}/cn.${ext}`,
      content,
      description: 'Utility function for merging Tailwind CSS classes',
    };
  }

  /**
   * Generate Button component
   */
  private generateButtonComponent(): GeneratedNextJsFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const baseDir = this.options.srcDir ? 'src/components' : 'components';
    const cnImport = this.options.tailwind ? "import { cn } from '@/lib/cn'\n\n" : '';

    const typeAnnotations = this.options.typescript
      ? `interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}

`
      : '';

    const propsType = this.options.typescript ? ': ButtonProps' : '';

    const content = `${cnImport}${typeAnnotations}export default function Button({
  className,
  variant = 'default',
  size = 'md',
  children,
  ...props
}${propsType}) {
  const baseStyles = 'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50'
  
  const variants = {
    default: 'bg-blue-600 text-white hover:bg-blue-700',
    outline: 'border-2 border-blue-600 text-blue-600 hover:bg-blue-50',
    ghost: 'text-blue-600 hover:bg-blue-50',
  }
  
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg',
  }

  return (
    <button
      className={${this.options.tailwind ? 'cn(baseStyles, variants[variant], sizes[size], className)' : '`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`'}}
      {...props}
    >
      {children}
    </button>
  )
}
`;

    return {
      path: `${baseDir}/Button.${ext}`,
      content,
      description: 'Reusable Button component with variants',
    };
  }

  /**
   * Generate Card component
   */
  private generateCardComponent(): GeneratedNextJsFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const baseDir = this.options.srcDir ? 'src/components' : 'components';
    const cnImport = this.options.tailwind ? "import { cn } from '@/lib/cn'\n\n" : '';

    const typeAnnotations = this.options.typescript
      ? `: {
  children: React.ReactNode
  className?: string
}`
      : '';

    const content = `${cnImport}export default function Card({ children, className }${typeAnnotations}) {
  return (
    <div className={${this.options.tailwind ? "cn('rounded-lg border bg-card text-card-foreground shadow-sm', className)" : '`rounded-lg border bg-card text-card-foreground shadow-sm ${className}`'}}>
      {children}
    </div>
  )
}
`;

    return {
      path: `${baseDir}/Card.${ext}`,
      content,
      description: 'Card component for content containers',
    };
  }

  /**
   * Generate .gitignore
   */
  private generateGitignore(): GeneratedNextJsFile {
    const content = `# dependencies
/node_modules
/.pnp
.pnp.js

# testing
/coverage

# next.js
/.next/
/out/

# production
/build

# misc
.DS_Store
*.pem

# debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# local env files
.env*.local
.env

# vercel
.vercel

# typescript
*.tsbuildinfo
next-env.d.ts
`;

    return {
      path: '.gitignore',
      content,
      description: 'Git ignore configuration',
    };
  }

  /**
   * Generate .env.example
   */
  private generateEnvExample(): GeneratedNextJsFile {
    const content = `# Application
NEXT_PUBLIC_APP_NAME=${this.options.projectName}
NEXT_PUBLIC_APP_URL=http://localhost:3000

# API (example)
# API_KEY=your_api_key_here
# DATABASE_URL=your_database_url_here

# Add your environment variables here
`;

    return {
      path: '.env.example',
      content,
      description: 'Example environment variables file',
    };
  }

  /**
   * Generate .env.local
   */
  private generateEnvLocal(): GeneratedNextJsFile {
    const content = `# Local environment variables (git-ignored)
NEXT_PUBLIC_APP_NAME=${this.options.projectName}
NEXT_PUBLIC_APP_URL=http://localhost:3000
`;

    return {
      path: '.env.local',
      content,
      description: 'Local environment variables (git-ignored)',
    };
  }

  /**
   * Generate next-env.d.ts
   */
  private generateNextEnvDts(): GeneratedNextJsFile {
    if (!this.options.typescript) {
      return {
        path: '',
        content: '',
        description: '',
      };
    }

    const content = `/// <reference types="next" />
/// <reference types="next/image-types/global" />

// NOTE: This file should not be edited
// see https://nextjs.org/docs/basic-features/typescript for more information.
`;

    return {
      path: 'next-env.d.ts',
      content,
      description: 'Next.js TypeScript declarations',
    };
  }

  /**
   * Generate README.md
   */
  private generateReadme(): GeneratedNextJsFile {
    const packageManager = 'pnpm';

    const content = `# ${this.options.projectName}

${this.options.description}

## 🚀 Features

- ⚡️ **Next.js 14** - ${this.options.routerType === 'app' ? 'App Router' : 'Pages Router'}
${this.options.typescript ? '- 🔷 **TypeScript** - Type-safe code\n' : ''}${this.options.tailwind ? '- 🎨 **Tailwind CSS** - Utility-first CSS framework\n' : ''}${this.options.api ? '- 🔌 **API Routes** - Built-in API endpoints\n' : ''}${this.options.stateManagement !== 'none' ? `- 📦 **${this.options.stateManagement}** - State management\n` : ''}${this.options.eslint ? '- 📏 **ESLint** - Code linting\n' : ''}${this.options.prettier ? '- 💅 **Prettier** - Code formatting\n' : ''}
## 📦 Getting Started

### Prerequisites

- Node.js 18+ and ${packageManager}

### Installation

\`\`\`bash
# Install dependencies
${packageManager} install

# Start development server
${packageManager} dev

# Build for production
${packageManager} build

# Start production server
${packageManager} start
\`\`\`

## 🏗️ Project Structure

\`\`\`
${this.options.projectName}/
${this.options.srcDir ? '├── src/\n' : ''}${this.options.routerType === 'app' ? `│   ├── app/             # App Router pages and layouts
${this.options.api ? '│   │   └── api/         # API routes\n' : ''}` : `│   ├── pages/           # Pages Router pages
${this.options.api ? '│   │   └── api/         # API routes\n' : ''}`}${this.options.srcDir ? '│   ├── components/      # React components\n│   └── lib/             # Utility functions\n' : '├── components/      # React components\n├── lib/             # Utility functions\n'}├── public/              # Static files
└── next.config.js       # Next.js configuration
\`\`\`

## 🛠️ Available Scripts

- \`${packageManager} dev\` - Start development server
- \`${packageManager} build\` - Build for production
- \`${packageManager} start\` - Start production server
${this.options.eslint ? `- \`${packageManager} lint\` - Lint code\n` : ''}${this.options.prettier ? `- \`${packageManager} format\` - Format code with Prettier\n` : ''}
## 📝 Environment Variables

Copy \`.env.example\` to \`.env.local\` and update the values:

\`\`\`bash
cp .env.example .env.local
\`\`\`

## 🚀 Deployment

### Vercel (Recommended)

The easiest way to deploy is using [Vercel](https://vercel.com):

\`\`\`bash
${packageManager} i -g vercel
vercel
\`\`\`

### Other Platforms

This project can also be deployed to:
- AWS Amplify
- Netlify
- Cloudflare Pages
- Docker

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the MIT License.

---

Built with ❤️ using [Artemis](https://github.com/yourusername/artemis)
`;

    return {
      path: 'README.md',
      content,
      description: 'Project documentation and setup instructions',
    };
  }

  /**
   * Get project dependencies
   */
  private getDependencies(): Record<string, string> {
    const deps: Record<string, string> = {
      next: '^14.0.4',
      react: '^18.2.0',
      'react-dom': '^18.2.0',
    };

    if (this.options.tailwind) {
      deps.clsx = '^2.0.0';
      deps['tailwind-merge'] = '^2.1.0';
    }

    // State management
    switch (this.options.stateManagement) {
      case 'zustand':
        deps.zustand = '^4.4.7';
        break;
      case 'redux':
        deps['@reduxjs/toolkit'] = '^2.0.1';
        deps['react-redux'] = '^9.0.2';
        break;
      case 'jotai':
        deps.jotai = '^2.6.0';
        break;
    }

    // UI libraries
    switch (this.options.ui) {
      case 'shadcn':
        deps['@radix-ui/react-slot'] = '^1.0.2';
        deps['class-variance-authority'] = '^0.7.0';
        break;
      case 'mui':
        deps['@mui/material'] = '^5.14.20';
        deps['@emotion/react'] = '^11.11.1';
        deps['@emotion/styled'] = '^11.11.0';
        break;
      case 'antd':
        deps.antd = '^5.12.2';
        break;
    }

    return deps;
  }

  /**
   * Get development dependencies
   */
  private getDevDependencies(): Record<string, string> {
    const devDeps: Record<string, string> = {};

    if (this.options.typescript) {
      devDeps.typescript = '^5.3.3';
      devDeps['@types/react'] = '^18.2.43';
      devDeps['@types/react-dom'] = '^18.2.17';
      devDeps['@types/node'] = '^20.10.5';
    }

    if (this.options.tailwind) {
      devDeps.tailwindcss = '^3.4.0';
      devDeps.autoprefixer = '^10.4.16';
      devDeps.postcss = '^8.4.32';
    }

    if (this.options.eslint) {
      devDeps['eslint'] = '^8.55.0';
      devDeps['eslint-config-next'] = '^14.0.4';
    }

    if (this.options.prettier) {
      devDeps.prettier = '^3.1.1';
    }

    return devDeps;
  }

  /**
   * Get npm scripts
   */
  private getScripts(): Record<string, string> {
    const scripts: Record<string, string> = {
      dev: 'next dev',
      build: 'next build',
      start: 'next start',
    };

    if (this.options.eslint) {
      scripts.lint = 'next lint';
    }

    if (this.options.prettier) {
      scripts.format = 'prettier --write "**/*.{js,jsx,ts,tsx,json,css,md}"';
    }

    return scripts;
  }

  /**
   * Get project folder structure
   */
  private getProjectStructure(): string[] {
    const structure = ['public/'];

    if (this.options.srcDir) {
      structure.push('src/');
      if (this.options.routerType === 'app') {
        structure.push('src/app/');
        if (this.options.api) {
          structure.push('src/app/api/');
        }
      } else {
        structure.push('src/pages/');
        if (this.options.api) {
          structure.push('src/pages/api/');
        }
      }
      structure.push('src/components/');
      structure.push('src/lib/');
      if (this.options.stateManagement !== 'none') {
        structure.push('src/store/');
      }
      if (this.options.routerType === 'pages') {
        structure.push('src/styles/');
      }
    } else {
      if (this.options.routerType === 'app') {
        structure.push('app/');
        if (this.options.api) {
          structure.push('app/api/');
        }
      } else {
        structure.push('pages/');
        if (this.options.api) {
          structure.push('pages/api/');
        }
        structure.push('styles/');
      }
      structure.push('components/');
      structure.push('lib/');
      if (this.options.stateManagement !== 'none') {
        structure.push('store/');
      }
    }

    return structure.sort();
  }
}
