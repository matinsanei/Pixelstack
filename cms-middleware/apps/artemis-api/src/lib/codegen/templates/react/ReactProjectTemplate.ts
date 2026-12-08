/**
 * React Project Template Generator
 * Generates complete React projects with Vite, TypeScript, Tailwind CSS, ESLint, and more
 * 
 * Features:
 * - Vite + React + TypeScript setup
 * - Tailwind CSS with PostCSS
 * - ESLint + Prettier configuration
 * - React Router v6
 * - Folder structure (src, components, pages, hooks, utils, assets)
 * - Environment variables (.env)
 * - Git ignore configuration
 * - README.md with setup instructions
 * - Package.json with all dependencies and scripts
 */

export interface ReactProjectTemplateOptions {
  projectName: string;
  description?: string;
  author?: string;
  typescript?: boolean; // Default: true
  tailwind?: boolean; // Default: true
  router?: boolean; // React Router v6, Default: true
  eslint?: boolean; // Default: true
  prettier?: boolean; // Default: true
  stateManagement?: 'zustand' | 'redux' | 'jotai' | 'none'; // Default: 'zustand'
  testing?: 'vitest' | 'jest' | 'none'; // Default: 'vitest'
  ui?: 'shadcn' | 'mui' | 'antd' | 'none'; // Default: 'none'
  git?: boolean; // Initialize git repo, Default: true
}

export interface GeneratedProjectFile {
  path: string;
  content: string;
  description: string;
}

export interface GeneratedReactProject {
  files: GeneratedProjectFile[];
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  scripts: Record<string, string>;
  projectStructure: string[];
}

export class ReactProjectTemplate {
  private options: Required<ReactProjectTemplateOptions>;

  constructor(options: ReactProjectTemplateOptions) {
    this.options = {
      projectName: options.projectName,
      description: options.description || `A React project built with Artemis`,
      author: options.author || '',
      typescript: options.typescript ?? true,
      tailwind: options.tailwind ?? true,
      router: options.router ?? true,
      eslint: options.eslint ?? true,
      prettier: options.prettier ?? true,
      stateManagement: options.stateManagement || 'zustand',
      testing: options.testing || 'vitest',
      ui: options.ui || 'none',
      git: options.git ?? true,
    };
  }

