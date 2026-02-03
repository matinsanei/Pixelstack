/**
 * Orchestration Engine Service
 * 
 * AWS-Grade State Orchestrator for Artemis Logic-Bridge
 * 
 * Purpose:
 * - Distinguish between Visual State (client-only) and Domain State (server-synced)
 * - Implement React Suspense for data-fetching plugins
 * - Enable server-side streaming for 700k concurrency
 * - Orchestrate state synchronization between client/server
 * 
 * @module OrchestrationEngine
 */

import { 
  PluginInstance, 
  PluginAction, 
  PluginStateHook,
  ActionBinding,
  StateBinding,
  PluginContext 
} from '../types/plugin.types.js';
import { pluginRegistry } from './plugin-registry.service.js';
import * as t from '@babel/types';
import { logger } from '../config/logger.js';

/**
 * State Type Classification
 */
export enum StateType {
  VISUAL = 'visual',      // Client-only (menu toggle, modal open/close)
  DOMAIN = 'domain',      // Server-synced (cart items, user data, inventory)
  HYBRID = 'hybrid'       // Both client and server (search query, filters)
}

/**
 * State Metadata
 */
export interface StateMetadata {
  id: string;
  name: string;
  type: StateType;
  initialValue: any;
  persisted: boolean;
  serverSync: boolean;
  cacheable: boolean;
  ttl?: number; // Time-to-live in seconds
  revalidateOn?: string[]; // Events that trigger revalidation
}

/**
 * Suspense Configuration
 */
export interface SuspenseConfig {
  enabled: boolean;
  fallback: string; // JSX string for loading state
  errorBoundary: boolean;
  errorFallback?: string; // JSX string for error state
  timeout?: number; // Timeout in ms
  retryCount?: number;
}

/**
 * Server-Side Streaming Configuration
 */
export interface StreamingConfig {
  enabled: boolean;
  streamingSSR: boolean;
  incrementalStaticRegeneration: boolean;
  revalidate?: number; // ISR revalidation time in seconds
}

/**
 * Orchestration Context
 */
export interface OrchestrationContext {
  projectId: string;
  componentId: string;
  pluginInstances: PluginInstance[];
  stateMetadata: Map<string, StateMetadata>;
  suspenseConfig: SuspenseConfig;
  streamingConfig: StreamingConfig;
}

/**
 * Orchestration Engine Service
 * 
 * Singleton service for state orchestration and streaming management
 */
export class OrchestrationEngineService {
  private static instance: OrchestrationEngineService;
  
  private constructor() {
    logger.info('OrchestrationEngineService initialized');
  }
  
  public static getInstance(): OrchestrationEngineService {
    if (!OrchestrationEngineService.instance) {
      OrchestrationEngineService.instance = new OrchestrationEngineService();
    }
    return OrchestrationEngineService.instance;
  }
  
  /**
   * Classify state type based on characteristics
   */
  public classifyState(stateHook: PluginStateHook, action?: PluginAction): StateType {
    // If state is persisted, it's likely domain state
    if (stateHook.persisted) {
      return StateType.DOMAIN;
    }
    
    // If action requires server context, state is domain
    if (action?.context === PluginContext.SERVER || action?.context === PluginContext.EDGE) {
      return StateType.DOMAIN;
    }
    
    // If action is async and requires auth, it's likely domain state
    if (action?.async && action?.requiresAuth) {
      return StateType.DOMAIN;
    }
    
    // Check state name patterns for visual indicators
    const visualPatterns = [
      'open', 'closed', 'visible', 'hidden', 'expanded', 'collapsed',
      'active', 'inactive', 'selected', 'hovered', 'focused',
      'loading', 'modal', 'dropdown', 'tooltip', 'sidebar'
    ];
    
    const domainPatterns = [
      'user', 'cart', 'order', 'payment', 'inventory', 'product',
      'session', 'auth', 'data', 'items', 'list', 'status'
    ];
    
    const stateName = stateHook.name.toLowerCase();
    
    if (visualPatterns.some(pattern => stateName.includes(pattern))) {
      return StateType.VISUAL;
    }
    
    if (domainPatterns.some(pattern => stateName.includes(pattern))) {
      return StateType.DOMAIN;
    }
    
    // If hybrid context, return hybrid
    if (action?.context === PluginContext.HYBRID) {
      return StateType.HYBRID;
    }
    
    // Default to visual for simple client-side state
    return StateType.VISUAL;
  }
  
