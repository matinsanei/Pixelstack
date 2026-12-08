/**
 * Tests for ReactProjectTemplate
 */

import { describe, it, expect } from 'vitest';
import { ReactProjectTemplate } from './ReactProjectTemplate';

describe('ReactProjectTemplate', () => {
  describe('Project Generation', () => {
    it('should generate complete React project structure', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        description: 'Test React app',
      });

      const project = template.generate();

      expect(project.files.length).toBeGreaterThan(0);
      expect(project.dependencies).toBeDefined();
      expect(project.devDependencies).toBeDefined();
      expect(project.scripts).toBeDefined();
      expect(project.projectStructure).toBeDefined();
    });

    it('should include all core configuration files', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('package.json');
      expect(filePaths).toContain('vite.config.ts');
      expect(filePaths).toContain('tsconfig.json');
      expect(filePaths).toContain('index.html');
    });

    it('should generate source files correctly', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/main.tsx');
      expect(filePaths).toContain('src/App.tsx');
      expect(filePaths).toContain('src/vite-env.d.ts');
    });
  });

  describe('TypeScript Support', () => {
    it('should generate TypeScript files by default', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/main.tsx');
      expect(filePaths).toContain('src/App.tsx');
      expect(filePaths).toContain('tsconfig.json');
      expect(filePaths).toContain('src/vite-env.d.ts');
    });

    it('should generate JavaScript files when TypeScript is disabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        typescript: false,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/main.jsx');
      expect(filePaths).toContain('src/App.jsx');
      expect(filePaths).toContain('jsconfig.json');
      expect(filePaths).not.toContain('tsconfig.json');
      expect(filePaths).not.toContain('src/vite-env.d.ts');
    });

    it('should include TypeScript dependencies when enabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        typescript: true,
      });

      const project = template.generate();

      expect(project.devDependencies.typescript).toBeDefined();
      expect(project.devDependencies['@types/react']).toBeDefined();
      expect(project.devDependencies['@types/react-dom']).toBeDefined();
    });
  });

  describe('Tailwind CSS Integration', () => {
    it('should include Tailwind config when enabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        tailwind: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('tailwind.config.ts');
      expect(filePaths).toContain('postcss.config.js');
      expect(filePaths).toContain('src/styles/index.css');
    });

    it('should include Tailwind dependencies', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        tailwind: true,
      });

      const project = template.generate();

      expect(project.dependencies.clsx).toBeDefined();
      expect(project.dependencies['tailwind-merge']).toBeDefined();
      expect(project.devDependencies.tailwindcss).toBeDefined();
      expect(project.devDependencies.autoprefixer).toBeDefined();
      expect(project.devDependencies.postcss).toBeDefined();
    });

    it('should include Tailwind directives in global styles', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        tailwind: true,
      });

      const project = template.generate();
      const globalStyles = project.files.find(f => f.path === 'src/styles/index.css');

      expect(globalStyles).toBeDefined();
      expect(globalStyles?.content).toContain('@tailwind base');
      expect(globalStyles?.content).toContain('@tailwind components');
      expect(globalStyles?.content).toContain('@tailwind utilities');
    });

    it('should not include Tailwind files when disabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        tailwind: false,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).not.toContain('tailwind.config.ts');
      expect(filePaths).not.toContain('postcss.config.js');
    });
  });

  describe('React Router Integration', () => {
    it('should include router files when enabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        router: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/routes.tsx');
      expect(filePaths).toContain('src/pages/Home.tsx');
      expect(filePaths).toContain('src/pages/About.tsx');
      expect(filePaths).toContain('src/pages/NotFound.tsx');
    });

    it('should include react-router-dom dependency', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        router: true,
      });

      const project = template.generate();

      expect(project.dependencies['react-router-dom']).toBeDefined();
    });

    it('should wrap App with BrowserRouter in main.tsx', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        router: true,
      });

      const project = template.generate();
      const mainFile = project.files.find(f => f.path === 'src/main.tsx');

      expect(mainFile?.content).toContain('BrowserRouter');
    });

    it('should generate routes in App.tsx', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        router: true,
      });

      const project = template.generate();
      const appFile = project.files.find(f => f.path === 'src/App.tsx');

      expect(appFile?.content).toContain('Routes');
      expect(appFile?.content).toContain('Route');
    });
  });

  describe('State Management Integration', () => {
    it('should include Zustand store when selected', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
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
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        stateManagement: 'redux',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/store/index.ts');
      expect(project.dependencies['@reduxjs/toolkit']).toBeDefined();
      expect(project.dependencies['react-redux']).toBeDefined();

      const storeFile = project.files.find(f => f.path === 'src/store/index.ts');
      expect(storeFile?.content).toContain('configureStore');
      expect(storeFile?.content).toContain('createSlice');
    });

    it('should include Jotai atoms when selected', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        stateManagement: 'jotai',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/store/index.ts');
      expect(project.dependencies.jotai).toBeDefined();

      const storeFile = project.files.find(f => f.path === 'src/store/index.ts');
      expect(storeFile?.content).toContain('atom');
    });

    it('should not include store when state management is none', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        stateManagement: 'none',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).not.toContain('src/store/index.ts');
    });
  });

  describe('Testing Integration', () => {
    it('should include Vitest setup when selected', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        testing: 'vitest',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/test/setup.ts');
      expect(filePaths).toContain('src/components/__tests__/Button.test.tsx');
    });

    it('should include Vitest dependencies', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        testing: 'vitest',
      });

      const project = template.generate();

      expect(project.devDependencies.vitest).toBeDefined();
      expect(project.devDependencies['@testing-library/react']).toBeDefined();
      expect(project.devDependencies['@testing-library/jest-dom']).toBeDefined();
      expect(project.devDependencies.jsdom).toBeDefined();
    });

    it('should include test scripts', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        testing: 'vitest',
      });

      const project = template.generate();

      expect(project.scripts.test).toBeDefined();
      expect(project.scripts['test:run']).toBeDefined();
      expect(project.scripts['test:ui']).toBeDefined();
      expect(project.scripts['test:coverage']).toBeDefined();
    });

    it('should not include test files when testing is none', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        testing: 'none',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).not.toContain('src/test/setup.ts');
      expect(filePaths).not.toContain('src/components/__tests__/Button.test.tsx');
    });
  });

  describe('ESLint and Prettier', () => {
    it('should include ESLint config when enabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        eslint: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('eslint.config.js');
      expect(project.devDependencies.eslint).toBeDefined();
      expect(project.scripts.lint).toBeDefined();
    });

    it('should include Prettier config when enabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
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
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/components/Button.tsx');

      const buttonFile = project.files.find(f => f.path === 'src/components/Button.tsx');
      expect(buttonFile?.content).toContain('function Button');
      expect(buttonFile?.content).toContain('variant');
      expect(buttonFile?.content).toContain('size');
    });

    it('should generate Layout component', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/components/Layout.tsx');

      const layoutFile = project.files.find(f => f.path === 'src/components/Layout.tsx');
      expect(layoutFile?.content).toContain('function Layout');
      expect(layoutFile?.content).toContain('header');
      expect(layoutFile?.content).toContain('footer');
    });
  });

  describe('Utility Functions', () => {
    it('should generate cn utility for Tailwind', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        tailwind: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/utils/cn.ts');

      const cnFile = project.files.find(f => f.path === 'src/utils/cn.ts');
      expect(cnFile?.content).toContain('clsx');
      expect(cnFile?.content).toContain('twMerge');
    });

    it('should generate utils index file', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('src/utils/index.ts');
    });
  });

  describe('Git and Environment', () => {
    it('should include .gitignore when git is enabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        git: true,
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('.gitignore');

      const gitignoreFile = project.files.find(f => f.path === '.gitignore');
      expect(gitignoreFile?.content).toContain('node_modules');
      expect(gitignoreFile?.content).toContain('dist');
      expect(gitignoreFile?.content).toContain('.env');
    });

    it('should include .env.example', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('.env.example');

      const envFile = project.files.find(f => f.path === '.env.example');
      expect(envFile?.content).toContain('VITE_APP_TITLE');
    });
  });

  describe('Documentation', () => {
    it('should generate comprehensive README.md', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        description: 'A test React application',
      });

      const project = template.generate();
      const filePaths = project.files.map(f => f.path);

      expect(filePaths).toContain('README.md');

      const readmeFile = project.files.find(f => f.path === 'README.md');
      expect(readmeFile?.content).toContain('my-react-app');
      expect(readmeFile?.content).toContain('A test React application');
      expect(readmeFile?.content).toContain('Getting Started');
      expect(readmeFile?.content).toContain('Project Structure');
    });

    it('should list features in README based on options', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        typescript: true,
        tailwind: true,
        router: true,
        stateManagement: 'zustand',
        testing: 'vitest',
      });

      const project = template.generate();
      const readmeFile = project.files.find(f => f.path === 'README.md');

      expect(readmeFile?.content).toContain('TypeScript');
      expect(readmeFile?.content).toContain('Tailwind CSS');
      expect(readmeFile?.content).toContain('React Router');
      expect(readmeFile?.content).toContain('zustand');
      expect(readmeFile?.content).toContain('vitest');
    });
  });

  describe('Package.json Configuration', () => {
    it('should include correct project metadata', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-awesome-app',
        description: 'An awesome React app',
        author: 'John Doe',
      });

      const project = template.generate();
      const packageJson = project.files.find(f => f.path === 'package.json');
      const pkg = JSON.parse(packageJson?.content || '{}');

      expect(pkg.name).toBe('my-awesome-app');
      expect(pkg.description).toBe('An awesome React app');
      expect(pkg.author).toBe('John Doe');
      expect(pkg.private).toBe(true);
      expect(pkg.type).toBe('module');
    });

    it('should include all required scripts', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();

      expect(project.scripts.dev).toBeDefined();
      expect(project.scripts.build).toBeDefined();
      expect(project.scripts.preview).toBeDefined();
    });
  });

  describe('UI Library Integration', () => {
    it('should include shadcn/ui dependencies when selected', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        ui: 'shadcn',
      });

      const project = template.generate();

      expect(project.dependencies['@radix-ui/react-slot']).toBeDefined();
      expect(project.dependencies['class-variance-authority']).toBeDefined();
    });

    it('should include MUI dependencies when selected', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        ui: 'mui',
      });

      const project = template.generate();

      expect(project.dependencies['@mui/material']).toBeDefined();
      expect(project.dependencies['@emotion/react']).toBeDefined();
      expect(project.dependencies['@emotion/styled']).toBeDefined();
    });

    it('should include Ant Design dependencies when selected', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        ui: 'antd',
      });

      const project = template.generate();

      expect(project.dependencies.antd).toBeDefined();
    });
  });

  describe('Project Structure', () => {
    it('should return correct folder structure', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
      });

      const project = template.generate();

      expect(project.projectStructure).toContain('src/');
      expect(project.projectStructure).toContain('src/components/');
      expect(project.projectStructure).toContain('src/pages/');
      expect(project.projectStructure).toContain('src/hooks/');
      expect(project.projectStructure).toContain('src/utils/');
      expect(project.projectStructure).toContain('src/styles/');
      expect(project.projectStructure).toContain('public/');
    });

    it('should include store folder when state management is enabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        stateManagement: 'zustand',
      });

      const project = template.generate();

      expect(project.projectStructure).toContain('src/store/');
    });

    it('should include test folders when testing is enabled', () => {
      const template = new ReactProjectTemplate({
        projectName: 'my-react-app',
        testing: 'vitest',
      });

      const project = template.generate();

      expect(project.projectStructure).toContain('src/test/');
      expect(project.projectStructure).toContain('src/components/__tests__/');
    });
  });

  describe('Complete Project Generation', () => {
    it('should generate full-featured React project', () => {
      const template = new ReactProjectTemplate({
        projectName: 'full-featured-app',
        description: 'A complete React application',
        author: 'Artemis Team',
        typescript: true,
        tailwind: true,
        router: true,
        eslint: true,
        prettier: true,
        stateManagement: 'zustand',
        testing: 'vitest',
        ui: 'shadcn',
        git: true,
      });

      const project = template.generate();

      // Verify comprehensive file generation
      expect(project.files.length).toBeGreaterThan(20);

      // Verify all dependencies are included
      expect(Object.keys(project.dependencies).length).toBeGreaterThan(5);
      expect(Object.keys(project.devDependencies).length).toBeGreaterThan(10);

      // Verify all scripts are included
      expect(Object.keys(project.scripts).length).toBeGreaterThan(5);

      // Verify project structure
      expect(project.projectStructure.length).toBeGreaterThan(8);
    });
  });
});