  /**
   * Generate complete React project structure with all files
   */
  generate(): GeneratedReactProject {
    const files: GeneratedProjectFile[] = [];

    // Core configuration files
    files.push(this.generatePackageJson());
    files.push(this.generateViteConfig());
    files.push(this.generateTsConfig());
    files.push(this.generateIndexHtml());
    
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

    // Source files
    files.push(this.generateMainTsx());
    files.push(this.generateAppTsx());
    files.push(this.generateViteEnvDts());

    // Router setup
    if (this.options.router) {
      files.push(this.generateRouterConfig());
      files.push(this.generateHomePage());
      files.push(this.generateAboutPage());
      files.push(this.generateNotFoundPage());
    }

    // State management
    if (this.options.stateManagement !== 'none') {
      files.push(this.generateStoreExample());
    }

    // Testing setup
    if (this.options.testing !== 'none') {
      files.push(this.generateTestSetup());
      files.push(this.generateExampleTest());
    }

    // Utility files
    files.push(this.generateUtilsIndex());
    files.push(this.generateCnUtil());

    // Component examples
    files.push(this.generateButtonComponent());
    files.push(this.generateLayoutComponent());

    // Git & Environment
    if (this.options.git) {
      files.push(this.generateGitignore());
    }
    files.push(this.generateEnvExample());

    // Documentation
    files.push(this.generateReadme());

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
  private generatePackageJson(): GeneratedProjectFile {
    const pkg = {
      name: this.options.projectName,
      private: true,
      version: '0.1.0',
      type: 'module',
      description: this.options.description,
      author: this.options.author,
      scripts: this.getScripts(),
      dependencies: this.getDependencies(),
      devDependencies: this.getDevDependencies(),
    };

    return {
      path: 'package.json',
      content: JSON.stringify(pkg, null, 2),
      description: 'Package configuration with dependencies and scripts',
    };
  }

  /**
   * Generate vite.config.ts
   */
  private generateViteConfig(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    const content = `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
})
`;

    return {
      path: `vite.config.${ext}`,
      content,
      description: 'Vite configuration with React plugin and path aliases',
    };
  }

  /**
   * Generate tsconfig.json
   */
  private generateTsConfig(): GeneratedProjectFile {
    if (!this.options.typescript) {
      return {
        path: 'jsconfig.json',
        content: JSON.stringify(
          {
            compilerOptions: {
              target: 'ES2020',
              module: 'ESNext',
              lib: ['ES2020', 'DOM', 'DOM.Iterable'],
              skipLibCheck: true,
              esModuleInterop: true,
              allowSyntheticDefaultImports: true,
              strict: false,
              forceConsistentCasingInFileNames: true,
              moduleResolution: 'bundler',
              resolveJsonModule: true,
              isolatedModules: true,
              noEmit: true,
              jsx: 'react-jsx',
              baseUrl: '.',
              paths: {
                '@/*': ['./src/*'],
              },
            },
            include: ['src'],
          },
          null,
          2
        ),
        description: 'JavaScript configuration for path aliases and compiler options',
      };
    }

    const config = {
      compilerOptions: {
        target: 'ES2020',
        useDefineForClassFields: true,
        lib: ['ES2020', 'DOM', 'DOM.Iterable'],
        module: 'ESNext',
        skipLibCheck: true,

        /* Bundler mode */
        moduleResolution: 'bundler',
        allowImportingTsExtensions: true,
        resolveJsonModule: true,
        isolatedModules: true,
        noEmit: true,
        jsx: 'react-jsx',

        /* Linting */
        strict: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        noFallthroughCasesInSwitch: true,

        /* Path aliases */
        baseUrl: '.',
        paths: {
          '@/*': ['./src/*'],
        },
      },
      include: ['src'],
      references: [{ path: './tsconfig.node.json' }],
    };

    return {
      path: 'tsconfig.json',
      content: JSON.stringify(config, null, 2),
      description: 'TypeScript configuration with strict mode and path aliases',
    };
  }

  /**
   * Generate index.html
   */
  private generateIndexHtml(): GeneratedProjectFile {
    const content = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${this.options.description}" />
    <title>${this.options.projectName}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.${this.options.typescript ? 'tsx' : 'jsx'}"></script>
  </body>
</html>
`;

    return {
      path: 'index.html',
      content,
      description: 'HTML entry point for the application',
    };
  }

  /**
   * Generate main.tsx/jsx
   */
  private generateMainTsx(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const imports = ["import React from 'react'", "import ReactDOM from 'react-dom/client'"];

    if (this.options.router) {
      imports.push("import { BrowserRouter } from 'react-router-dom'");
    }

    imports.push("import App from './App'");

    if (this.options.tailwind) {
      imports.push("import './styles/index.css'");
    }

    const appWrapper = this.options.router
      ? `  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>`
      : `  <React.StrictMode>
    <App />
  </React.StrictMode>`;

    const content = `${imports.join('\n')}

ReactDOM.createRoot(document.getElementById('root')${this.options.typescript ? '!' : ''}).render(
${appWrapper},
)
`;

    return {
      path: `src/main.${ext}`,
      content,
      description: 'Application entry point with React DOM rendering',
    };
  }

  /**
   * Generate App.tsx/jsx
   */
  private generateAppTsx(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    let imports = [];
    let content = '';

    if (this.options.router) {
      imports.push("import { Routes, Route } from 'react-router-dom'");
      imports.push("import Layout from './components/Layout'");
      imports.push("import Home from './pages/Home'");
      imports.push("import About from './pages/About'");
      imports.push("import NotFound from './pages/NotFound'");

      content = `${imports.join('\n')}

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  )
}

export default App
`;
    } else {
      imports.push("import Layout from './components/Layout'");

      content = `${imports.join('\n')}

function App() {
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold mb-4">Welcome to ${this.options.projectName}</h1>
        <p className="text-lg text-gray-600">
          Start building your amazing React application!
        </p>
      </div>
    </Layout>
  )
}

