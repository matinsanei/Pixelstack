/**
 * @fileoverview Reverse-Plugin Service - Component-to-Plugin Converter
 * @module services/reverse-plugin
 * 
 * Converts existing React Components into Artemis Plugins automatically
 * Uses ts-morph for AST parsing to extract component metadata
 * 
 * Phase 26: The Reverse-Plugin Engine & Hot-Sync
 */

import { Project, SourceFile, SyntaxKind, Node } from 'ts-morph';
import path from 'path';
import fs from 'fs/promises';
import { logger } from '../config/logger.js';
import type { PluginManifest } from '../types/plugin.types.js';

/**
 * Parsed Component Metadata
 */
export interface ComponentMetadata {
  name: string;
  displayName?: string;
  description?: string;
  category?: string;
  props: PropMetadata[];
  exports: string[];
  imports: ImportMetadata[];
  hasDefaultExport: boolean;
  hasNamedExport: boolean;
}

export interface PropMetadata {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface ImportMetadata {
  source: string;
  imports: string[];
  isDefault: boolean;
}

/**
 * Reverse Plugin Service
 * 
 * Parses React component files and generates plugin manifests
 */
export class ReversePluginService {
  private project: Project;
  private pluginsDir: string;

  constructor(pluginsDir?: string) {
    if (!pluginsDir) {
      const isDevelopment = process.env.NODE_ENV === 'development' || process.env.DEV_MODE === 'true';
      this.pluginsDir = isDevelopment 
        ? path.join(process.cwd(), 'plugins')
        : '/app/plugins';
    } else {
      this.pluginsDir = pluginsDir;
    }

    this.project = new Project({
      compilerOptions: {
        jsx: 2, // React JSX
        target: 99, // ESNext
        module: 99, // ESNext
      },
    });
  }

  /**
   * Parse a .tsx file and extract component metadata
   */
  async parseComponent(filePath: string): Promise<ComponentMetadata> {
    try {
      logger.info({ filePath }, '🔍 Parsing component file');

      const sourceFile = this.project.addSourceFileAtPath(filePath);
      const metadata = this.extractMetadata(sourceFile);

      logger.info({ metadata }, '✅ Component parsed successfully');
      return metadata;
    } catch (error: any) {
      logger.error({ error, filePath }, '❌ Failed to parse component');
      throw new Error(`Component parsing failed: ${error.message}`);
    }
  }

  /**
   * Parse uploaded .tsx content (string)
   */
  async parseComponentFromString(
    content: string,
    fileName: string = 'Component.tsx'
  ): Promise<ComponentMetadata & { configSchema?: any[] }> {
    try {
      logger.info({ fileName }, '🔍 Parsing component from string');

      const sourceFile = this.project.createSourceFile(fileName, content, {
        overwrite: true,
      });

      const metadata = this.extractMetadata(sourceFile);
      const configSchema = this.extractConfigSchema(sourceFile);

      logger.info({ metadata, configSchema }, '✅ Component parsed successfully');
      
      return {
        ...metadata,
        configSchema: configSchema.length > 0 ? configSchema : undefined
      };
    } catch (error: any) {
      logger.error({ error, fileName }, '❌ Failed to parse component string');
      throw new Error(`Component parsing failed: ${error.message}`);
    }
  }

  /**
   * Extract metadata from a SourceFile using AST traversal
   */
  private extractMetadata(sourceFile: SourceFile): ComponentMetadata {
    const metadata: ComponentMetadata = {
      name: '',
      props: [],
      exports: [],
      imports: [],
      hasDefaultExport: false,
      hasNamedExport: false,
    };

    // Extract imports
    metadata.imports = this.extractImports(sourceFile);

    // Extract component name and props
    const componentInfo = this.findComponentDeclaration(sourceFile);
    if (componentInfo) {
      metadata.name = componentInfo.name;
      metadata.props = componentInfo.props;
      metadata.hasDefaultExport = componentInfo.isDefault;
      metadata.hasNamedExport = componentInfo.isNamed;
    }

    // Extract JSDoc comments for description
    const jsdoc = this.extractJSDoc(sourceFile);
    if (jsdoc) {
      metadata.description = jsdoc.description;
      metadata.displayName = jsdoc.displayName;
      metadata.category = jsdoc.category;
    }

    // Extract exports
    metadata.exports = this.extractExports(sourceFile);

    return metadata;
  }

