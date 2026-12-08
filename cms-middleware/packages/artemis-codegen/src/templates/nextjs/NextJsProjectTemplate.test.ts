/**
 * Tests for NextJsProjectTemplate
 */

import { describe, it, expect } from 'vitest';
import { NextJsProjectTemplate } from './NextJsProjectTemplate';

describe('NextJsProjectTemplate', () => {
  describe('Project Generation', () => {
    it('should generate complete Next.js project structure', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        description: 'Test Next.js app',
      });

      const project = template.generate();

      expect(project.files.length).toBeGreaterThan(0);
      expect(project.dependencies).toBeDefined();
      expect(project.devDependencies).toBeDefined();
      expect(project.scripts).toBeDefined();
      expect(project.projectStructure).toBeDefined();
    });

    it('should include all core configuration files', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('package.json');
      expect(filePaths).toContain('next.config.js');
      expect(filePaths).toContain('tsconfig.json');
    });
  });

  describe('App Router Generation', () => {
    it('should generate App Router files by default', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/app/layout.tsx');
      expect(filePaths).toContain('src/app/page.tsx');
      expect(filePaths).toContain('src/app/about/page.tsx');
      expect(filePaths).toContain('src/app/loading.tsx');
      expect(filePaths).toContain('src/app/error.tsx');
      expect(filePaths).toContain('src/app/not-found.tsx');
    });

    it('should include metadata in App Router layout', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
      });

      const project = template.generate();
      const layoutFile = project.files.find(f => f.path === 'src/app/layout.tsx');

      expect(layoutFile?.content).toContain('Metadata');
      expect(layoutFile?.content).toContain('export const metadata');
    });

    it('should generate App Router without src directory', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
        srcDir: false,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('app/layout.tsx');
      expect(filePaths).toContain('app/page.tsx');
      expect(filePaths).not.toContain('src/app/layout.tsx');
    });

    it('should generate App Router API routes', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
        api: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/app/api/hello/route.ts');
    });
  });

  describe('Pages Router Generation', () => {
    it('should generate Pages Router files when specified', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'pages',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/pages/_app.tsx');
      expect(filePaths).toContain('src/pages/_document.tsx');
      expect(filePaths).toContain('src/pages/index.tsx');
      expect(filePaths).toContain('src/pages/about.tsx');
      expect(filePaths).toContain('src/pages/404.tsx');
    });

    it('should include NextPage types in Pages Router', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'pages',
      });

      const project = template.generate();
      const indexFile = project.files.find(f => f.path === 'src/pages/index.tsx');

      expect(indexFile?.content).toContain('NextPage');
    });

    it('should generate Pages Router API routes', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'pages',
        api: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/pages/api/hello.ts');
    });

    it('should generate Pages Router without src directory', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'pages',
        srcDir: false,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('pages/_app.tsx');
      expect(filePaths).toContain('pages/_document.tsx');
      expect(filePaths).not.toContain('src/pages/_app.tsx');
    });
  });

  describe('TypeScript Support', () => {
    it('should generate TypeScript files by default', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('tsconfig.json');
      expect(filePaths).toContain('next-env.d.ts');
      expect(project.devDependencies.typescript).toBeDefined();
    });

    it('should generate JavaScript files when TypeScript is disabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        typescript: false,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('jsconfig.json');
      expect(filePaths).not.toContain('tsconfig.json');
      expect(filePaths).not.toContain('next-env.d.ts');
      expect(project.devDependencies.typescript).toBeUndefined();
    });

    it('should include TypeScript dependencies when enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        typescript: true,
      });

      const project = template.generate();

      expect(project.devDependencies.typescript).toBeDefined();
      expect(project.devDependencies['@types/react']).toBeDefined();
      expect(project.devDependencies['@types/react-dom']).toBeDefined();
      expect(project.devDependencies['@types/node']).toBeDefined();
    });
  });

  describe('Tailwind CSS Integration', () => {
    it('should include Tailwind config when enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        tailwind: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('tailwind.config.ts');
      expect(filePaths).toContain('postcss.config.js');
    });

    it('should include Tailwind dependencies', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        tailwind: true,
      });

      const project = template.generate();

      expect(project.dependencies.clsx).toBeDefined();
      expect(project.dependencies['tailwind-merge']).toBeDefined();
      expect(project.devDependencies.tailwindcss).toBeDefined();
      expect(project.devDependencies.autoprefixer).toBeDefined();
      expect(project.devDependencies.postcss).toBeDefined();
    });

    it('should generate globals.css in App Router', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
        tailwind: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/app/globals.css');
    });

    it('should generate globals.css in Pages Router', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'pages',
        tailwind: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/styles/globals.css');
    });

    it('should include Tailwind directives in global styles', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        tailwind: true,
      });

      const project = template.generate();
      const globalStyles = project.files.find(f => f.path.includes('globals.css'));

      expect(globalStyles?.content).toContain('@tailwind base');
      expect(globalStyles?.content).toContain('@tailwind components');
      expect(globalStyles?.content).toContain('@tailwind utilities');
    });
  });

  describe('API Routes', () => {
    it('should generate App Router API route when enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
        api: true,
      });

      const project = template.generate();
      const apiFile = project.files.find(f => f.path === 'src/app/api/hello/route.ts');

      expect(apiFile).toBeDefined();
      expect(apiFile?.content).toContain('NextResponse');
      expect(apiFile?.content).toContain('GET');
    });

    it('should generate Pages Router API route when enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'pages',
        api: true,
      });

      const project = template.generate();
      const apiFile = project.files.find(f => f.path === 'src/pages/api/hello.ts');

      expect(apiFile).toBeDefined();
      expect(apiFile?.content).toContain('NextApiRequest');
      expect(apiFile?.content).toContain('NextApiResponse');
    });

    it('should not generate API routes when disabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        api: false,
      });

      const project = template.generate();
      const hasApiRoutes = project.files.some(f => f.path.includes('/api/'));

      expect(hasApiRoutes).toBe(false);
    });
  });

  describe('State Management Integration', () => {
    it('should include Zustand store when selected', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        stateManagement: 'zustand',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/store/index.ts');
      expect(project.dependencies.zustand).toBeDefined();

      const storeFile = project.files.find(f => f.path === 'src/store/index.ts');
      expect(storeFile?.content).toContain('create');
      expect(storeFile?.content).toContain('useStore');
    });

    it('should include Redux store when selected', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        stateManagement: 'redux',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/store/index.ts');
      expect(project.dependencies['@reduxjs/toolkit']).toBeDefined();
      expect(project.dependencies['react-redux']).toBeDefined();
    });

    it('should include Jotai atoms when selected', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        stateManagement: 'jotai',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/store/index.ts');
      expect(project.dependencies.jotai).toBeDefined();
    });

    it('should not include store when state management is none', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        stateManagement: 'none',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).not.toContain('src/store/index.ts');
    });
  });

  describe('ESLint and Prettier', () => {
    it('should include ESLint config when enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        eslint: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('.eslintrc.json');
      expect(project.devDependencies.eslint).toBeDefined();
      expect(project.devDependencies['eslint-config-next']).toBeDefined();
      expect(project.scripts.lint).toBeDefined();
    });

    it('should include Prettier config when enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        prettier: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('.prettierrc');
      expect(filePaths).toContain('.prettierignore');
      expect(project.devDependencies.prettier).toBeDefined();
      expect(project.scripts.format).toBeDefined();
    });
  });

  describe('Component Generation', () => {
    it('should generate Button component', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/components/Button.tsx');

      const buttonFile = project.files.find(f => f.path === 'src/components/Button.tsx');
      expect(buttonFile?.content).toContain('function Button');
      expect(buttonFile?.content).toContain('variant');
      expect(buttonFile?.content).toContain('size');
    });

    it('should generate Card component', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/components/Card.tsx');

      const cardFile = project.files.find(f => f.path === 'src/components/Card.tsx');
      expect(cardFile?.content).toContain('function Card');
    });
  });

  describe('Utility Functions', () => {
    it('should generate cn utility for Tailwind', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        tailwind: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/lib/cn.ts');

      const cnFile = project.files.find(f => f.path === 'src/lib/cn.ts');
      expect(cnFile?.content).toContain('clsx');
      expect(cnFile?.content).toContain('twMerge');
    });

    it('should generate utils index file', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/lib/utils.ts');
    });
  });

  describe('Git and Environment', () => {
    it('should include .gitignore when git is enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        git: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('.gitignore');

      const gitignoreFile = project.files.find(f => f.path === '.gitignore');
      expect(gitignoreFile?.content).toContain('node_modules');
      expect(gitignoreFile?.content).toContain('.next');
      expect(gitignoreFile?.content).toContain('.env');
    });

    it('should include environment variable files', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('.env.example');
      expect(filePaths).toContain('.env.local');
    });
  });

  describe('Documentation', () => {
    it('should generate comprehensive README.md', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        description: 'A test Next.js application',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('README.md');

      const readmeFile = project.files.find(f => f.path === 'README.md');
      expect(readmeFile?.content).toContain('my-nextjs-app');
      expect(readmeFile?.content).toContain('A test Next.js application');
      expect(readmeFile?.content).toContain('Getting Started');
      expect(readmeFile?.content).toContain('Deployment');
    });

    it('should list features in README based on options', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
        typescript: true,
        tailwind: true,
        api: true,
        stateManagement: 'zustand',
      });

      const project = template.generate();
      const readmeFile = project.files.find(f => f.path === 'README.md');

      expect(readmeFile?.content).toContain('App Router');
      expect(readmeFile?.content).toContain('TypeScript');
      expect(readmeFile?.content).toContain('Tailwind CSS');
      expect(readmeFile?.content).toContain('API Routes');
      expect(readmeFile?.content).toContain('zustand');
    });
  });

  describe('Package.json Configuration', () => {
    it('should include correct project metadata', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-awesome-nextjs-app',
        description: 'An awesome Next.js app',
        author: 'Jane Doe',
      });

      const project = template.generate();
      const packageJson = project.files.find(f => f.path === 'package.json');
      const pkg = JSON.parse(packageJson?.content || '{}');

      expect(pkg.name).toBe('my-awesome-nextjs-app');
      expect(pkg.description).toBe('An awesome Next.js app');
      expect(pkg.author).toBe('Jane Doe');
      expect(pkg.private).toBe(true);
    });

    it('should include all required scripts', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();

      expect(project.scripts.dev).toBe('next dev');
      expect(project.scripts.build).toBe('next build');
      expect(project.scripts.start).toBe('next start');
    });

    it('should include Next.js dependencies', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
      });

      const project = template.generate();

      expect(project.dependencies.next).toBeDefined();
      expect(project.dependencies.react).toBeDefined();
      expect(project.dependencies['react-dom']).toBeDefined();
    });
  });

  describe('UI Library Integration', () => {
    it('should include shadcn/ui dependencies when selected', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        ui: 'shadcn',
      });

      const project = template.generate();

      expect(project.dependencies['@radix-ui/react-slot']).toBeDefined();
      expect(project.dependencies['class-variance-authority']).toBeDefined();
    });

    it('should include MUI dependencies when selected', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        ui: 'mui',
      });

      const project = template.generate();

      expect(project.dependencies['@mui/material']).toBeDefined();
      expect(project.dependencies['@emotion/react']).toBeDefined();
      expect(project.dependencies['@emotion/styled']).toBeDefined();
    });

    it('should include Ant Design dependencies when selected', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        ui: 'antd',
      });

      const project = template.generate();

      expect(project.dependencies.antd).toBeDefined();
    });
  });

  describe('Project Structure', () => {
    it('should return correct folder structure for App Router with src', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
        srcDir: true,
      });

      const project = template.generate();

      expect(project.projectStructure).toContain('src/');
      expect(project.projectStructure).toContain('src/app/');
      expect(project.projectStructure).toContain('src/components/');
      expect(project.projectStructure).toContain('src/lib/');
      expect(project.projectStructure).toContain('public/');
    });

    it('should return correct folder structure for Pages Router with src', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'pages',
        srcDir: true,
      });

      const project = template.generate();

      expect(project.projectStructure).toContain('src/');
      expect(project.projectStructure).toContain('src/pages/');
      expect(project.projectStructure).toContain('src/components/');
      expect(project.projectStructure).toContain('src/styles/');
    });

    it('should return correct folder structure without src directory', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
        srcDir: false,
      });

      const project = template.generate();

      expect(project.projectStructure).toContain('app/');
      expect(project.projectStructure).toContain('components/');
      expect(project.projectStructure).toContain('lib/');
      expect(project.projectStructure).not.toContain('src/');
    });

    it('should include API folder when API routes are enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        routerType: 'app',
        api: true,
      });

      const project = template.generate();

      expect(project.projectStructure).toContain('src/app/api/');
    });

    it('should include store folder when state management is enabled', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'my-nextjs-app',
        stateManagement: 'zustand',
      });

      const project = template.generate();

      expect(project.projectStructure).toContain('src/store/');
    });
  });

  describe('Complete Project Generation', () => {
    it('should generate full-featured Next.js App Router project', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'full-featured-nextjs-app',
        description: 'A complete Next.js application',
        author: 'Artemis Team',
        routerType: 'app',
        typescript: true,
        tailwind: true,
        eslint: true,
        prettier: true,
        srcDir: true,
        api: true,
        stateManagement: 'zustand',
        ui: 'shadcn',
        git: true,
      });

      const project = template.generate();

      // Verify comprehensive file generation
      expect(project.files.length).toBeGreaterThan(15);

      // Verify all dependencies are included
      expect(Object.keys(project.dependencies).length).toBeGreaterThan(5);
      expect(Object.keys(project.devDependencies).length).toBeGreaterThan(5);

      // Verify all scripts are included
      expect(Object.keys(project.scripts).length).toBeGreaterThan(3);

      // Verify project structure
      expect(project.projectStructure.length).toBeGreaterThan(5);
    });

    it('should generate full-featured Next.js Pages Router project', () => {
      const template = new NextJsProjectTemplate({
        projectName: 'full-featured-pages-app',
        description: 'A complete Next.js Pages Router application',
        routerType: 'pages',
        typescript: true,
        tailwind: true,
        api: true,
        stateManagement: 'redux',
      });

      const project = template.generate();

      // Verify Pages Router specific files
      const filePaths = project.files.map(f => f.path);
      expect(filePaths).toContain('src/pages/_app.tsx');
      expect(filePaths).toContain('src/pages/_document.tsx');
      expect(filePaths).toContain('src/pages/index.tsx');

      // Verify Redux integration
      expect(project.dependencies['@reduxjs/toolkit']).toBeDefined();
      expect(project.dependencies['react-redux']).toBeDefined();
    });
  });
});