export default App
`;
    }

    return {
      path: `src/App.${ext}`,
      content,
      description: 'Main application component with routing setup',
    };
  }

  /**
   * Generate Tailwind config
   */
  private generateTailwindConfig(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    const content = `/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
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
  private generatePostCssConfig(): GeneratedProjectFile {
    const content = `export default {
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
  private generateGlobalStyles(): GeneratedProjectFile {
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
      path: 'src/styles/index.css',
      content,
      description: 'Global styles with Tailwind directives and CSS variables',
    };
  }

  /**
   * Generate ESLint config
   */
  private generateEslintConfig(): GeneratedProjectFile {
    const content = `export default {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'plugin:react-hooks/recommended',
    ${this.options.typescript ? "'plugin:@typescript-eslint/recommended'," : ''}
  ],
  ignorePatterns: ['dist', '.eslintrc.cjs'],
  parser: ${this.options.typescript ? "'@typescript-eslint/parser'" : "'@babel/eslint-parser'"},
  plugins: ['react-refresh'${this.options.typescript ? ", '@typescript-eslint'" : ''}],
  rules: {
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
    ${this.options.typescript ? "'@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }]," : "'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],"}
  },
  settings: {
    react: {
      version: 'detect',
    },
  },
}
`;

    return {
      path: 'eslint.config.js',
      content,
      description: 'ESLint configuration for React and TypeScript',
    };
  }

  /**
   * Generate Prettier config
   */
  private generatePrettierConfig(): GeneratedProjectFile {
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
  private generatePrettierIgnore(): GeneratedProjectFile {
    const content = `dist
node_modules
.git
*.lock
package-lock.json
pnpm-lock.yaml
`;

    return {
      path: '.prettierignore',
      content,
      description: 'Files to ignore for Prettier formatting',
    };
  }

  /**
   * Generate vite-env.d.ts
   */
  private generateViteEnvDts(): GeneratedProjectFile {
    if (!this.options.typescript) {
      return {
        path: '',
        content: '',
        description: '',
      };
    }

    const content = `/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string
  // Add more env variables here
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
`;

    return {
      path: 'src/vite-env.d.ts',
      content,
      description: 'TypeScript declarations for Vite environment variables',
    };
  }

  /**
   * Generate router configuration
   */
  private generateRouterConfig(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const content = `import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import About from './pages/About'
import NotFound from './pages/NotFound'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
`;

    return {
      path: `src/routes.${ext}`,
      content,
      description: 'React Router routes configuration',
    };
  }

  /**
   * Generate Home page
   */
  private generateHomePage(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const content = `import { Link } from 'react-router-dom'
import Button from '../components/Button'

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center">
      <h1 className="text-5xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
        Welcome to ${this.options.projectName}
      </h1>
      <p className="text-xl text-gray-600 dark:text-gray-400 mb-8 max-w-2xl text-center">
        A modern React application built with Vite${this.options.typescript ? ', TypeScript' : ''}${this.options.tailwind ? ', and Tailwind CSS' : ''}
      </p>
      <div className="flex gap-4">
        <Link to="/about">
          <Button>Learn More</Button>
        </Link>
        <Button variant="outline">
          Get Started
        </Button>
      </div>
    </div>
  )
}
`;

    return {
      path: `src/pages/Home.${ext}`,
      content,
      description: 'Home page component',
    };
  }

  /**
   * Generate About page
   */
  private generateAboutPage(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const content = `export default function About() {
  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold mb-6">About ${this.options.projectName}</h1>
      <div className="prose dark:prose-invert max-w-none">
        <p className="text-lg text-gray-600 dark:text-gray-400">
          ${this.options.description}
        </p>
        <h2 className="text-2xl font-semibold mt-8 mb-4">Features</h2>
        <ul className="list-disc list-inside space-y-2">
          <li>⚡️ Vite for lightning-fast development</li>
          <li>⚛️ React 18 with modern hooks</li>
          ${this.options.typescript ? '<li>🔷 TypeScript for type safety</li>' : ''}
          ${this.options.tailwind ? '<li>🎨 Tailwind CSS for styling</li>' : ''}
          ${this.options.router ? '<li>🛣️ React Router for navigation</li>' : ''}
          ${this.options.stateManagement !== 'none' ? `<li>📦 ${this.options.stateManagement} for state management</li>` : ''}
          ${this.options.testing !== 'none' ? `<li>🧪 ${this.options.testing} for testing</li>` : ''}
        </ul>
      </div>
    </div>
  )
}
`;

    return {
      path: `src/pages/About.${ext}`,
      content,
      description: 'About page component',
    };
  }

  /**
   * Generate 404 NotFound page
   */
  private generateNotFoundPage(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const content = `import { Link } from 'react-router-dom'