  /**
   * Extract configSchema from exported pluginMetadata or pluginConfig
   */
  private extractConfigSchema(sourceFile: SourceFile): any[] {
    try {
      // Look for exported pluginMetadata
      const pluginMetadata = sourceFile.getVariableDeclaration('pluginMetadata');
      if (pluginMetadata) {
        const initializer = pluginMetadata.getInitializer();
        if (initializer && Node.isObjectLiteralExpression(initializer)) {
          const configSchemaProp = initializer.getProperty('configSchema');
          if (configSchemaProp && Node.isPropertyAssignment(configSchemaProp)) {
            const schemaInit = configSchemaProp.getInitializer();
            if (schemaInit) {
              // Try to evaluate the array
              const schemaText = schemaInit.getText();
              try {
                // Remove TypeScript type annotations for evaluation
                const cleanText = schemaText.replace(/as\s+\w+/g, '');
                const schema = eval(`(${cleanText})`);
                
                // Map UI types to valid PluginDataType
                return schema.map((field: any) => ({
                  ...field,
                  type: this.mapConfigTypeToPluginType(field.type)
                }));
              } catch (e) {
                logger.warn('Could not evaluate configSchema, using empty array');
              }
            }
          }
        }
      }

      // Look for exported pluginConfig
      const pluginConfig = sourceFile.getVariableDeclaration('pluginConfig');
      if (pluginConfig) {
        // If pluginConfig exists, generate basic schema from it
        const initializer = pluginConfig.getInitializer();
        if (initializer && Node.isObjectLiteralExpression(initializer)) {
          const schema: any[] = [];
          initializer.getProperties().forEach(prop => {
            if (Node.isPropertyAssignment(prop)) {
              const name = prop.getName();
              const init = prop.getInitializer();
              if (init) {
                const value = init.getText();
                let type = 'string';
                if (value === 'true' || value === 'false') type = 'boolean';
                else if (!isNaN(Number(value))) type = 'number';
                
                schema.push({
                  name,
                  type,
                  required: false,
                  defaultValue: value.replace(/['"]/g, '')
                });
              }
            }
          });
          return schema;
        }
      }
    } catch (error: any) {
      logger.warn({ error }, 'Failed to extract configSchema');
    }

    return [];
  }

  /**
   * Map UI config types to valid PluginDataType enum values
   */
  private mapConfigTypeToPluginType(uiType: string): string {
    const typeMap: Record<string, string> = {
      'text': 'string',
      'select': 'string',
      'color': 'string',
      'textarea': 'string',
      'toggle': 'boolean',
      'checkbox': 'boolean',
      'number': 'number',
      'boolean': 'boolean',
      'object': 'object',
      'array': 'array',
      'file': 'file',
      'date': 'date'
    };

    return typeMap[uiType] || 'string';
  }

  /**
   * Find React component declaration (function or arrow function)
   */
  private findComponentDeclaration(sourceFile: SourceFile): {
    name: string;
    props: PropMetadata[];
    isDefault: boolean;
    isNamed: boolean;
  } | null {
    // Try to find function component
    const functionComponent = sourceFile.getFunction((func) => {
      return func.getParameters().length > 0 && this.looksLikeComponent(func);
    });

    if (functionComponent) {
      return {
        name: functionComponent.getName() || 'Component',
        props: this.extractPropsFromFunction(functionComponent),
        isDefault: functionComponent.isDefaultExport(),
        isNamed: functionComponent.isExported() && !functionComponent.isDefaultExport(),
      };
    }

    // Try to find arrow function component in variable declaration
    const variableDeclarations = sourceFile.getVariableDeclarations();
    for (const varDecl of variableDeclarations) {
      const initializer = varDecl.getInitializer();
      if (Node.isArrowFunction(initializer) || Node.isFunctionExpression(initializer)) {
        if (this.looksLikeComponent(initializer)) {
          const variableStatement = varDecl.getVariableStatement();
          const isDefault = variableStatement?.hasDefaultKeyword() ?? false;
          const isExported = variableStatement?.isExported() ?? false;

          return {
            name: varDecl.getName(),
            props: this.extractPropsFromFunction(initializer as any),
            isDefault,
            isNamed: isExported && !isDefault,
          };
        }
      }
    }

    return null;
  }

  /**
   * Check if a function looks like a React component
   */
  private looksLikeComponent(func: any): boolean {
    const body = func.getBody();
    if (!body) return false;

    const bodyText = body.getText();

    // Check for JSX syntax
    return (
      bodyText.includes('return') &&
      (bodyText.includes('<') || bodyText.includes('React.createElement'))
    );
  }

  /**
   * Extract props from function parameters
   */
  private extractPropsFromFunction(func: any): PropMetadata[] {
    const props: PropMetadata[] = [];
    const parameters = func.getParameters();

    if (parameters.length === 0) return props;

    const firstParam = parameters[0];
    const typeNode = firstParam.getTypeNode();

    if (!typeNode) return props;

    // Handle inline object type
    if (Node.isTypeLiteral(typeNode)) {
      const members = typeNode.getMembers();
      for (const member of members) {
        if (Node.isPropertySignature(member)) {
          props.push({
            name: member.getName(),
            type: member.getType().getText(),
            required: !member.hasQuestionToken(),
            description: this.extractMemberJSDoc(member),
          });
        }
      }
    }

    // Handle interface/type reference
    if (Node.isTypeReference(typeNode)) {
      const typeName = typeNode.getTypeName().getText();
      const interfaceDecl = firstParam
        .getSourceFile()
        .getInterface(typeName);

      if (interfaceDecl) {
        const members = interfaceDecl.getMembers();
        for (const member of members) {
          if (Node.isPropertySignature(member)) {
            props.push({
              name: member.getName(),
              type: member.getType().getText(),
              required: !member.hasQuestionToken(),
              description: this.extractMemberJSDoc(member),
            });
          }
        }
      }
    }

    return props;
  }

  /**
   * Extract JSDoc comments from source file
   */
  private extractJSDoc(sourceFile: SourceFile): {
    description?: string;
    displayName?: string;
    category?: string;
  } | null {
    const statements = sourceFile.getStatements();
    for (const statement of statements) {
      // Check if statement has JSDocs (type guard)
      if (Node.isJSDocable(statement)) {
        const jsDocs = statement.getJsDocs();
        if (jsDocs.length > 0) {
          const jsDoc = jsDocs[0];
          const description = jsDoc.getDescription().trim();
          const tags = jsDoc.getTags();
  
          let displayName: string | undefined;
          let category: string | undefined;
  
          for (const tag of tags) {
            const tagName = tag.getTagName();
            const tagText = tag.getCommentText();
  
            if (tagName === 'component' || tagName === 'displayName') {
              displayName = tagText?.toString();
            } else if (tagName === 'category') {
              category = tagText?.toString();
            }
          }
  
          return { description, displayName, category };
        }
      }
    }

    return null;
  }

  /**
   * Extract JSDoc from a member
   */
  private extractMemberJSDoc(member: any): string | undefined {
    const jsDocs = member.getJsDocs();
    if (jsDocs.length > 0) {
      return jsDocs[0].getDescription().trim();
    }
    return undefined;
  }

  /**
   * Extract imports
   */
  private extractImports(sourceFile: SourceFile): ImportMetadata[] {
    const imports: ImportMetadata[] = [];
    const importDeclarations = sourceFile.getImportDeclarations();

    for (const importDecl of importDeclarations) {
      const source = importDecl.getModuleSpecifierValue();
      const namedImports = importDecl
        .getNamedImports()
        .map((ni) => ni.getName());
      const defaultImport = importDecl.getDefaultImport()?.getText();

      imports.push({
        source,
        imports: defaultImport ? [defaultImport, ...namedImports] : namedImports,
        isDefault: !!defaultImport,
      });
    }

    return imports;
  }

  /**
   * Extract exports
   */
  private extractExports(sourceFile: SourceFile): string[] {
    const exports: string[] = [];

    // Named exports
    sourceFile.getExportedDeclarations().forEach((declarations, name) => {
      exports.push(name);
    });

    // Default export
    const defaultExport = sourceFile.getDefaultExportSymbol();
    if (defaultExport) {
      exports.push('default');
    }

    return exports;
  }

  /**
   * Generate plugin.json manifest from component metadata
   */
  generatePluginManifest(
    metadata: ComponentMetadata & { configSchema?: any[] },
    options: {
      version?: string;
      author?: string;
      license?: string;
    } = {}
  ): Partial<PluginManifest> {
    const pluginId = metadata.name.toLowerCase().replace(/\s+/g, '-');
    
    const manifest: Partial<PluginManifest> = {
      // Required fields
      id: pluginId,
      name: pluginId,
      version: options.version || '1.0.0',
      displayName: metadata.displayName || metadata.name,
      description: metadata.description || `${metadata.name} component converted to plugin`,
      author: options.author || 'Artemis',
      license: options.license || 'MIT',
      type: 'custom' as any,  // Use 'custom' instead of 'ui-component'
      context: 'client' as any,
      category: (metadata.category as any) || 'ui',
      tags: ['component', 'ui', 'converted'],
      
      // Required arrays (can be empty)
      stateHooks: [],
      events: [],
      envVariables: [],
      configSchema: metadata.configSchema || [],
      
      // Required exports
      hookExport: 'default',
      artemisVersion: '>=0.1.0',
      
      // Schema for inputs (props) - mapped to actions
      actions: [{
        id: 'render',
        name: 'Render Component',
        description: 'Renders the component with provided props',
        async: false,
        requiresAuth: false,
        context: 'client' as any,
        inputs: metadata.props.map((prop) => ({
          name: prop.name,
          description: prop.description || prop.name,
          type: this.mapTypeToPluginType(prop.type) as any,
          required: prop.required,
          default: prop.defaultValue,
        })),
        output: {
          name: 'component',
          description: 'Rendered component',
          type: 'object' as any,
          required: true
        }
      }],

      // Dependencies from imports
      dependencies: this.extractDependencies(metadata.imports),
    };

    return manifest;
  }

  /**
   * Map TypeScript type to plugin type
   */
  private mapTypeToPluginType(tsType: string): string {
    if (tsType.includes('string')) return 'string';
    if (tsType.includes('number')) return 'number';
    if (tsType.includes('boolean')) return 'boolean';
    if (tsType.includes('[]') || tsType.includes('Array')) return 'array';
    if (tsType.includes('React.ReactNode') || tsType.includes('ReactNode'))
      return 'object';
    return 'string';
  }

  /**
   * Extract dependencies from imports
   */
  private extractDependencies(imports: ImportMetadata[]): any[] {
    const deps: any[] = [];
    const seen = new Set<string>();

    for (const imp of imports) {
      // Skip relative imports
      if (imp.source.startsWith('.') || imp.source.startsWith('/')) {
        continue;
      }

      // Extract package name
      const packageName = imp.source.split('/')[0];
      
      if (!seen.has(packageName)) {
        deps.push({ 
          package: packageName,
          version: '*',
          dev: false,
          optional: false
        });
        seen.add(packageName);
      }
    }

    return deps;
  }

  /**
   * Wrap component with Error Boundary and Artemis Data HOC
   */
  wrapComponentWithHOC(
    componentCode: string,
    componentName: string
  ): string {
    const wrappedCode = `
import React from 'react';
import { ErrorBoundary } from '@artemis/core/error-boundary';
import { withArtemisData } from '@artemis/core/hoc';

${componentCode}

// Wrapped component with Error Boundary and Data HOC
const Wrapped${componentName} = withArtemisData((props) => (
  <ErrorBoundary componentName="${componentName}">
    <${componentName} {...props} />
  </ErrorBoundary>
));

Wrapped${componentName}.displayName = '${componentName}Plugin';

export default Wrapped${componentName};
`;

    return wrappedCode;
  }

  /**
   * Save plugin to disk (Docker shared volume)
   */
  async savePlugin(
    componentMetadata: ComponentMetadata,
    componentCode: string,
    manifest: Partial<PluginManifest>
  ): Promise<string> {
    try {
      const pluginDir = path.join(
        this.pluginsDir,
        manifest.name || componentMetadata.name
      );

      // Create plugin directory
      await fs.mkdir(pluginDir, { recursive: true });

      // Save wrapped component
      const wrappedCode = this.wrapComponentWithHOC(
        componentCode,
        componentMetadata.name
      );
      const componentPath = path.join(pluginDir, `${componentMetadata.name}.tsx`);
      await fs.writeFile(componentPath, wrappedCode, 'utf-8');

      // Save plugin.json manifest
      const manifestPath = path.join(pluginDir, 'plugin.json');
      await fs.writeFile(
        manifestPath,
        JSON.stringify(manifest, null, 2),
        'utf-8'
      );

      // Save README.md
      const readmePath = path.join(pluginDir, 'README.md');
      const readme = this.generateReadme(componentMetadata, manifest);
      await fs.writeFile(readmePath, readme, 'utf-8');

      logger.info(
        { pluginDir, componentName: componentMetadata.name },
        '✅ Plugin saved to disk'
      );

      return pluginDir;
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to save plugin');
      throw new Error(`Failed to save plugin: ${error.message}`);
    }
  }

  /**
   * Generate README.md for the plugin
   */
  private generateReadme(
    metadata: ComponentMetadata,
    manifest: Partial<PluginManifest>
  ): string {
    return `# ${manifest.displayName || metadata.name}

${manifest.description || metadata.description || 'No description available'}

## Props

${metadata.props
  .map(
    (prop) =>
      `- **${prop.name}** (\`${prop.type}\`): ${prop.description || 'No description'}`
  )
  .join('\n')}

## Usage

\`\`\`tsx
import ${metadata.name} from './${metadata.name}';

<${metadata.name} 
  ${metadata.props.map((prop) => `${prop.name}={${prop.defaultValue || '...'}} `).join('\n  ')}
/>
\`\`\`

## Auto-Generated

This plugin was automatically generated from a React component using Artemis Reverse-Plugin Engine.

---

**Version:** ${manifest.version}  
**Author:** ${manifest.author}  
**License:** ${manifest.license}
`;
  }

  /**
   * Process uploaded component file
   * Complete workflow: Parse -> Generate Manifest -> Save to Volume
   */
  async processUploadedComponent(
    fileContent: string,
    fileName: string,
    options: {
      version?: string;
      author?: string;
      license?: string;
    } = {}
  ): Promise<{
    metadata: ComponentMetadata;
    manifest: Partial<PluginManifest>;
    pluginDir: string;
  }> {
    try {
      logger.info({ fileName }, '🚀 Processing uploaded component');

      // Step 1: Parse component
      const metadata = await this.parseComponentFromString(fileContent, fileName);

      // Step 2: Generate manifest
      const manifest = this.generatePluginManifest(metadata, options);

      // Step 3: Save to Docker volume
      const pluginDir = await this.savePlugin(metadata, fileContent, manifest);

      // Step 4: Register in plugin registry
      try {
        const { pluginRegistry } = await import('./plugin-registry.service.js');
        await pluginRegistry.registerPlugin(
          manifest as any,
          'local',
          pluginDir
        );
        logger.info({ pluginId: manifest.id }, '✅ Plugin registered in registry');
      } catch (regError: any) {
        logger.warn({ error: regError }, '⚠️ Failed to register plugin in registry (will be picked up by hot-watcher)');
      }

      logger.info({ pluginDir }, '✅ Component converted to plugin successfully');

      return { metadata, manifest, pluginDir };
    } catch (error: any) {
      logger.error({ error, fileName }, '❌ Failed to process uploaded component');
      throw error;
    }
  }
}

/**
 * Singleton instance
 */
export const reversePluginService = new ReversePluginService();