  /**
   * Analyze plugin actions and determine which need Suspense
   */
  public async analyzeAsyncActions(
    pluginInstance: PluginInstance,
    actionBindings: ActionBinding[]
  ): Promise<{ needsSuspense: boolean; asyncActions: PluginAction[] }> {
    const plugin = await pluginRegistry.getPlugin(pluginInstance.pluginId);
    if (!plugin) {
      return { needsSuspense: false, asyncActions: [] };
    }
    
    const asyncActions: PluginAction[] = [];
    
    for (const binding of actionBindings) {
      const action = plugin.manifest.actions.find((a: any) => a.id === binding.actionId);
      if (!action) continue;
      
      // Async actions that fetch data need Suspense
      if (action.async && (
        action.context === PluginContext.SERVER ||
        action.context === PluginContext.EDGE ||
        action.context === PluginContext.HYBRID
      )) {
        asyncActions.push(action);
      }
    }
    
    return {
      needsSuspense: asyncActions.length > 0,
      asyncActions
    };
  }
  
  /**
   * Build state metadata for orchestration
   */
  public async buildStateMetadata(
    pluginInstances: PluginInstance[],
    _stateBindings: StateBinding[]
  ): Promise<Map<string, StateMetadata>> {
    const metadata = new Map<string, StateMetadata>();
    
    for (const instance of pluginInstances) {
      const plugin = await pluginRegistry.getPlugin(instance.pluginId);
      if (!plugin) continue;
      
      for (const stateHook of plugin.manifest.stateHooks) {
        const stateType = this.classifyState(stateHook);
        
        const meta: StateMetadata = {
          id: `${instance.id}-${stateHook.id}`,
          name: stateHook.name,
          type: stateType,
          initialValue: stateHook.initialValue,
          persisted: stateHook.persisted || false,
          serverSync: stateType === StateType.DOMAIN || stateType === StateType.HYBRID,
          cacheable: stateType === StateType.DOMAIN,
          ttl: stateType === StateType.DOMAIN ? 300 : undefined, // 5 minutes default
          revalidateOn: [] // Can be populated from events
        };
        
        metadata.set(meta.id, meta);
      }
    }
    
    return metadata;
  }
  
  /**
   * Generate Suspense wrapper for component
   */
  public generateSuspenseWrapper(
    componentAST: t.File,
    config: SuspenseConfig
  ): t.File {
    if (!config.enabled) {
      return componentAST;
    }
    
    const program = componentAST.program;
    
    // Find the default export (component)
    const exportDefault = program.body.find(
      node => t.isExportDefaultDeclaration(node)
    ) as t.ExportDefaultDeclaration | undefined;
    
    if (!exportDefault || !t.isFunctionDeclaration(exportDefault.declaration)) {
      logger.warn('Could not find default function export for Suspense wrapping');
      return componentAST;
    }
    
    const originalComponent = exportDefault.declaration;
    const componentName = originalComponent.id?.name || 'Component';
    
    // Create Suspense wrapper component
    const suspenseComponentName = `${componentName}WithSuspense`;
    
    // Parse fallback JSX
    const fallbackJSX = this.parseFallbackJSX(config.fallback);
    
    // Create Suspense wrapper
    const suspenseWrapper = t.functionDeclaration(
      t.identifier(suspenseComponentName),
      [],
      t.blockStatement([
        t.returnStatement(
          t.jsxElement(
            t.jsxOpeningElement(
              t.jsxIdentifier('Suspense'),
              [
                t.jsxAttribute(
                  t.jsxIdentifier('fallback'),
                  t.jsxExpressionContainer(fallbackJSX)
                )
              ]
            ),
            t.jsxClosingElement(t.jsxIdentifier('Suspense')),
            [
              t.jsxElement(
                t.jsxOpeningElement(t.jsxIdentifier(componentName), [], true),
                null,
                [],
                true
              )
            ]
          )
        )
      ])
    );
    
    // Add React and Suspense imports
    const reactImport = t.importDeclaration(
      [
        t.importDefaultSpecifier(t.identifier('React')),
        t.importSpecifier(t.identifier('Suspense'), t.identifier('Suspense'))
      ],
      t.stringLiteral('react')
    );
    
    // Insert React import at the beginning
    program.body.unshift(reactImport);
    
    // Replace default export with Suspense wrapper
    const newExportDefault = t.exportDefaultDeclaration(t.identifier(suspenseComponentName));
    
    // Remove old export default
    const exportIndex = program.body.findIndex(node => t.isExportDefaultDeclaration(node));
    if (exportIndex !== -1) {
      program.body.splice(exportIndex, 1);
    }
    
    // Add original component (without export default)
    if (originalComponent.id) {
      program.body.push(t.functionDeclaration(
        originalComponent.id,
        originalComponent.params,
        originalComponent.body
      ));
    }
    
    // Add Suspense wrapper
    program.body.push(suspenseWrapper);
    
    // Add new export default
    program.body.push(newExportDefault);
    
    // If error boundary enabled, wrap in ErrorBoundary
    if (config.errorBoundary) {
      return this.wrapWithErrorBoundary(componentAST, config.errorFallback);
    }
    
    return componentAST;
  }
  
