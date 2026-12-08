/**
 * @fileoverview Scope-Aware Variable Resolver
 * @module utils/scope-resolver
 * 
 * Handles {{variable}} resolution with local/global scope awareness
 * and safe fallback generation.
 */

import * as t from '@babel/types';

export interface ScopeContext {
  type: 'global' | 'loop-item' | 'component';
  variableName?: string; // For loop items: 'item', 'product', etc.
  parentScope?: ScopeContext;
}

export class ScopeResolver {
  private scopeStack: ScopeContext[] = [];

  constructor() {
    // Initialize with global scope
    this.scopeStack.push({ type: 'global' });
  }

  /**
   * Enter a new scope (e.g., map loop)
   */
  enterScope(type: ScopeContext['type'], variableName?: string): void {
    this.scopeStack.push({
      type,
      variableName,
      parentScope: this.getCurrentScope(),
    });
  }

  /**
   * Exit current scope
   */
  exitScope(): void {
    if (this.scopeStack.length > 1) {
      this.scopeStack.pop();
    }
  }

  /**
   * Get current scope
   */
  getCurrentScope(): ScopeContext {
    return this.scopeStack[this.scopeStack.length - 1];
  }

  /**
   * Check if we're inside a loop
   */
  isInLoop(): boolean {
    return this.scopeStack.some(scope => scope.type === 'loop-item');
  }

  /**
   * Get loop item variable name
   */
  getLoopItemName(): string | undefined {
    for (let i = this.scopeStack.length - 1; i >= 0; i--) {
      if (this.scopeStack[i].type === 'loop-item') {
        return this.scopeStack[i].variableName;
      }
    }
    return undefined;
  }

  /**
   * Resolve {{variable}} to safe AST node with fallback
   * 
   * Examples:
   * - {{title}} in global scope → data?.title || 'No Title'
   * - {{name}} in loop scope → item?.name || 'Unknown'
   * - {{product.price}} → item?.product?.price || 0
   */
  resolveVariable(
    variablePath: string,
    fallbackValue?: string | number
  ): t.Expression {
    const parts = variablePath.split('.');
    const currentScope = this.getCurrentScope();

    // Determine base object
    let baseObject: string;
    if (currentScope.type === 'loop-item' && currentScope.variableName) {
      baseObject = currentScope.variableName;
    } else {
      baseObject = 'data';
    }

    // Build safe member expression: data?.prop1?.prop2
    let expression: t.Expression = t.identifier(baseObject);

    for (const part of parts) {
      expression = t.optionalMemberExpression(
        expression,
        t.identifier(part),
        false,
        true // optional chaining
      );
    }

    // Add fallback with logical OR
    if (fallbackValue !== undefined) {
      const fallback = typeof fallbackValue === 'string'
        ? t.stringLiteral(fallbackValue)
        : t.numericLiteral(fallbackValue);

      return t.logicalExpression('||', expression, fallback);
    }

    return expression;
  }

  /**
   * Resolve multiple variables in a template string
   * 
   * Example: "Hello {{name}}, you have {{count}} items"
   * → `Hello ${data?.name || 'User'}, you have ${data?.count || 0} items`
   */
  resolveTemplate(
    template: string,
    defaultFallbacks: Record<string, string | number> = {}
  ): t.TemplateLiteral {
    const regex = /\{\{([^}]+)\}\}/g;
    const parts: string[] = [];
    const expressions: t.Expression[] = [];
    
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(template)) !== null) {
      // Add text before the variable
      if (match.index > lastIndex) {
        parts.push(template.slice(lastIndex, match.index));
      }

      // Add the variable expression
      const variableName = match[1].trim();
      const fallback = defaultFallbacks[variableName];
      expressions.push(this.resolveVariable(variableName, fallback));
      
      parts.push(''); // Placeholder for expression
      lastIndex = regex.lastIndex;
    }

    // Add remaining text
    if (lastIndex < template.length) {
      parts.push(template.slice(lastIndex));
    }

    return t.templateLiteral(
      parts.map(part => t.templateElement({ raw: part, cooked: part })),
      expressions
    );
  }

  /**
   * Check if a string contains variable bindings
   */
  hasVariables(text: string): boolean {
    return /\{\{[^}]+\}\}/.test(text);
  }

  /**
   * Extract all variable names from a template
   */
  extractVariables(template: string): string[] {
    const regex = /\{\{([^}]+)\}\}/g;
    const variables: string[] = [];
    let match: RegExpExecArray | null;

    while ((match = regex.exec(template)) !== null) {
      variables.push(match[1].trim());
    }

    return variables;
  }

  /**
   * Generate safe prop access code
   * Used for determining what props the component needs
   */
  generatePropInterface(variables: string[]): Record<string, string> {
    const props: Record<string, string> = {};

    for (const variable of variables) {
      const parts = variable.split('.');
      const rootVar = parts[0];
      
      // Infer type from variable name or default to string
      let type = 'string';
      if (rootVar.includes('count') || rootVar.includes('total') || rootVar.includes('price')) {
        type = 'number';
      } else if (rootVar.includes('is') || rootVar.includes('has') || rootVar.includes('enabled')) {
        type = 'boolean';
      }

      props[rootVar] = type;
    }

    return props;
  }

  /**
   * Reset scope stack
   */
  reset(): void {
    this.scopeStack = [{ type: 'global' }];
  }
}

/**
 * Singleton instance
 */
export const scopeResolver = new ScopeResolver();
