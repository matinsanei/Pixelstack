import { describe, it, expect, beforeEach } from 'vitest';
import { NpmPackageManager } from './NpmPackageManager';
import type { PackageJsonConfig, PackageDependency } from './NpmPackageManager';

describe('NpmPackageManager', () => {
  let basicConfig: PackageJsonConfig;

  beforeEach(() => {
    basicConfig = {
      name: 'test-package',
      version: '1.0.0',
      description: 'A test package',
      author: 'Test Author',
      license: 'MIT',
    };
  });

  describe('Package.json Generation', () => {
    it('should generate basic package.json', () => {
      const manager = new NpmPackageManager(basicConfig);
      const result = manager.generate();

      expect(result.json.name).toBe('test-package');
      expect(result.json.version).toBe('1.0.0');
      expect(result.json.description).toBe('A test package');
      expect(result.json.author).toBe('Test Author');
      expect(result.json.license).toBe('MIT');
    });

    it('should include dependencies', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        dependencies: [
          { name: 'react', version: '^18.2.0', type: 'dependencies' },
          { name: 'vite', version: '^5.0.0', type: 'devDependencies' },
        ],
      };

      const manager = new NpmPackageManager(config);
      const result = manager.generate();

      expect(result.json.dependencies).toBeDefined();
      expect(result.json.dependencies.react).toBe('^18.2.0');
      expect(result.json.devDependencies).toBeDefined();
      expect(result.json.devDependencies.vite).toBe('^5.0.0');
    });

    it('should include scripts', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        scripts: [
          { name: 'dev', command: 'vite' },
          { name: 'build', command: 'vite build' },
        ],
      };

      const manager = new NpmPackageManager(config);
      const result = manager.generate();

      expect(result.json.scripts).toBeDefined();
      expect(result.json.scripts.dev).toBe('vite');
      expect(result.json.scripts.build).toBe('vite build');
    });

    it('should include entry points', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        main: './dist/index.js',
        module: './dist/index.mjs',
        types: './dist/index.d.ts',
      };

      const manager = new NpmPackageManager(config);
      const result = manager.generate();

      expect(result.json.main).toBe('./dist/index.js');
      expect(result.json.module).toBe('./dist/index.mjs');
      expect(result.json.types).toBe('./dist/index.d.ts');
    });

    it('should include repository information', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        repository: {
          type: 'git',
          url: 'https://github.com/user/repo.git',
        },
      };

      const manager = new NpmPackageManager(config);
      const result = manager.generate();

      expect(result.json.repository).toBeDefined();
      expect(result.json.repository.type).toBe('git');
      expect(result.json.repository.url).toBe('https://github.com/user/repo.git');
    });

    it('should include keywords', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        keywords: ['react', 'vite', 'typescript'],
      };

      const manager = new NpmPackageManager(config);
      const result = manager.generate();

      expect(result.json.keywords).toBeDefined();
      expect(result.json.keywords).toContain('react');
      expect(result.json.keywords).toContain('vite');
    });

    it('should include engines', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        engines: {
          node: '>=18.0.0',
          npm: '>=9.0.0',
        },
      };

      const manager = new NpmPackageManager(config);
      const result = manager.generate();

      expect(result.json.engines).toBeDefined();
      expect(result.json.engines.node).toBe('>=18.0.0');
      expect(result.json.engines.npm).toBe('>=9.0.0');
    });

    it('should format package.json as string', () => {
      const manager = new NpmPackageManager(basicConfig);
      const result = manager.generate();

      expect(result.content).toContain('"name": "test-package"');
      expect(result.content).toContain('"version": "1.0.0"');
      // Should be formatted with 2-space indentation
      expect(result.content).toMatch(/\n  "/);
    });
  });

  describe('Package Managers', () => {
    it('should generate npm install command', () => {
      const manager = new NpmPackageManager(basicConfig, 'npm');
      const result = manager.generate();

      expect(result.installCommand).toBe('npm install');
    });

    it('should generate yarn install command', () => {
      const manager = new NpmPackageManager(basicConfig, 'yarn');
      const result = manager.generate();

      expect(result.installCommand).toBe('yarn install');
    });

    it('should generate pnpm install command', () => {
      const manager = new NpmPackageManager(basicConfig, 'pnpm');
      const result = manager.generate();

      expect(result.installCommand).toBe('pnpm install');
    });

    it('should generate bun install command', () => {
      const manager = new NpmPackageManager(basicConfig, 'bun');
      const result = manager.generate();

      expect(result.installCommand).toBe('bun install');
    });

    it('should generate install command with specific packages for npm', () => {
      const manager = new NpmPackageManager(basicConfig, 'npm');
      const command = manager.getInstallCommand(['react', 'react-dom']);

      expect(command).toBe('npm install react react-dom');
    });

    it('should generate install command with specific packages for yarn', () => {
      const manager = new NpmPackageManager(basicConfig, 'yarn');
      const command = manager.getInstallCommand(['react', 'react-dom']);

      expect(command).toBe('yarn add react react-dom');
    });
  });

  describe('Script Commands', () => {
    it('should generate run command for npm', () => {
      const manager = new NpmPackageManager(basicConfig, 'npm');
      const command = manager.getRunCommand('dev');

      expect(command).toBe('npm run dev');
    });

    it('should generate run command for yarn', () => {
      const manager = new NpmPackageManager(basicConfig, 'yarn');
      const command = manager.getRunCommand('dev');

      expect(command).toBe('yarn dev');
    });

    it('should generate run command for pnpm', () => {
      const manager = new NpmPackageManager(basicConfig, 'pnpm');
      const command = manager.getRunCommand('dev');

      expect(command).toBe('pnpm dev');
    });

    it('should generate run command for bun', () => {
      const manager = new NpmPackageManager(basicConfig, 'bun');
      const command = manager.getRunCommand('dev');

      expect(command).toBe('bun run dev');
    });
  });

  describe('Dependency Management', () => {
    it('should add dependency', () => {
      const manager = new NpmPackageManager(basicConfig);
      const dep: PackageDependency = {
        name: 'lodash',
        version: '^4.17.21',
        type: 'dependencies',
      };

      manager.addDependency(dep);
      expect(manager.hasDependency('lodash')).toBe(true);
      expect(manager.getDependency('lodash')).toEqual(dep);
    });

    it('should remove dependency', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        dependencies: [
          { name: 'react', version: '^18.2.0', type: 'dependencies' },
        ],
      };

      const manager = new NpmPackageManager(config);
      expect(manager.hasDependency('react')).toBe(true);

      manager.removeDependency('react');
      expect(manager.hasDependency('react')).toBe(false);
    });

    it('should update dependency version', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        dependencies: [
          { name: 'react', version: '^18.2.0', type: 'dependencies' },
        ],
      };

      const manager = new NpmPackageManager(config);
      manager.updateDependency('react', '^18.3.0');

      const dep = manager.getDependency('react');
      expect(dep?.version).toBe('^18.3.0');
    });

    it('should get all dependencies', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        dependencies: [
          { name: 'react', version: '^18.2.0', type: 'dependencies' },
          { name: 'vite', version: '^5.0.0', type: 'devDependencies' },
        ],
      };

      const manager = new NpmPackageManager(config);
      const deps = manager.getAllDependencies();

      expect(deps).toHaveLength(2);
      expect(deps.some(d => d.name === 'react')).toBe(true);
      expect(deps.some(d => d.name === 'vite')).toBe(true);
    });
  });

  describe('Script Management', () => {
    it('should add script', () => {
      const manager = new NpmPackageManager(basicConfig);
      manager.addScript({ name: 'test', command: 'vitest' });

      const result = manager.generate();
      expect(result.json.scripts).toBeDefined();
      expect(result.json.scripts.test).toBe('vitest');
    });

    it('should remove script', () => {
      const config: PackageJsonConfig = {
        ...basicConfig,
        scripts: [
          { name: 'dev', command: 'vite' },
          { name: 'build', command: 'vite build' },
        ],
      };

      const manager = new NpmPackageManager(config);
      manager.removeScript('dev');

      const result = manager.generate();
      expect(result.json.scripts.dev).toBeUndefined();
      expect(result.json.scripts.build).toBe('vite build');
    });
  });

  describe('Preset Dependencies', () => {
    it('should get React dependencies', () => {
      const deps = NpmPackageManager.getReactDependencies(true);

      expect(deps.some(d => d.name === 'react')).toBe(true);
      expect(deps.some(d => d.name === 'react-dom')).toBe(true);
      expect(deps.some(d => d.name === '@types/react')).toBe(true);
      expect(deps.some(d => d.name === 'typescript')).toBe(true);
    });

    it('should get React dependencies without TypeScript', () => {
      const deps = NpmPackageManager.getReactDependencies(false);

      expect(deps.some(d => d.name === 'react')).toBe(true);
      expect(deps.some(d => d.name === '@types/react')).toBe(false);
    });

    it('should get Vite dependencies', () => {
      const deps = NpmPackageManager.getViteDependencies(true);

      expect(deps.some(d => d.name === 'vite')).toBe(true);
      expect(deps.some(d => d.name === '@vitejs/plugin-react')).toBe(true);
    });

    it('should get testing dependencies for vitest', () => {
      const deps = NpmPackageManager.getTestingDependencies('vitest');

      expect(deps.some(d => d.name === 'vitest')).toBe(true);
      expect(deps.some(d => d.name === '@testing-library/react')).toBe(true);
    });

    it('should get testing dependencies for jest', () => {
      const deps = NpmPackageManager.getTestingDependencies('jest');

      expect(deps.some(d => d.name === 'jest')).toBe(true);
      expect(deps.some(d => d.name === '@testing-library/react')).toBe(true);
    });

    it('should get Tailwind CSS dependencies', () => {
      const deps = NpmPackageManager.getStylingDependencies('tailwind');

      expect(deps.some(d => d.name === 'tailwindcss')).toBe(true);
      expect(deps.some(d => d.name === 'postcss')).toBe(true);
      expect(deps.some(d => d.name === 'autoprefixer')).toBe(true);
    });

    it('should get styled-components dependencies', () => {
      const deps = NpmPackageManager.getStylingDependencies('styled-components');

      expect(deps.some(d => d.name === 'styled-components')).toBe(true);
      expect(deps.some(d => d.name === '@types/styled-components')).toBe(true);
    });

    it('should get Emotion dependencies', () => {
      const deps = NpmPackageManager.getStylingDependencies('emotion');

      expect(deps.some(d => d.name === '@emotion/react')).toBe(true);
      expect(deps.some(d => d.name === '@emotion/styled')).toBe(true);
    });

    it('should get linting dependencies', () => {
      const deps = NpmPackageManager.getLintingDependencies(true);

      expect(deps.some(d => d.name === 'eslint')).toBe(true);
      expect(deps.some(d => d.name === '@typescript-eslint/eslint-plugin')).toBe(true);
    });

    it('should get formatting dependencies', () => {
      const deps = NpmPackageManager.getFormattingDependencies();

      expect(deps.some(d => d.name === 'prettier')).toBe(true);
    });
  });

  describe('Integration', () => {
    it('should create a complete React + Vite + TypeScript package.json', () => {
      const config: PackageJsonConfig = {
        name: 'my-react-app',
        version: '0.1.0',
        description: 'A React application',
        main: './dist/index.js',
        dependencies: [
          ...NpmPackageManager.getReactDependencies(true),
          ...NpmPackageManager.getViteDependencies(true),
        ],
        scripts: [
          { name: 'dev', command: 'vite' },
          { name: 'build', command: 'vite build' },
          { name: 'preview', command: 'vite preview' },
        ],
      };

      const manager = new NpmPackageManager(config, 'pnpm');
      const result = manager.generate();

      expect(result.json.name).toBe('my-react-app');
      expect(result.json.dependencies.react).toBeDefined();
      expect(result.json.devDependencies.vite).toBeDefined();
      expect(result.json.devDependencies.typescript).toBeDefined();
      expect(result.json.scripts.dev).toBe('vite');
      expect(result.installCommand).toBe('pnpm install');
    });
  });
});