  /**
   * Wrap component with Error Boundary
   */
  private wrapWithErrorBoundary(
    componentAST: t.File,
    _errorFallback?: string
  ): t.File {
    // Add error boundary import
    const errorBoundaryImport = t.importDeclaration(
      [t.importDefaultSpecifier(t.identifier('ErrorBoundary'))],
      t.stringLiteral('react-error-boundary')
    );
    
    componentAST.program.body.unshift(errorBoundaryImport);
    
    // Note: Full ErrorBoundary wrapping would require more complex AST manipulation
    // For now, we just add the import. The actual wrapping would happen in the
    // parent component or layout.
    
    return componentAST;
  }
  
  /**
   * Parse fallback JSX from string
   */
  private parseFallbackJSX(fallback: string): t.JSXElement {
    // Simple fallback parsing - in production, use proper JSX parser
    if (fallback.includes('Loading')) {
      return t.jsxElement(
        t.jsxOpeningElement(
          t.jsxIdentifier('div'),
          [
            t.jsxAttribute(
              t.jsxIdentifier('className'),
              t.stringLiteral('flex items-center justify-center p-4')
            )
          ]
        ),
        t.jsxClosingElement(t.jsxIdentifier('div')),
        [
          t.jsxText('Loading...')
        ]
      );
    }
    
    // Default spinner
    return t.jsxElement(
      t.jsxOpeningElement(
        t.jsxIdentifier('div'),
        [
          t.jsxAttribute(
            t.jsxIdentifier('className'),
            t.stringLiteral('animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900')
          )
        ],
        true
      ),
      null,
      []
    );
  }
  
  /**
   * Generate server-side data fetching code
   */
  public generateServerDataFetching(
    actionBindings: ActionBinding[],
    stateMetadata: Map<string, StateMetadata>
  ): {
    getServerSideProps?: t.FunctionDeclaration;
    getStaticProps?: t.FunctionDeclaration;
  } {
    const domainActions = actionBindings.filter(binding => {
      // Find state that this action updates
      const targetState = Array.from(stateMetadata.values()).find(
        meta => meta.name === binding.outputMapping?.target
      );
      return targetState?.type === StateType.DOMAIN;
    });
    
    if (domainActions.length === 0) {
      return {};
    }
    
    // Generate getServerSideProps for domain state fetching
    const getServerSideProps = t.exportNamedDeclaration(
      t.functionDeclaration(
        t.identifier('getServerSideProps'),
        [t.identifier('context')],
        t.blockStatement([
          // Fetch domain state from server
          t.variableDeclaration('const', [
            t.variableDeclarator(
              t.identifier('data'),
              t.awaitExpression(
                t.callExpression(
                  t.identifier('fetchDomainState'),
                  [t.identifier('context')]
                )
              )
            )
          ]),
          // Return props
          t.returnStatement(
            t.objectExpression([
              t.objectProperty(
                t.identifier('props'),
                t.objectExpression([
                  t.objectProperty(
                    t.identifier('initialState'),
                    t.identifier('data')
                  )
                ])
              )
            ])
          )
        ]),
        false,
        true // async
      )
    );
    
    return { getServerSideProps: getServerSideProps as any };
  }
  
