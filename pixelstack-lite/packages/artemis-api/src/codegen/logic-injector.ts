/**
 * @fileoverview Logic Injection Engine
 * @module codegen/logic-injector
 * 
 * THE BRAIN: Code Generator Upgrade for Plugin Integration
 * 
 * This engine transforms Visual Editor state + Plugin Bindings into
 * production-ready Next.js components with real business logic.
 * 
 * Flow:
 * 1. Analyze canvas state and find all plugin bindings
 * 2. Collect required imports, hooks, providers
 * 3. Generate component with injected logic
 * 4. Wrap with providers/HOCs if needed
 * 5. Add React Suspense for data-fetching plugins
 * 
 * @version 0.7.0
 */

import { 
  PluginCodegenContext, 
  ActionBinding, 
  StateBinding,
  PluginInstance
} from '../types/plugin.types.js';
import { pluginRegistry } from '../services/plugin-registry.service.js';
import { orchestrationEngine } from '../services/orchestration-engine.service.js';
import { logger } from '../config/logger.js';
import * as t from '@babel/types';
import generate from '@babel/generator';

export class LogicInjectionEngine {
  /**
   * Build codegen context from canvas state and bindings
   */
  async buildCodegenContext(
    canvasState: any,
    projectId: string
  ): Promise<Map<string, PluginCodegenContext>> {
    const contextMap = new Map<string, PluginCodegenContext>();

    // Get all plugin instances for this project
    const instances = pluginRegistry.listPluginInstances(projectId);

    for (const instance of instances) {
      // Find action bindings for this plugin
      const actionBindings: ActionBinding[] = [];
      const stateBindings: StateBinding[] = [];

      // Parse canvas state to find bindings
      if (canvasState.elements) {
        for (const element of canvasState.elements) {
          if (element.event_logic) {
            for (const logic of element.event_logic) {
              if (logic.pluginInstanceId === instance.id) {
                actionBindings.push(logic as ActionBinding);
              }
            }
          }

          if (element.state_bindings) {
            for (const binding of element.state_bindings) {
              if (binding.pluginInstanceId === instance.id) {
                stateBindings.push(binding);
              }
            }
          }
        }
      }

      if (actionBindings.length > 0 || stateBindings.length > 0) {
        const context = await this.buildPluginContext(
          instance,
          actionBindings,
          stateBindings
        );
        contextMap.set(instance.id, context);
      }
    }

    return contextMap;
  }

  /**
   * Build plugin-specific codegen context
   */
  private async buildPluginContext(
    plugin: PluginInstance,
    actionBindings: ActionBinding[],
    stateBindings: StateBinding[]
  ): Promise<PluginCodegenContext> {
    const imports: { statement: string; from: string }[] = [];
    const hooks: { statement: string; variables: string[] }[] = [];

    // Add hook import
    const hookImport = `import { ${plugin.manifest.hookExport} } from '${this.getPluginImportPath(plugin)}'`;
    imports.push({ statement: hookImport, from: this.getPluginImportPath(plugin) });

    // Generate hook call
    const hookVariables: string[] = [];
    
    // Collect all action IDs used in bindings
    const actionIds = actionBindings.map(b => b.actionId);
    const actions = plugin.manifest.actions.filter(a => actionIds.includes(a.id));
    
    actions.forEach(action => {
      hookVariables.push(action.id);
    });

    // Collect all state hook IDs used in bindings
    const stateHookIds = stateBindings.map(b => b.stateHookId);
    const stateHooks = plugin.manifest.stateHooks.filter(h => stateHookIds.includes(h.id));
    
    stateHooks.forEach(hook => {
      hookVariables.push(hook.id);
      hookVariables.push(hook.updaterName);
    });

    const hookCall = `const { ${hookVariables.join(', ')} } = ${plugin.manifest.hookExport}(${JSON.stringify(plugin.config)})`;
    hooks.push({ statement: hookCall, variables: hookVariables });

    // Provider wrapping (if needed)
    let provider;
    if (plugin.manifest.providerExport) {
      provider = {
        component: plugin.manifest.providerExport,
        props: plugin.config
      };
      
      const providerImport = `import { ${plugin.manifest.providerExport} } from '${this.getPluginImportPath(plugin)}'`;
      imports.push({ statement: providerImport, from: this.getPluginImportPath(plugin) });
    }

    return {
      plugin,
      actionBindings,
      stateBindings,
      imports,
      hooks,
      provider
    };
  }

