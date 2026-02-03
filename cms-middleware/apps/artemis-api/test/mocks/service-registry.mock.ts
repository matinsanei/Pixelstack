/**
 * @fileoverview Mock Service Registry
 * @module test/mocks/service-registry
 * 
 * Centralized mock registry to simulate any logic plugin
 * without executing actual network calls
 */

import { vi } from 'vitest';

export interface MockPlugin {
  id: string;
  name: string;
  version: string;
  type: 'data-fetching' | 'state-management' | 'validation' | 'custom';
  execute: (context: any) => Promise<any>;
  stateHooks?: MockStateHook[];
  actions?: MockAction[];
}

export interface MockStateHook {
  id: string;
  name: string;
  initialValue: any;
  persisted?: boolean;
}

export interface MockAction {
  id: string;
  name: string;
  async: boolean;
  requiresAuth?: boolean;
  context: 'client' | 'server' | 'edge' | 'hybrid';
}

/**
 * Mock Service Registry
 */
export class MockServiceRegistry {
  private static instance: MockServiceRegistry;
  private plugins: Map<string, MockPlugin> = new Map();
  private executionLog: Array<{ pluginId: string; context: any; result: any }> = [];

  private constructor() {
    this.registerDefaultPlugins();
  }

  public static getInstance(): MockServiceRegistry {
    if (!MockServiceRegistry.instance) {
      MockServiceRegistry.instance = new MockServiceRegistry();
    }
    return MockServiceRegistry.instance;
  }

  /**
   * Register default mock plugins
   */
  private registerDefaultPlugins(): void {
    // Mock Strapi Data Fetcher
    this.register({
      id: 'strapi-fetcher',
      name: 'Strapi Data Fetcher',
      version: '1.0.0',
      type: 'data-fetching',
      execute: vi.fn(async (_context) => {
        // Simulate network delay
        await new Promise((resolve) => setTimeout(resolve, 10));
        return {
          data: {
            title: 'Mocked Strapi Data',
            content: 'This is mock content from Strapi',
          },
        };
      }),
      stateHooks: [
        {
          id: 'strapi-data',
          name: 'strapiData',
          initialValue: null,
          persisted: false,
        },
      ],
      actions: [
        {
          id: 'fetch-strapi',
          name: 'fetchStrapiData',
          async: true,
          requiresAuth: false,
          context: 'server',
        },
      ],
    });

    // Mock Saleor Cart Plugin
    this.register({
      id: 'saleor-cart',
      name: 'Saleor Cart Manager',
      version: '1.0.0',
      type: 'state-management',
      execute: vi.fn(async (_context) => {
        return {
          items: [],
          total: 0,
          currency: 'USD',
        };
      }),
      stateHooks: [
        {
          id: 'cart-items',
          name: 'cartItems',
          initialValue: [],
          persisted: true,
        },
        {
          id: 'cart-total',
          name: 'cartTotal',
          initialValue: 0,
          persisted: false,
        },
      ],
      actions: [
        {
          id: 'add-to-cart',
          name: 'addToCart',
          async: true,
          requiresAuth: false,
          context: 'hybrid',
        },
        {
          id: 'remove-from-cart',
          name: 'removeFromCart',
          async: false,
          requiresAuth: false,
          context: 'client',
        },
      ],
    });

    // Mock Form Validation Plugin
    this.register({
      id: 'form-validator',
      name: 'Form Validator',
      version: '1.0.0',
      type: 'validation',
      execute: vi.fn(async (context) => {
        const { field, value, rules } = context;
        const errors: string[] = [];

        if (rules.required && !value) {
          errors.push(`${field} is required`);
        }
        if (rules.minLength && value.length < rules.minLength) {
          errors.push(`${field} must be at least ${rules.minLength} characters`);
        }
        if (rules.pattern && !rules.pattern.test(value)) {
          errors.push(`${field} format is invalid`);
        }

        return {
          valid: errors.length === 0,
          errors,
        };
      }),
      stateHooks: [
        {
          id: 'form-errors',
          name: 'formErrors',
          initialValue: {},
          persisted: false,
        },
      ],
      actions: [
        {
          id: 'validate-field',
          name: 'validateField',
          async: false,
          requiresAuth: false,
          context: 'client',
        },
      ],
    });

    // Mock Modal State Plugin (Visual State)
    this.register({
      id: 'modal-manager',
      name: 'Modal Manager',
      version: '1.0.0',
      type: 'state-management',
      execute: vi.fn(async (context) => {
        return {
          isOpen: context.isOpen ?? false,
        };
      }),
      stateHooks: [
        {
          id: 'modal-open',
          name: 'isModalOpen',
          initialValue: false,
          persisted: false,
        },
      ],
      actions: [
        {
          id: 'toggle-modal',
          name: 'toggleModal',
          async: false,
          requiresAuth: false,
          context: 'client',
        },
      ],
    });

    // Mock Authentication Plugin (Domain State)
    this.register({
      id: 'auth-manager',
      name: 'Authentication Manager',
      version: '1.0.0',
      type: 'state-management',
      execute: vi.fn(async (context) => {
        return {
          user: context.token ? { id: '1', email: 'test@example.com' } : null,
          isAuthenticated: !!context.token,
        };
      }),
      stateHooks: [
        {
          id: 'current-user',
          name: 'currentUser',
          initialValue: null,
          persisted: true,
        },
        {
          id: 'is-authenticated',
          name: 'isAuthenticated',
          initialValue: false,
          persisted: false,
        },
      ],
      actions: [
        {
          id: 'login',
          name: 'login',
          async: true,
          requiresAuth: false,
          context: 'server',
        },
        {
          id: 'logout',
          name: 'logout',
          async: true,
          requiresAuth: true,
          context: 'server',
        },
      ],
    });
  }