import Button from '../components/Button'

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center">
      <h1 className="text-9xl font-bold text-gray-300 dark:text-gray-700">404</h1>
      <p className="text-2xl text-gray-600 dark:text-gray-400 mb-8">
        Page not found
      </p>
      <Link to="/">
        <Button>Go back home</Button>
      </Link>
    </div>
  )
}
`;

    return {
      path: `src/pages/NotFound.${ext}`,
      content,
      description: '404 Not Found page component',
    };
  }

  /**
   * Generate store example based on state management choice
   */
  private generateStoreExample(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'ts' : 'js';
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
export const incrementAtom = atom(
  (get) => get(countAtom),
  (_get, set) => set(countAtom, (c) => c + 1)
)
export const decrementAtom = atom(
  (get) => get(countAtom),
  (_get, set) => set(countAtom, (c) => c - 1)
)
export const resetAtom = atom(
  (get) => get(countAtom),
  (_get, set) => set(countAtom, 0)
)
`;
        break;
    }

    return {
      path: `src/store/index.${ext}`,
      content,
      description: `${this.options.stateManagement} store configuration example`,
    };
  }

  /**
   * Generate test setup
   */
  private generateTestSetup(): GeneratedProjectFile {
    if (this.options.testing === 'vitest') {
      const content = `import { expect, afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import matchers from '@testing-library/jest-dom/matchers'

expect.extend(matchers)

afterEach(() => {
  cleanup()
})
`;

      return {
        path: 'src/test/setup.ts',
        content,
        description: 'Vitest test setup with React Testing Library',
      };
    }

    return {
      path: '',
      content: '',
      description: '',
    };
  }

  /**
   * Generate example test
   */
  private generateExampleTest(): GeneratedProjectFile {
    if (this.options.testing === 'none') {
      return {
        path: '',
        content: '',
        description: '',
      };
    }

    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const content = `import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Button from '../components/Button'

describe('Button', () => {
  it('renders button with text', () => {
    render(<Button>Click me</Button>)
    expect(screen.getByText('Click me')).toBeInTheDocument()
  })

  it('calls onClick handler when clicked', async () => {
    const handleClick = vi.fn()
    render(<Button onClick={handleClick}>Click me</Button>)
    
    await userEvent.click(screen.getByText('Click me'))
    expect(handleClick).toHaveBeenCalledOnce()
  })
})
`;

    return {
      path: `src/components/__tests__/Button.test.${ext}`,
      content,
      description: 'Example test for Button component',
    };
  }

  /**
   * Generate utils index
   */
  private generateUtilsIndex(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    const content = `export { cn } from './cn'
`;

    return {
      path: `src/utils/index.${ext}`,
      content,
      description: 'Utility functions index',
    };
  }

  /**
   * Generate cn utility (classnames helper)
   */
  private generateCnUtil(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'ts' : 'js';
    const content = `import { clsx${this.options.typescript ? ', type ClassValue' : ''} } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs${this.options.typescript ? ': ClassValue[]' : ''}) {
  return twMerge(clsx(inputs))
}
`;

    return {
      path: `src/utils/cn.${ext}`,
      content,
      description: 'Utility function for merging Tailwind CSS classes',
    };
  }

  /**
   * Generate Button component
   */
  private generateButtonComponent(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const typeAnnotations = this.options.typescript
      ? `: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}`
      : '';

    const content = `import { cn } from '../utils/cn'

${this.options.typescript ? `interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}

