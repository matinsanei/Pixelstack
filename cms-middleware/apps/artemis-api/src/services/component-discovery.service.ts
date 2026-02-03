/**
 * @file component-discovery.service.ts
 * @description Automatic Component Discovery Scanner
 * Scans filesystem for @artemis-injectable components and auto-registers them
 * Part of Phase 24: Automatic Component Discovery
 */

import fs from 'fs/promises';
import path from 'path';
import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import type { File } from '@babel/types';

/**
 * Discovered Component Metadata
 */
export interface DiscoveredComponent {
  name: string;
  filePath: string;
  relativePath: string;
  exportType: 'default' | 'named';
  props: string[];
  hasChildren: boolean;
  artemisConfig?: {
    category?: string;
    description?: string;
    presets?: string[];
  };
}

/**
 * Scanner Configuration
 */
export interface ScannerConfig {
  rootDir: string;
  includePatterns: string[];
  excludePatterns: string[];
  commentTag: string;
}

/**
 * Default scanner config
 */
const DEFAULT_CONFIG: ScannerConfig = {
  rootDir: 'ghaem-plastic-project/apps/web/src/components',
  includePatterns: ['**/*.tsx', '**/*.jsx'],
  excludePatterns: ['**/node_modules/**', '**/*.test.*', '**/*.spec.*'],
  commentTag: '@artemis-injectable',
};

/**
 * Component Discovery Service
 */
export class ComponentDiscoveryService {
  private config: ScannerConfig;

  constructor(config: Partial<ScannerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Scan directory for injectable components
   */
  async scan(): Promise<DiscoveredComponent[]> {
    const components: DiscoveredComponent[] = [];

    try {
      const files = await this.scanDirectory(this.config.rootDir);
      
      console.log(`📦 Scanning ${files.length} files for @artemis-injectable components...`);

      for (const filePath of files) {
        if (this.shouldScanFile(filePath)) {
          const discovered = await this.scanFile(filePath);
          if (discovered) {
            components.push(discovered);
          }
        }
      }

      console.log(`✅ Discovered ${components.length} injectable components`);

      return components;
    } catch (error) {
      console.error('Component scan failed:', error);
      return [];
    }
  }

  /**
   * Scan single file for injectable component
   */
  async scanFile(filePath: string): Promise<DiscoveredComponent | null> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');

      // Check for @artemis-injectable comment
      if (!content.includes(this.config.commentTag)) {
        return null;
      }

      // Parse file with Babel
      const ast = parser.parse(content, {
        sourceType: 'module',
        plugins: ['typescript', 'jsx'],
      });

      // Extract component metadata
      return this.extractComponentMetadata(ast, filePath, content);
    } catch (error) {
      console.error(`Failed to scan file ${filePath}:`, error);
      return null;
    }
  }

  /**
   * Extract component metadata from AST
   */
  private extractComponentMetadata(
    ast: File,
    filePath: string,
    content: string
  ): DiscoveredComponent | null {
    let componentName: string | null = null;
    let exportType: 'default' | 'named' = 'named';
    const props: string[] = [];
    let hasChildren = false;
    let artemisConfig: any = undefined;

    traverse(ast, {
      // Check for default export
      ExportDefaultDeclaration(path) {
        if (path.node.declaration.type === 'Identifier') {
          componentName = path.node.declaration.name;
          exportType = 'default';
        } else if (
          path.node.declaration.type === 'FunctionDeclaration' &&
          path.node.declaration.id
        ) {
          componentName = path.node.declaration.id.name;
          exportType = 'default';
        }
      },

      // Check for named export
      ExportNamedDeclaration(path) {
        if (path.node.declaration?.type === 'FunctionDeclaration' && path.node.declaration.id) {
          const funcName = path.node.declaration.id.name;
          // Only capture if it's the main component (starts with capital)
          if (funcName[0] === funcName[0].toUpperCase()) {
            componentName = funcName;
            exportType = 'named';
          }
        }
      },

      // Extract props from function parameters
      FunctionDeclaration(path) {
        if (!componentName || path.node.id?.name !== componentName) {
          return;
        }

        const params = path.node.params;
        if (params.length > 0 && params[0].type === 'ObjectPattern') {
          params[0].properties.forEach((prop: any) => {
            if (prop.type === 'ObjectProperty' && prop.key.type === 'Identifier') {
              props.push(prop.key.name);
              if (prop.key.name === 'children') {
                hasChildren = true;
              }
            }
          });
        }
      },
    });

    // Check for @artemis-config in comments separately
    if (content.includes('@artemis-config')) {
      try {
        const configMatch = content.match(/@artemis-config\s+({[\s\S]*?})/);
        if (configMatch) {
          artemisConfig = JSON.parse(configMatch[1]);
        }
      } catch (error) {
        console.error('Failed to parse @artemis-config:', error);
      }
    }

    if (!componentName) {
      return null;
    }

    const relativePath = path.relative(this.config.rootDir, filePath);

    return {
      name: componentName,
      filePath,
      relativePath,
      exportType,
      props,
      hasChildren,
      artemisConfig,
    };
  }

  /**
   * Recursively scan directory
   */
  private async scanDirectory(dir: string): Promise<string[]> {
    const files: string[] = [];

    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          if (!this.isExcluded(fullPath)) {
            const subFiles = await this.scanDirectory(fullPath);
            files.push(...subFiles);
          }
        } else if (entry.isFile()) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.error(`Failed to scan directory ${dir}:`, error);
    }

    return files;
  }

  /**
   * Check if file should be scanned
   */
  private shouldScanFile(filePath: string): boolean {
    const ext = path.extname(filePath);
    return ext === '.tsx' || ext === '.jsx';
  }

  /**
   * Check if path is excluded
   */
  private isExcluded(filePath: string): boolean {
    return this.config.excludePatterns.some((pattern) => {
      return filePath.includes(pattern.replace(/\*\*/g, ''));
    });
  }

  /**
   * Register discovered components in Artemis registry
   */
  async registerComponents(components: DiscoveredComponent[]): Promise<void> {
    console.log(`📝 Registering ${components.length} components...`);

    // TODO: Integrate with existing component registry
    // For now, just log the components
    for (const component of components) {
      console.log(`  ✓ ${component.name} (${component.relativePath})`);
      if (component.artemisConfig) {
        console.log(`    Category: ${component.artemisConfig.category || 'uncategorized'}`);
        console.log(`    Description: ${component.artemisConfig.description || 'N/A'}`);
      }
    }
  }

  /**
   * Watch directory for changes
   */
  async watch(callback: (components: DiscoveredComponent[]) => void): Promise<void> {
    console.log(`👀 Watching ${this.config.rootDir} for component changes...`);

    // Initial scan
    let components = await this.scan();
    callback(components);

    // Set up file watcher
    const watcher = fs.watch(this.config.rootDir, { recursive: true });

    for await (const event of watcher as any) {
      if (event.eventType === 'change' || event.eventType === 'rename') {
        console.log(`📝 Detected change, rescanning...`);
        components = await this.scan();
        callback(components);
      }
    }
  }
}

/**
 * Example usage:
 * 
 * const scanner = new ComponentDiscoveryService({
 *   rootDir: 'ghaem-plastic-project/apps/web/src/components',
 * });
 * 
 * const components = await scanner.scan();
 * await scanner.registerComponents(components);
 */

export default ComponentDiscoveryService;