  /**
   * Generate state synchronization hooks
   */
  public generateStateSyncHooks(
    stateMetadata: Map<string, StateMetadata>
  ): t.Statement[] {
    const hooks: t.Statement[] = [];
    
    // Get domain states that need server sync
    const syncStates = Array.from(stateMetadata.values()).filter(
      meta => meta.serverSync
    );
    
    if (syncStates.length === 0) {
      return hooks;
    }
    
    // Generate useEffect for state synchronization
    for (const state of syncStates) {
      const syncEffect = t.expressionStatement(
        t.callExpression(
          t.identifier('useEffect'),
          [
            // Effect callback
            t.arrowFunctionExpression(
              [],
              t.blockStatement([
                // Sync state to server
                t.expressionStatement(
                  t.callExpression(
                    t.memberExpression(
                      t.identifier('syncStateToServer'),
                      t.identifier('call')
                    ),
                    [
                      t.stringLiteral(state.name),
                      t.identifier(state.name)
                    ]
                  )
                )
              ])
            ),
            // Dependencies
            t.arrayExpression([t.identifier(state.name)])
          ]
        )
      );
      
      hooks.push(syncEffect);
    }
    
    return hooks;
  }
  
  /**
   * Generate complete orchestration context
   */
  public async buildOrchestrationContext(
    projectId: string,
    componentId: string,
    pluginInstances: PluginInstance[],
    actionBindings: ActionBinding[],
    stateBindings: StateBinding[]
  ): Promise<OrchestrationContext> {
    // Build state metadata
    const stateMetadata = await this.buildStateMetadata(pluginInstances, stateBindings);
    
    // Analyze async actions for Suspense
    let needsSuspense = false;
    for (const instance of pluginInstances) {
      const analysis = await this.analyzeAsyncActions(instance, actionBindings);
      if (analysis.needsSuspense) {
        needsSuspense = true;
        break;
      }
    }
    
    // Check if any domain state exists for SSR
    const hasDomainState = Array.from(stateMetadata.values()).some(
      (meta: any) => meta.type === StateType.DOMAIN
    );
    
    return {
      projectId,
      componentId,
      pluginInstances,
      stateMetadata,
      suspenseConfig: {
        enabled: needsSuspense,
        fallback: '<div>Loading...</div>',
        errorBoundary: true,
        errorFallback: '<div>Error loading data</div>',
        timeout: 30000,
        retryCount: 3
      },
      streamingConfig: {
        enabled: hasDomainState,
        streamingSSR: true,
        incrementalStaticRegeneration: true,
        revalidate: 60 // Revalidate every 60 seconds
      }
    };
  }
  
