/**
 * npm Package Integration System
 * Handles package.json generation, dependency management, and npm commands
 */

/**
 * Package manager types
 */
export type PackageManager = 'npm' | 'yarn' | 'pnpm' | 'bun';

/**
 * Dependency types
 */
export type DependencyType = 'dependencies' | 'devDependencies' | 'peerDependencies' | 'optionalDependencies';

/**
 * npm Package dependency
 */
export interface PackageDependency {
  /** Package name */
  name: string;
  /** Semantic version or tag (e.g., "^1.0.0", "latest") */
  version: string;
  /** Dependency type */
  type: DependencyType;
}

/**
 * npm Script definition
 */
export interface NpmScript {
  /** Script name (e.g., "dev", "build", "test") */
  name: string;
  /** Command to execute */
  command: string;
  /** Description of what the script does */
  description?: string;
}

/**
 * Package.json configuration
 */
export interface PackageJsonConfig {
  /** Package name */
  name: string;
  /** Package version */
  version?: string;
  /** Package description */
  description?: string;
  /** Main entry point */
  main?: string;
  /** Module entry point (ESM) */
  module?: string;
  /** TypeScript types entry point */
  types?: string;
  /** Package author */
  author?: string;
  /** Package license */
  license?: string;
  /** Repository information */
  repository?: {
    type: string;
    url: string;
  };
  /** Keywords for npm search */
  keywords?: string[];
  /** Package dependencies */
  dependencies?: PackageDependency[];
  /** Scripts to include */
  scripts?: NpmScript[];
  /** Engines requirement (node, npm versions) */
  engines?: {
    node?: string;
    npm?: string;
  };
}

/**
 * Generated package.json output
 */
export interface GeneratedPackageJson {
  /** package.json content as JSON */
  json: Record<string, any>;
  /** package.json content as formatted string */
  content: string;
  /** Install command for selected package manager */
  installCommand: string;
  /** List of all dependencies */
  allDependencies: PackageDependency[];
}

/**
 * npm Package Manager
 * Generates package.json and manages npm dependencies
 */
export class NpmPackageManager {
  private packageManager: PackageManager;
  private config: PackageJsonConfig;

  constructor(config: PackageJsonConfig, packageManager: PackageManager = 'npm') {
    this.config = config;
    this.packageManager = packageManager;
  }

  /**
   * Generate complete package.json
   */
  generate(): GeneratedPackageJson {
    const packageJson = this.buildPackageJson();
    const content = JSON.stringify(packageJson, null, 2);
    const installCommand = this.getInstallCommand();
    const allDependencies = this.getAllDependencies();

    return {
      json: packageJson,
      content,
      installCommand,
      allDependencies,
    };
  }

  /**
   * Build package.json object
   */
  private buildPackageJson(): Record<string, any> {
    const pkg: Record<string, any> = {
      name: this.config.name,
      version: this.config.version || '1.0.0',
      description: this.config.description || '',
    };

    // Entry points
    if (this.config.main) {
      pkg.main = this.config.main;
    }
    if (this.config.module) {
      pkg.module = this.config.module;
    }
    if (this.config.types) {
      pkg.types = this.config.types;
    }

    // Scripts
    if (this.config.scripts && this.config.scripts.length > 0) {
      pkg.scripts = {};
      for (const script of this.config.scripts) {
        pkg.scripts[script.name] = script.command;
      }
    }

    // Dependencies
    const deps = this.groupDependencies();
    if (deps.dependencies && Object.keys(deps.dependencies).length > 0) {
      pkg.dependencies = deps.dependencies;
    }
    if (deps.devDependencies && Object.keys(deps.devDependencies).length > 0) {
      pkg.devDependencies = deps.devDependencies;
    }
    if (deps.peerDependencies && Object.keys(deps.peerDependencies).length > 0) {
      pkg.peerDependencies = deps.peerDependencies;
    }
    if (deps.optionalDependencies && Object.keys(deps.optionalDependencies).length > 0) {
      pkg.optionalDependencies = deps.optionalDependencies;
    }

    // Author & License
    if (this.config.author) {
      pkg.author = this.config.author;
    }
    if (this.config.license) {
      pkg.license = this.config.license;
    }

    // Repository
    if (this.config.repository) {
      pkg.repository = this.config.repository;
    }

    // Keywords
    if (this.config.keywords && this.config.keywords.length > 0) {
      pkg.keywords = this.config.keywords;
    }

    // Engines
    if (this.config.engines) {
      pkg.engines = this.config.engines;
    }

    return pkg;
  }

  /**
   * Group dependencies by type
   */
  private groupDependencies(): Record<DependencyType, Record<string, string>> {
    const result: Record<string, Record<string, string>> = {
      dependencies: {},
      devDependencies: {},
      peerDependencies: {},
      optionalDependencies: {},
    };

    if (!this.config.dependencies) {
      return result as Record<DependencyType, Record<string, string>>;
    }

    for (const dep of this.config.dependencies) {
      result[dep.type][dep.name] = dep.version;
    }

    return result as Record<DependencyType, Record<string, string>>;
  }

  /**
   * Get install command for package manager
   */
  getInstallCommand(packages?: string[]): string {
    const pkgs = packages ? packages.join(' ') : '';

    switch (this.packageManager) {
      case 'npm':
        return pkgs ? `npm install ${pkgs}` : 'npm install';
      case 'yarn':
        return pkgs ? `yarn add ${pkgs}` : 'yarn install';
      case 'pnpm':
        return pkgs ? `pnpm add ${pkgs}` : 'pnpm install';
      case 'bun':
        return pkgs ? `bun add ${pkgs}` : 'bun install';
      default:
        return 'npm install';
    }
  }