` : ''}export default function Button({
  className,
  variant = 'default',
  size = 'md',
  children,
  ...props
}${typeAnnotations}) {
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
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      {...props}
    >
      {children}
    </button>
  )
}
`;

    return {
      path: `src/components/Button.${ext}`,
      content,
      description: 'Reusable Button component with variants',
    };
  }

  /**
   * Generate Layout component
   */
  private generateLayoutComponent(): GeneratedProjectFile {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const typeAnnotations = this.options.typescript ? `: { children: React.ReactNode }` : '';

    const navContent = this.options.router
      ? `      <nav>
        <ul className="flex gap-6">
          <li>
            <Link to="/" className="hover:text-blue-600 transition-colors">
              Home
            </Link>
          </li>
          <li>
            <Link to="/about" className="hover:text-blue-600 transition-colors">
              About
            </Link>
          </li>
        </ul>
      </nav>`
      : `      <nav>
        <p className="text-gray-600">Navigation goes here</p>
      </nav>`;

    const imports = this.options.router ? "import { Link } from 'react-router-dom'\n\n" : '';

    const content = `${imports}export default function Layout({ children }${typeAnnotations}) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">${this.options.projectName}</h1>
${navContent}
        </div>
      </header>
      
      <main className="flex-1">
        {children}
      </main>
      
      <footer className="border-t">
        <div className="container mx-auto px-4 py-6 text-center text-gray-600">
          © {new Date().getFullYear()} ${this.options.projectName}. Built with ❤️ using Artemis.
        </div>
      </footer>
    </div>
  )
}
`;

    return {
      path: `src/components/Layout.${ext}`,
      content,
      description: 'Layout component with header and footer',
    };
  }

  /**
   * Generate .gitignore
   */
  private generateGitignore(): GeneratedProjectFile {
    const content = `# Logs
logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*
lerna-debug.log*

node_modules
dist
dist-ssr
*.local

# Editor directories and files
.vscode/*
!.vscode/extensions.json
.idea
.DS_Store
*.suo
*.ntvs*
*.njsproj
*.sln
*.sw?

# Environment variables
.env
.env.local
.env.production

# Testing
coverage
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
  private generateEnvExample(): GeneratedProjectFile {
    const content = `# Application
VITE_APP_TITLE=${this.options.projectName}

# API (example)
# VITE_API_URL=http://localhost:3000/api

# Add your environment variables here
`;

    return {
      path: '.env.example',
      content,
      description: 'Example environment variables file',
    };
  }

  /**
   * Generate README.md
   */
  private generateReadme(): GeneratedProjectFile {
    const packageManager = 'pnpm'; // Can be made configurable

    const content = `# ${this.options.projectName}

${this.options.description}

## 🚀 Features

- ⚡️ **Vite** - Lightning-fast development server
- ⚛️ **React 18** - Modern React with Hooks
${this.options.typescript ? '- 🔷 **TypeScript** - Type-safe code\n' : ''}${this.options.tailwind ? '- 🎨 **Tailwind CSS** - Utility-first CSS framework\n' : ''}${this.options.router ? '- 🛣️ **React Router v6** - Client-side routing\n' : ''}${this.options.stateManagement !== 'none' ? `- 📦 **${this.options.stateManagement}** - State management\n` : ''}${this.options.testing !== 'none' ? `- 🧪 **${this.options.testing}** - Unit and integration testing\n` : ''}${this.options.eslint ? '- 📏 **ESLint** - Code linting\n' : ''}${this.options.prettier ? '- 💅 **Prettier** - Code formatting\n' : ''}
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

# Preview production build
${packageManager} preview
\`\`\`

## 🏗️ Project Structure

\`\`\`
${this.options.projectName}/
├── src/
│   ├── components/      # Reusable UI components
│   ├── pages/           # Page components
│   ├── hooks/           # Custom React hooks
│   ├── utils/           # Utility functions
│   ├── styles/          # Global styles
${this.options.stateManagement !== 'none' ? '│   ├── store/           # State management\n' : ''}│   ├── App.${this.options.typescript ? 'tsx' : 'jsx'}           # Main App component
│   └── main.${this.options.typescript ? 'tsx' : 'jsx'}          # Application entry
├── public/              # Static assets
└── index.html           # HTML template
\`\`\`

## 🛠️ Available Scripts

- \`${packageManager} dev\` - Start development server
- \`${packageManager} build\` - Build for production
- \`${packageManager} preview\` - Preview production build
${this.options.testing !== 'none' ? `- \`${packageManager} test\` - Run tests\n` : ''}${this.options.eslint ? `- \`${packageManager} lint\` - Lint code\n` : ''}${this.options.prettier ? `- \`${packageManager} format\` - Format code with Prettier\n` : ''}
## 📝 Environment Variables