  /**
   * Register a mock plugin
   */
  public register(plugin: MockPlugin): void {
    this.plugins.set(plugin.id, plugin);
  }

  /**
   * Get a mock plugin by ID
   */
  public get(pluginId: string): MockPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  /**
   * Execute a mock plugin
   */
  public async execute(pluginId: string, context: any): Promise<any> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error(`Mock plugin not found: ${pluginId}`);
    }

    const result = await plugin.execute(context);
    
    // Log execution for testing
    this.executionLog.push({
      pluginId,
      context,
      result,
    });

    return result;
  }

  /**
   * Get all registered plugins
   */
  public getAll(): MockPlugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * Get plugins by type
   */
  public getByType(type: MockPlugin['type']): MockPlugin[] {
    return Array.from(this.plugins.values()).filter((p) => p.type === type);
  }

  /**
   * Get execution log (for testing assertions)
   */
  public getExecutionLog(): Array<{ pluginId: string; context: any; result: any }> {
    return this.executionLog;
  }

  /**
   * Clear execution log
   */
  public clearExecutionLog(): void {
    this.executionLog = [];
  }

  /**
   * Reset all plugins and execution log
   */
  public reset(): void {
    this.plugins.clear();
    this.executionLog = [];
    this.registerDefaultPlugins();
  }

  /**
   * Check if a plugin was executed
   */
  public wasExecuted(pluginId: string): boolean {
    return this.executionLog.some((log) => log.pluginId === pluginId);
  }

  /**
   * Get execution count for a plugin
   */
  public getExecutionCount(pluginId: string): number {
    return this.executionLog.filter((log) => log.pluginId === pluginId).length;
  }
}

/**
 * Singleton instance export
 */
export const mockServiceRegistry = MockServiceRegistry.getInstance();

/**
 * Helper function to create a custom mock plugin
 */
export function createMockPlugin(overrides: Partial<MockPlugin> & { id: string }): MockPlugin {
  return {
    name: overrides.name || 'Custom Mock Plugin',
    version: overrides.version || '1.0.0',
    type: overrides.type || 'custom',
    execute: overrides.execute || vi.fn(async () => ({})),
    stateHooks: overrides.stateHooks || [],
    actions: overrides.actions || [],
    ...overrides,
  };
}