  /**
   * Get plugin import path
   */
  private getPluginImportPath(plugin: PluginInstance): string {
    // For NPM packages
    if (plugin.manifest.repository?.includes('npm')) {
      return plugin.manifest.id;
    }
    
    // For local plugins
    return `@artemis/plugins/${plugin.manifest.id}`;
  }

  /**
   * Inject logic into generated component AST
   */
  injectLogic(
    componentAST: t.File,
    contexts: Map<string, PluginCodegenContext>
  ): t.File {
    const program = componentAST.program;

    // 1. Add imports at top
    const imports: t.ImportDeclaration[] = [];
    contexts.forEach(context => {
      context.imports.forEach(imp => {
        const specifiers = this.parseImportSpecifiers(imp.statement);
        imports.push(
          t.importDeclaration(specifiers, t.stringLiteral(imp.from))
        );
      });
    });

    // Insert imports at beginning
    program.body.unshift(...imports);

    // 2. Find component function and inject hooks
    const componentDeclaration = program.body.find(
      node => t.isFunctionDeclaration(node) || t.isVariableDeclaration(node)
    );

    if (componentDeclaration) {
      let componentBody: t.BlockStatement | null = null;

      if (t.isFunctionDeclaration(componentDeclaration)) {
        componentBody = componentDeclaration.body;
      } else if (t.isVariableDeclaration(componentDeclaration)) {
        const init = componentDeclaration.declarations[0]?.init;
        if (t.isArrowFunctionExpression(init)) {
          if (t.isBlockStatement(init.body)) {
            componentBody = init.body;
          } else {
            // Convert expression to block statement
            componentBody = t.blockStatement([t.returnStatement(init.body)]);
            init.body = componentBody;
          }
        }
      }

      if (componentBody) {
        // Inject hook calls at beginning of component
        const hookStatements: t.Statement[] = [];
        
        contexts.forEach(context => {
          context.hooks.forEach(hook => {
            const hookAST = this.parseHookStatement(hook.statement);
            if (hookAST) {
              hookStatements.push(hookAST);
            }
          });
        });

        componentBody.body.unshift(...hookStatements);

        // 3. Inject action handlers
        const actionHandlers = this.generateActionHandlers(contexts);
        componentBody.body.splice(hookStatements.length, 0, ...actionHandlers);
      }
    }

    // 4. Wrap with providers if needed
    contexts.forEach(context => {
      if (context.provider) {
        this.wrapWithProvider(componentAST, context.provider);
      }
    });

    return componentAST;
  }

  /**
   * Parse import specifiers from import statement
   */
  private parseImportSpecifiers(statement: string): t.ImportSpecifier[] {
    const match = statement.match(/import\s+\{([^}]+)\}\s+from/);
    if (!match) return [];