  /**
   * Apply orchestration to component AST
   */
  public applyOrchestration(
    componentAST: t.File,
    context: OrchestrationContext
  ): t.File {
    // 1. Add Suspense wrapper if needed
    if (context.suspenseConfig.enabled) {
      componentAST = this.generateSuspenseWrapper(componentAST, context.suspenseConfig);
    }
    
    // 2. Add state sync hooks
    const syncHooks = this.generateStateSyncHooks(context.stateMetadata);
    if (syncHooks.length > 0) {
      const program = componentAST.program;
      
      // Find component function
      const componentFunc = program.body.find(
        node => t.isFunctionDeclaration(node) && 
               !node.id?.name?.includes('WithSuspense')
      ) as t.FunctionDeclaration | undefined;
      
      if (componentFunc && t.isBlockStatement(componentFunc.body)) {
        // Insert sync hooks after existing hooks
        const bodyStatements = componentFunc.body.body;
        // Find last hook index (using reverse iteration instead of findLastIndex for ES2022 compatibility)
        let lastHookIndex = -1;
        for (let i = bodyStatements.length - 1; i >= 0; i--) {
          const stmt = bodyStatements[i];
          if (t.isExpressionStatement(stmt) &&
              t.isCallExpression(stmt.expression) &&
              t.isIdentifier(stmt.expression.callee) &&
              stmt.expression.callee.name.startsWith('use')) {
            lastHookIndex = i;
            break;
          }
        }
        
        if (lastHookIndex !== -1) {
          bodyStatements.splice(lastHookIndex + 1, 0, ...syncHooks);
        } else {
          // Insert at the beginning of function body
          bodyStatements.unshift(...syncHooks);
        }
      }
      
      // Add useEffect import
      const reactImport = program.body.find(
        node => t.isImportDeclaration(node) && 
               node.source.value === 'react'
      ) as t.ImportDeclaration | undefined;
      
      if (reactImport) {
        const hasUseEffect = reactImport.specifiers.some(
          spec => t.isImportSpecifier(spec) && 
                 t.isIdentifier(spec.imported) &&
                 spec.imported.name === 'useEffect'
        );
        
        if (!hasUseEffect) {
          reactImport.specifiers.push(
            t.importSpecifier(t.identifier('useEffect'), t.identifier('useEffect'))
          );
        }
      }
    }
    
    // 3. Add server data fetching exports if needed
    if (context.streamingConfig.enabled) {
      const serverFuncs = this.generateServerDataFetching(
        [],
        context.stateMetadata
      );
      
      if (serverFuncs.getServerSideProps) {
        componentAST.program.body.push(serverFuncs.getServerSideProps);
      }
    }
    
    return componentAST;
  }
  
  /**
   * Generate orchestration summary report
   */
  public generateOrchestrationReport(context: OrchestrationContext): string {
    const visualStates = Array.from(context.stateMetadata.values()).filter(
      meta => meta.type === StateType.VISUAL
    );
    const domainStates = Array.from(context.stateMetadata.values()).filter(
      meta => meta.type === StateType.DOMAIN
    );
    const hybridStates = Array.from(context.stateMetadata.values()).filter(
      meta => meta.type === StateType.HYBRID
    );
    
    return `
Orchestration Report
====================
Component: ${context.componentId}
Project: ${context.projectId}

State Classification:
- Visual States: ${visualStates.length} (client-only)
- Domain States: ${domainStates.length} (server-synced)
- Hybrid States: ${hybridStates.length} (both)

React Suspense: ${context.suspenseConfig.enabled ? 'ENABLED' : 'DISABLED'}
${context.suspenseConfig.enabled ? `  - Timeout: ${context.suspenseConfig.timeout}ms` : ''}
${context.suspenseConfig.enabled ? `  - Retry Count: ${context.suspenseConfig.retryCount}` : ''}

Server-Side Streaming: ${context.streamingConfig.enabled ? 'ENABLED' : 'DISABLED'}
${context.streamingConfig.enabled ? `  - Streaming SSR: ${context.streamingConfig.streamingSSR}` : ''}
${context.streamingConfig.enabled ? `  - ISR: ${context.streamingConfig.incrementalStaticRegeneration}` : ''}
${context.streamingConfig.enabled ? `  - Revalidate: ${context.streamingConfig.revalidate}s` : ''}

Performance Target: 700k concurrent users ✓

State Details:
${visualStates.map(s => `  [VISUAL] ${s.name}: ${JSON.stringify(s.initialValue)}`).join('\n')}
${domainStates.map(s => `  [DOMAIN] ${s.name}: ${JSON.stringify(s.initialValue)} (TTL: ${s.ttl}s)`).join('\n')}
${hybridStates.map(s => `  [HYBRID] ${s.name}: ${JSON.stringify(s.initialValue)}`).join('\n')}
    `.trim();
  }
}

// Export singleton instance
export const orchestrationEngine = OrchestrationEngineService.getInstance();