Copy \`.env.example\` to \`.env.local\` and update the values:

\`\`\`bash
cp .env.example .env.local
\`\`\`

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
      react: '^18.2.0',
      'react-dom': '^18.2.0',
    };

    if (this.options.router) {
      deps['react-router-dom'] = '^6.20.0';
    }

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
    const devDeps: Record<string, string> = {
      '@vitejs/plugin-react': '^4.2.1',
      vite: '^5.0.8',
    };

    if (this.options.typescript) {
      devDeps.typescript = '^5.3.3';
      devDeps['@types/react'] = '^18.2.43';
      devDeps['@types/react-dom'] = '^18.2.17';
    }

    if (this.options.tailwind) {
      devDeps.tailwindcss = '^3.4.0';
      devDeps.autoprefixer = '^10.4.16';
      devDeps.postcss = '^8.4.32';
    }

    if (this.options.eslint) {
      devDeps.eslint = '^8.55.0';
      devDeps['eslint-plugin-react'] = '^7.33.2';
      devDeps['eslint-plugin-react-hooks'] = '^4.6.0';
      devDeps['eslint-plugin-react-refresh'] = '^0.4.5';

      if (this.options.typescript) {
        devDeps['@typescript-eslint/eslint-plugin'] = '^6.14.0';
        devDeps['@typescript-eslint/parser'] = '^6.14.0';
      }
    }

    if (this.options.prettier) {
      devDeps.prettier = '^3.1.1';
    }

    if (this.options.testing === 'vitest') {
      devDeps.vitest = '^1.0.4';
      devDeps['@testing-library/react'] = '^14.1.2';
      devDeps['@testing-library/jest-dom'] = '^6.1.5';
      devDeps['@testing-library/user-event'] = '^14.5.1';
      devDeps['jsdom'] = '^23.0.1';
    }

    return devDeps;
  }

  /**
   * Get npm scripts
   */
  private getScripts(): Record<string, string> {
    const scripts: Record<string, string> = {
      dev: 'vite',
      build: this.options.typescript ? 'tsc && vite build' : 'vite build',
      preview: 'vite preview',
    };

    if (this.options.eslint) {
      scripts.lint = 'eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0';
    }

    if (this.options.prettier) {
      scripts.format = 'prettier --write "src/**/*.{js,jsx,ts,tsx,json,css,md}"';
    }

    if (this.options.testing === 'vitest') {
      scripts.test = 'vitest';
      scripts['test:run'] = 'vitest run';
      scripts['test:ui'] = 'vitest --ui';
      scripts['test:coverage'] = 'vitest --coverage';
    }

    return scripts;
  }

  /**
   * Get project folder structure
   */
  private getProjectStructure(): string[] {
    const structure = [
      'src/',
      'src/components/',
      'src/pages/',
      'src/hooks/',
      'src/utils/',
      'src/styles/',
      'src/assets/',
      'public/',
    ];

    if (this.options.stateManagement !== 'none') {
      structure.push('src/store/');
    }

    if (this.options.testing !== 'none') {
      structure.push('src/test/');
      structure.push('src/components/__tests__/');
    }

    return structure.sort();
  }
}