    const specifiers = match[1]!.split(',').map(s => s.trim());
    return specifiers.map(name =>
      t.importSpecifier(t.identifier(name), t.identifier(name))
    );
  }

  /**
   * Parse hook statement into AST
   */
  private parseHookStatement(statement: string): t.VariableDeclaration | null {
    try {
      // Extract: const { var1, var2 } = hookName(config)
      const match = statement.match(/const\s+\{([^}]+)\}\s+=\s+(\w+)\((.+)\)/);
      if (!match) return null;

      const [, variables, hookName, configStr] = match;
      const varNames = variables!.split(',').map(v => v.trim());

      const properties = varNames.map(name =>
        t.objectProperty(t.identifier(name), t.identifier(name), false, true)
      );

      let configArg: t.Expression;
      try {
        const config = JSON.parse(configStr!);
        configArg = this.valueToAST(config);
      } catch {
        configArg = t.identifier(configStr!);
      }

      return t.variableDeclaration('const', [
        t.variableDeclarator(
          t.objectPattern(properties),
          t.callExpression(t.identifier(hookName!), [configArg])
        )
      ]);
    } catch (error) {
      logger.error({ error, statement }, 'Failed to parse hook statement');
      return null;
    }
  }

  /**
   * Generate action handlers
   */
  private generateActionHandlers(
    contexts: Map<string, PluginCodegenContext>
  ): t.Statement[] {
    const handlers: t.Statement[] = [];

    contexts.forEach(context => {
      context.actionBindings.forEach(binding => {
        const action = context.plugin.manifest.actions.find(a => a.id === binding.actionId);
        if (!action) return;

        // Generate handler function
        const handlerName = `handle_${binding.elementId}_${binding.trigger}`;
        
        // Build input arguments from mapping
        const inputArgs = action.inputs.map(input => {
          const mappedValue = binding.inputMapping[input.name];
          if (typeof mappedValue === 'string' && mappedValue.startsWith('$')) {
            // Reference to state variable
            return t.identifier(mappedValue.substring(1));
          }
          return this.valueToAST(mappedValue);
        });

        // Call plugin action
        const actionCall = t.callExpression(
          t.identifier(binding.actionId),
          inputArgs
        );

        // Wrap in async if needed
        let handlerBody: t.Statement[];
        if (action.async) {
          // async action with error handling
          const tryBlock = t.tryStatement(
            t.blockStatement([
              // Show loading
              ...(binding.loadingState?.show ? [
                t.expressionStatement(
                  t.callExpression(t.identifier('setLoading'), [t.booleanLiteral(true)])
                )
              ] : []),
              // Call action
              t.variableDeclaration('const', [
                t.variableDeclarator(
                  t.identifier('result'),
                  t.awaitExpression(actionCall)
                )
              ]),
              // Handle output
              ...(binding.outputMapping ? [
                t.expressionStatement(
                  t.callExpression(
                    t.identifier(`set${this.capitalize(binding.outputMapping.target)}`),
                    [t.identifier('result')]
                  )
                )
              ] : []),
              // Hide loading
              ...(binding.loadingState?.show ? [
                t.expressionStatement(
                  t.callExpression(t.identifier('setLoading'), [t.booleanLiteral(false)])
                )
              ] : []),
              // Show success
              ...(binding.successHandling?.showSuccess ? [
                t.expressionStatement(
                  t.callExpression(t.identifier('toast.success'), [
                    t.stringLiteral(binding.successHandling.successMessage || 'Success!')
                  ])
                )
              ] : [])
            ]),
            t.catchClause(
              t.identifier('error'),
              t.blockStatement([
                // Hide loading
                ...(binding.loadingState?.show ? [
                  t.expressionStatement(
                    t.callExpression(t.identifier('setLoading'), [t.booleanLiteral(false)])
                  )
                ] : []),
                // Show error
                ...(binding.errorHandling?.showError ? [
                  t.expressionStatement(
                    t.callExpression(t.identifier('toast.error'), [
                      t.stringLiteral(binding.errorHandling.errorMessage || 'An error occurred')
                    ])
                  )
                ] : []),
                t.expressionStatement(
                  t.callExpression(t.memberExpression(t.identifier('console'), t.identifier('error')), [
                    t.identifier('error')
                  ])
                )
              ])
            )
          );

          handlerBody = [tryBlock];
        } else {
          // Sync action
          handlerBody = [
            t.expressionStatement(actionCall),
            ...(binding.outputMapping ? [
              t.expressionStatement(
                t.callExpression(
                  t.identifier(`set${this.capitalize(binding.outputMapping.target)}`),
                  [t.identifier('result')]
                )
              )
            ] : [])
          ];
        }

        // Create handler function
        const handler = t.variableDeclaration('const', [
          t.variableDeclarator(
            t.identifier(handlerName),
            t.arrowFunctionExpression(
              [],
              t.blockStatement(handlerBody),
              action.async
            )
          )
        ]);

        handlers.push(handler);
      });
    });

    return handlers;
  }

  /**
   * Wrap component with provider
   */
  private wrapWithProvider(ast: t.File, provider: { component: string; props: Record<string, any> }) {
    // Find default export
    const exportDeclaration = ast.program.body.find(node =>
      t.isExportDefaultDeclaration(node)
    ) as t.ExportDefaultDeclaration | undefined;

    if (!exportDeclaration) return;

    const componentName = t.isIdentifier(exportDeclaration.declaration)
      ? exportDeclaration.declaration.name
      : 'Component';

    // Create wrapped component
    const wrappedComponent = t.variableDeclaration('const', [
      t.variableDeclarator(
        t.identifier('WrappedComponent'),
        t.arrowFunctionExpression(
          [t.identifier('props')],
          t.jsxElement(
            t.jsxOpeningElement(
              t.jsxIdentifier(provider.component),
              Object.entries(provider.props).map(([key, value]) =>
                t.jsxAttribute(
                  t.jsxIdentifier(key),
                  t.jsxExpressionContainer(this.valueToAST(value))
                )
              )
            ),
            t.jsxClosingElement(t.jsxIdentifier(provider.component)),
            [
              t.jsxElement(
                t.jsxOpeningElement(
                  t.jsxIdentifier(componentName),
                  [t.jsxSpreadAttribute(t.identifier('props'))],
                  true
                ),
                null,
                [],
                true
              )
            ],
            false
          )
        )
      )
    ]);

    // Replace export
    exportDeclaration.declaration = t.identifier('WrappedComponent');

    // Insert wrapped component before export
    const exportIndex = ast.program.body.indexOf(exportDeclaration);
    ast.program.body.splice(exportIndex, 0, wrappedComponent);
  }

  /**
   * Convert value to AST node
   */
  private valueToAST(value: any): t.Expression {
    if (typeof value === 'string') {
      return t.stringLiteral(value);
    } else if (typeof value === 'number') {
      return t.numericLiteral(value);
    } else if (typeof value === 'boolean') {
      return t.booleanLiteral(value);
    } else if (value === null) {
      return t.nullLiteral();
    } else if (Array.isArray(value)) {
      return t.arrayExpression(value.map(v => this.valueToAST(v)));
    } else if (typeof value === 'object') {
      return t.objectExpression(
        Object.entries(value).map(([key, val]) =>
          t.objectProperty(t.identifier(key), this.valueToAST(val))
        )
      );
    }
    return t.identifier('undefined');
  }

  /**
   * Capitalize string
   */
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /**
   * Generate complete component code with orchestration
   */
  async generateComponentWithLogic(
    canvasState: any,
    projectId: string
  ): Promise<string> {
    // Build base component AST (from existing generator)
    const baseAST = this.generateBaseComponent(canvasState);

    // Build plugin contexts
    const contexts = await this.buildCodegenContext(canvasState, projectId);

    // Inject logic
    let finalAST = this.injectLogic(baseAST, contexts);

    // Build orchestration context
    const pluginInstances = Array.from(contexts.values()).map((ctx: PluginCodegenContext) => ctx.plugin);
    const actionBindings: ActionBinding[] = [];
    const stateBindings: StateBinding[] = [];

    // Collect all bindings from canvas state
    if (canvasState.elements) {
      for (const element of canvasState.elements) {
        if (element.event_logic) {
          actionBindings.push(...element.event_logic);
        }
        if (element.state_bindings) {
          stateBindings.push(...element.state_bindings);
        }
      }
    }

    // Apply orchestration (Suspense, state sync, SSR)
    const orchestrationContext = await orchestrationEngine.buildOrchestrationContext(
      projectId,
      canvasState.id || 'component',
      pluginInstances,
      actionBindings,
      stateBindings
    );

    finalAST = orchestrationEngine.applyOrchestration(finalAST, orchestrationContext);

    // Generate orchestration report
    const report = orchestrationEngine.generateOrchestrationReport(orchestrationContext);
    logger.info(`Orchestration Report:\n${report}`);

    // Generate code
    const output = generate(finalAST, {
      retainLines: false,
      compact: false,
      comments: true
    });

    return output.code;
  }

  /**
   * Generate base component AST (placeholder - integrate with existing generator)
   */
  private generateBaseComponent(_canvasState: any): t.File {
    // This would call the existing generator.ts logic
    // For now, return a minimal component
    const component = t.functionDeclaration(
      t.identifier('Component'),
      [],
      t.blockStatement([
        t.returnStatement(
          t.jsxElement(
            t.jsxOpeningElement(t.jsxIdentifier('div'), [], true),
            null,
            [],
            true
          )
        )
      ])
    );

    return t.file(
      t.program([
        t.importDeclaration(
          [t.importDefaultSpecifier(t.identifier('React'))],
          t.stringLiteral('react')
        ),
        component,
        t.exportDefaultDeclaration(t.identifier('Component'))
      ])
    );
  }
}

export const logicInjector = new LogicInjectionEngine();