  /**
   * Get all dependencies
   */
  getAllDependencies(): PackageDependency[] {
    return this.config.dependencies || [];
  }

  /**
   * Add dependency
   */
  addDependency(dep: PackageDependency): void {
    if (!this.config.dependencies) {
      this.config.dependencies = [];
    }
    this.config.dependencies.push(dep);
  }

  /**
   * Remove dependency
   */
  removeDependency(name: string): void {
    if (!this.config.dependencies) return;
    this.config.dependencies = this.config.dependencies.filter(d => d.name !== name);
  }

  /**
   * Update dependency version
   */
  updateDependency(name: string, version: string): void {
    if (!this.config.dependencies) return;
    const dep = this.config.dependencies.find(d => d.name === name);
    if (dep) {
      dep.version = version;
    }
  }

  /**
   * Check if dependency exists
   */
  hasDependency(name: string): boolean {
    if (!this.config.dependencies) return false;
    return this.config.dependencies.some(d => d.name === name);
  }

  /**
   * Get dependency by name
   */
  getDependency(name: string): PackageDependency | undefined {
    if (!this.config.dependencies) return undefined;
    return this.config.dependencies.find(d => d.name === name);
  }

  /**
   * Add npm script
   */
  addScript(script: NpmScript): void {
    if (!this.config.scripts) {
      this.config.scripts = [];
    }
    this.config.scripts.push(script);
  }

  /**
   * Remove npm script
   */
  removeScript(name: string): void {
    if (!this.config.scripts) return;
    this.config.scripts = this.config.scripts.filter(s => s.name !== name);
  }

  /**
   * Get run command for script
   */
  getRunCommand(scriptName: string): string {
    switch (this.packageManager) {
      case 'npm':
        return `npm run ${scriptName}`;
      case 'yarn':
        return `yarn ${scriptName}`;
      case 'pnpm':
        return `pnpm ${scriptName}`;
      case 'bun':
        return `bun run ${scriptName}`;
      default:
        return `npm run ${scriptName}`;
    }
  }

  /**
   * Get common React dependencies
   */
  static getReactDependencies(includeTypescript = true): PackageDependency[] {
    const deps: PackageDependency[] = [
      { name: 'react', version: '^18.2.0', type: 'dependencies' },
      { name: 'react-dom', version: '^18.2.0', type: 'dependencies' },
    ];

    if (includeTypescript) {
      deps.push(
        { name: '@types/react', version: '^18.2.0', type: 'devDependencies' },
        { name: '@types/react-dom', version: '^18.2.0', type: 'devDependencies' },
        { name: 'typescript', version: '^5.0.0', type: 'devDependencies' }
      );
    }

    return deps;
  }

  /**
   * Get common Vite dependencies
   */
  static getViteDependencies(includeReact = true): PackageDependency[] {
    const deps: PackageDependency[] = [
      { name: 'vite', version: '^5.0.0', type: 'devDependencies' },
    ];

    if (includeReact) {
      deps.push(
        { name: '@vitejs/plugin-react', version: '^4.2.0', type: 'devDependencies' }
      );
    }

    return deps;
  }

  /**
   * Get common testing dependencies
   */
  static getTestingDependencies(framework: 'vitest' | 'jest' = 'vitest'): PackageDependency[] {
    if (framework === 'vitest') {
      return [
        { name: 'vitest', version: '^1.0.0', type: 'devDependencies' },
        { name: '@testing-library/react', version: '^14.0.0', type: 'devDependencies' },
        { name: '@testing-library/jest-dom', version: '^6.1.0', type: 'devDependencies' },
      ];
    } else {
      return [
        { name: 'jest', version: '^29.0.0', type: 'devDependencies' },
        { name: '@testing-library/react', version: '^14.0.0', type: 'devDependencies' },
        { name: '@testing-library/jest-dom', version: '^6.1.0', type: 'devDependencies' },
      ];
    }
  }

  /**
   * Get common styling dependencies
   */
  static getStylingDependencies(framework: 'tailwind' | 'styled-components' | 'emotion'): PackageDependency[] {
    switch (framework) {
      case 'tailwind':
        return [
          { name: 'tailwindcss', version: '^3.4.0', type: 'devDependencies' },
          { name: 'postcss', version: '^8.4.0', type: 'devDependencies' },
          { name: 'autoprefixer', version: '^10.4.0', type: 'devDependencies' },
        ];
      case 'styled-components':
        return [
          { name: 'styled-components', version: '^6.1.0', type: 'dependencies' },
          { name: '@types/styled-components', version: '^5.1.0', type: 'devDependencies' },
        ];
      case 'emotion':
        return [
          { name: '@emotion/react', version: '^11.11.0', type: 'dependencies' },
          { name: '@emotion/styled', version: '^11.11.0', type: 'dependencies' },
        ];
      default:
        return [];
    }
  }

  /**
   * Get common linting dependencies
   */
  static getLintingDependencies(includeTypescript = true): PackageDependency[] {
    const deps: PackageDependency[] = [
      { name: 'eslint', version: '^8.55.0', type: 'devDependencies' },
      { name: 'eslint-plugin-react', version: '^7.33.0', type: 'devDependencies' },
      { name: 'eslint-plugin-react-hooks', version: '^4.6.0', type: 'devDependencies' },
    ];

    if (includeTypescript) {
      deps.push(
        { name: '@typescript-eslint/eslint-plugin', version: '^6.15.0', type: 'devDependencies' },
        { name: '@typescript-eslint/parser', version: '^6.15.0', type: 'devDependencies' }
      );
    }

    return deps;
  }

  /**
   * Get common formatting dependencies
   */
  static getFormattingDependencies(): PackageDependency[] {
    return [
      { name: 'prettier', version: '^3.1.0', type: 'devDependencies' },
    ];
  }
}
