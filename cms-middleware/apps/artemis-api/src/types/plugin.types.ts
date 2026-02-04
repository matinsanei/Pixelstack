/**
 * @fileoverview Artemis Logic-Bridge (ALB) - Plugin Contract Definition
 * @module types/plugin
 * 
 * THE FINAL FRONTIER: Plugin Manifest Schema for External Business Logic
 * 
 * This defines the strict contract for Logic Plugins that integrate with Artemis.
 * Plugins are BLACK BOXES - we only know how to talk to them, not how they work.
 * 
 * Examples:
 * - Payment Plugin: Stripe, PayPal, Razorpay
 * - Auth Plugin: NextAuth, Clerk, Auth0
 * - Cart Plugin: Saleor, Shopify, WooCommerce
 * - Analytics Plugin: Google Analytics, Mixpanel, Segment
 * 
 * @version 0.7.0
 * @author Artemis Core Team
 */

import { z } from 'zod';

// ==================
// Plugin Manifest Schema
// ==================

/**
 * Plugin Types - Categories of business logic
 */
export enum PluginType {
  AUTH = 'auth',
  PAYMENT = 'payment',
  CART = 'cart',
  ANALYTICS = 'analytics',
  CMS = 'cms',
  DATABASE = 'database',
  NOTIFICATION = 'notification',
  SEARCH = 'search',
  MEDIA = 'media',
  CUSTOM = 'custom'
}

/**
 * Plugin Execution Context
 * - CLIENT: Runs in browser (React hooks)
 * - SERVER: Runs on server (API routes)
 * - EDGE: Runs on edge (middleware)
 * - HYBRID: Can run on both client and server
 */
export enum PluginContext {
  CLIENT = 'client',
  SERVER = 'server',
  EDGE = 'edge',
  HYBRID = 'hybrid'
}

/**
 * Data Types for Plugin I/O
 */
export enum PluginDataType {
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  OBJECT = 'object',
  ARRAY = 'array',
  FILE = 'file',
  DATE = 'date',
  ANY = 'any'
}

/**
 * Plugin Action - Represents a callable function
 */
export interface PluginAction {
  /** Unique action identifier (e.g., "initiate_payment") */
  id: string;
  
  /** Human-readable action name */
  name: string;
  
  /** Action description for UI tooltips */
  description: string;
  
  /** Input parameters */
  inputs: PluginParameter[];
  
  /** Output type */
  output: PluginParameter;
  
  /** Is this an async action? (requires await) */
  async: boolean;
  
  /** Requires authentication? */
  requiresAuth: boolean;
  
  /** Context where this action can run */
  context: PluginContext;
  
  /** Rate limit (calls per minute) */
  rateLimit?: number;
  
  /** Timeout in milliseconds */
  timeout?: number;
  
  /** Tags for categorization */
  tags?: string[];
}

/**
 * Plugin Parameter - Input/Output definition
 */
export interface PluginParameter {
  /** Parameter name */
  name: string;
  
  /** Parameter type */
  type: PluginDataType;
  
  /** Is this parameter required? */
  required: boolean;
  
  /** Default value */
  defaultValue?: any;
  
  /** Parameter description */
  description?: string;
  
  /** Validation schema (Zod schema as JSON) */
  validation?: Record<string, any>;
  
  /** Example value */
  example?: any;
}

/**
 * Plugin State Hook - Reactive state management
 */
export interface PluginStateHook {
  /** Hook identifier (e.g., "payment_status") */
  id: string;
  
  /** Human-readable hook name */
  name: string;
  
  /** Hook description */
  description: string;
  
  /** State data type */
  type: PluginDataType;
  
  /** Initial state value */
  initialValue: any;
  
  /** Is this state persisted? (localStorage/sessionStorage) */
  persisted: boolean;
  
  /** Persistence key */
  persistenceKey?: string;
  
  /** React Hook name (e.g., "usePaymentStatus") */
  hookName: string;
  
  /** Update function name (e.g., "setPaymentStatus") */
  updaterName: string;
}

/**
 * Plugin Event - External events the plugin can emit
 */
export interface PluginEvent {
  /** Event identifier (e.g., "payment_completed") */
  id: string;
  
  /** Event name */
  name: string;
  
  /** Event description */
  description: string;
  
  /** Event payload type */
  payload: PluginParameter;
  
  /** Can this event trigger state updates? */
  triggersStateUpdate: boolean;
}

/**
 * Plugin Dependency - External packages required
 */
export interface PluginDependency {
  /** Package name (e.g., "stripe") */
  package: string;
  
  /** Version constraint (e.g., "^10.0.0") */
  version: string;
  
  /** Is this a dev dependency? */
  dev: boolean;
  
  /** Optional dependency? */
  optional: boolean;
}

/**
 * Plugin Environment Variable
 */
export interface PluginEnvVariable {
  /** Variable name (e.g., "STRIPE_SECRET_KEY") */
  name: string;
  
  /** Variable description */
  description: string;
  
  /** Is this variable required? */
  required: boolean;
  
  /** Default value (for development) */
  defaultValue?: string;
  
  /** Is this a secret? (should be encrypted) */
  secret: boolean;
  
  /** Example value */
  example?: string;
}

/**
 * Plugin Configuration Schema
 */
export interface PluginConfigSchema {
  /** Config field name */
  name: string;
  
  /** Field type */
  type: PluginDataType;
  
  /** Is this field required? */
  required: boolean;
  
  /** Default value */
  defaultValue?: any;
  
  /** Field description */
  description?: string;
  
  /** Validation schema */
  validation?: Record<string, any>;
}

/**
 * Plugin Manifest - The complete plugin definition
 * 
 * This is the contract that every Logic Plugin must implement.
 */
export interface PluginManifest {
  // ==================
  // Identity
  // ==================
  
  /** Plugin unique identifier (e.g., "stripe-payment") */
  id: string;
  
  /** Plugin display name (UI friendly) */
  displayName?: string;
  
  /** Plugin category */
  category?: string;

  /** Plugin name (machine name) */
  name: string;
  
  /** Plugin version (semantic versioning) */
  version: string;
  
  /** Plugin description */
  description: string;
  
  /** Plugin author/organization */
  author: string;
  
  /** Plugin homepage URL */
  homepage?: string;
  
  /** Plugin repository URL */
  repository?: string;
  
  /** Plugin license (e.g., "MIT", "Apache-2.0") */
  license: string;
  
  /** Plugin type/category */
  type: PluginType;
  
  /** Plugin tags for search/discovery */
  tags: string[];
  
  /** Plugin icon URL or emoji */
  icon?: string;
  
  // ==================
  // Technical Specification
  // ==================
  
  /** Execution context */
  context: PluginContext;
  
  /** Plugin actions (callable functions) */
  actions: PluginAction[];
  
  /** Plugin state hooks (reactive state) */
  stateHooks: PluginStateHook[];
  
  /** Plugin events (external events) */
  events: PluginEvent[];
  
  /** NPM dependencies */
  dependencies: PluginDependency[];
  
  /** Environment variables */
  envVariables: PluginEnvVariable[];
  
  /** Configuration schema */
  configSchema: PluginConfigSchema[];
  
  // ==================
  // Integration
  // ==================
  
  /** React Hook export name (e.g., "useStripePayment") */
  hookExport: string;
  
  /** Higher-Order Component export (e.g., "withStripeProvider") */
  hocExport?: string;
  
  /** Provider component export (e.g., "StripeProvider") */
  providerExport?: string;
  
  /** Plugin initialization function */
  initFunction?: string;
  
  /** Plugin cleanup function */
  cleanupFunction?: string;
  
  /** Server-side handler export (for API routes) */
  serverHandlerExport?: string;
  
  /** Edge handler export (for middleware) */
  edgeHandlerExport?: string;
  
  // ==================
  // Metadata
  // ==================
  
  /** Compatible Artemis versions (e.g., "^0.7.0") */
  artemisVersion: string;
  
  /** Compatible Next.js versions (e.g., "^14.0.0") */
  nextjsVersion?: string;
  
  /** Compatible React versions (e.g., "^18.0.0") */
  reactVersion?: string;
  
  /** Plugin documentation URL */
  documentation?: string;

  /** Plugin UI Props (for Component Plugins) */
  props?: Record<string, any>;

  /** Plugin static configuration */
  config?: Record<string, any>;
  
  /** Plugin changelog URL */
  changelog?: string;
  
  /** Plugin examples URL */
  examples?: string;
  
  /** Support URL */
  support?: string;
  
  /** Installation instructions */
  installation?: string;
  
  /** Created timestamp */
  createdAt?: string;
  
  /** Updated timestamp */
  updatedAt?: string;
  
  /** Is this plugin verified by Artemis team? */
  verified?: boolean;
  
  /** Plugin download count */
  downloads?: number;
  
  /** Plugin rating (0-5) */
  rating?: number;
}

// ==================
// Plugin Instance (Runtime)
// ==================

/**
 * Plugin Instance - Installed and configured plugin
 */
export interface PluginInstance {
  /** Instance unique identifier */
  id: string;
  
  /** Reference to plugin manifest */
  pluginId: string;
  
  /** Plugin manifest */
  manifest: PluginManifest;
  
  /** Instance configuration */
  config: Record<string, any>;
  
  /** Environment variables (encrypted) */
  env: Record<string, string>;
  
  /** Is this plugin enabled? */
  enabled: boolean;
  
  /** Plugin installation status */
  status: 'installing' | 'installed' | 'failed' | 'updating' | 'uninstalling';
  
  /** Installation error (if failed) */
  error?: string;
  
  /** Installed version */
  installedVersion: string;
  
  /** Installation timestamp */
  installedAt: string;
  
  /** Last updated timestamp */
  updatedAt: string;
  
  /** Project/workspace ID */
  projectId: string;
  
  /** Usage statistics */
  stats?: {
    actionCalls: number;
    lastUsed: string;
    errorCount: number;
  };
}

// ==================
// Plugin Registry Entry
// ==================

/**
 * Plugin Registry Entry - Plugin in the central registry
 */
export interface PluginRegistryEntry {
  /** Registry entry ID */
  id: string;
  
  /** Plugin manifest */
  manifest: PluginManifest;
  
  /** Plugin source type */
  sourceType: 'npm' | 'github' | 'strapi' | 'local';
  
  /** Plugin source URL */
  sourceUrl: string;
  
  /** Is this plugin published? */
  published: boolean;
  
  /** Registry timestamp */
  registeredAt: string;
  
  /** Last sync timestamp */
  syncedAt: string;
  
  /** Plugin versions available */
  versions: string[];
  
  /** Latest version */
  latestVersion: string;
  
  /** Is this plugin deprecated? */
  deprecated?: boolean;
  
  /** Deprecation message */
  deprecationMessage?: string;
}

// ==================
// Action Binding (UI → Plugin)
// ==================

/**
 * Action Binding - Maps UI element to Plugin Action
 */
export interface ActionBinding {
  /** Binding ID */
  id: string;
  
  /** UI element ID */
  elementId: string;
  
  /** UI event trigger (e.g., "onClick", "onSubmit") */
  trigger: string;
  
  /** Plugin instance ID */
  pluginInstanceId: string;
  
  /** Plugin action ID */
  actionId: string;
  
  /** Input parameter mapping (UI state → plugin inputs) */
  inputMapping: Record<string, string | any>;
  
  /** Output handling (plugin output → UI state) */
  outputMapping?: {
    /** Target state variable */
    target: string;
    
    /** Transform function */
    transform?: string;
  };
  
  /** Error handling */
  errorHandling?: {
    /** Show error message? */
    showError: boolean;
    
    /** Error message template */
    errorMessage?: string;
    
    /** Retry count */
    retryCount?: number;
  };
  
  /** Loading state */
  loadingState?: {
    /** Show loading indicator? */
    show: boolean;
    
    /** Loading message */
    message?: string;
  };
  
  /** Success handling */
  successHandling?: {
    /** Show success message? */
    showSuccess: boolean;
    
    /** Success message template */
    successMessage?: string;
    
    /** Redirect URL */
    redirectUrl?: string;
  };
}

// ==================
// State Binding (Plugin State → UI)
// ==================

/**
 * State Binding - Maps Plugin State to UI State
 */
export interface StateBinding {
  /** Binding ID */
  id: string;
  
  /** UI element ID */
  elementId: string;
  
  /** Plugin instance ID */
  pluginInstanceId: string;
  
  /** Plugin state hook ID */
  stateHookId: string;
  
  /** UI property to bind (e.g., "disabled", "className", "children") */
  uiProperty: string;
  
  /** Transform function (plugin state → UI property) */
  transform?: string;
  
  /** Is this a two-way binding? */
  twoWay: boolean;
}

// ==================
// Code Generation Context
// ==================

/**
 * Plugin Code Generation Context
 * Used by generator.ts to inject plugin logic into generated code
 */
export interface PluginCodegenContext {
  /** Plugin instance */
  plugin: PluginInstance;
  
  /** Action bindings for this component */
  actionBindings: ActionBinding[];
  
  /** State bindings for this component */
  stateBindings: StateBinding[];
  
  /** Required imports */
  imports: {
    /** Import statement */
    statement: string;
    
    /** From package */
    from: string;
  }[];
  
  /** Provider wrapping (if needed) */
  provider?: {
    /** Provider component name */
    component: string;
    
    /** Provider props */
    props: Record<string, any>;
  };
  
  /** Hook calls to inject */
  hooks: {
    /** Hook call statement */
    statement: string;
    
    /** Destructured variables */
    variables: string[];
  }[];
  
  /** Effect hooks (useEffect) */
  effects?: {
    /** Effect body */
    body: string;
    
    /** Dependencies */
    deps: string[];
  }[];
}

// ==================
// Zod Validation Schemas
// ==================

export const PluginParameterSchema = z.object({
  name: z.string(),
  type: z.nativeEnum(PluginDataType),
  required: z.boolean(),
  defaultValue: z.any().optional(),
  description: z.string().optional(),
  validation: z.record(z.string(), z.any()).optional(),
  example: z.any().optional()
});

export const PluginActionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  inputs: z.array(PluginParameterSchema),
  output: PluginParameterSchema,
  async: z.boolean(),
  requiresAuth: z.boolean(),
  context: z.nativeEnum(PluginContext),
  rateLimit: z.number().optional(),
  timeout: z.number().optional(),
  tags: z.array(z.string()).optional()
});

export const PluginStateHookSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  type: z.nativeEnum(PluginDataType),
  initialValue: z.any(),
  persisted: z.boolean(),
  persistenceKey: z.string().optional(),
  hookName: z.string(),
  updaterName: z.string()
});

export const PluginEventSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  payload: PluginParameterSchema,
  triggersStateUpdate: z.boolean()
});

export const PluginDependencySchema = z.object({
  package: z.string(),
  version: z.string(),
  dev: z.boolean(),
  optional: z.boolean()
});

export const PluginEnvVariableSchema = z.object({
  name: z.string(),
  description: z.string(),
  required: z.boolean(),
  defaultValue: z.string().optional(),
  secret: z.boolean(),
  example: z.string().optional()
});

export const PluginConfigSchemaSchema = z.object({
  name: z.string(),
  type: z.nativeEnum(PluginDataType),
  required: z.boolean(),
  defaultValue: z.any().optional(),
  description: z.string().optional(),
  validation: z.record(z.string(), z.any()).optional()
});

export const PluginManifestSchema = z.object({
  id: z.string(),
  displayName: z.string().optional(),
  category: z.string().optional(),
  name: z.string(),
  version: z.string(),
  description: z.string(),
  author: z.string(),
  homepage: z.string().optional(),
  repository: z.string().optional(),
  license: z.string(),
  type: z.nativeEnum(PluginType),
  tags: z.array(z.string()),
  icon: z.string().optional(),
  context: z.nativeEnum(PluginContext),
  actions: z.array(PluginActionSchema),
  stateHooks: z.array(PluginStateHookSchema),
  events: z.array(PluginEventSchema),
  dependencies: z.array(PluginDependencySchema),
  envVariables: z.array(PluginEnvVariableSchema),
  configSchema: z.array(PluginConfigSchemaSchema),
  hookExport: z.string(),
  hocExport: z.string().optional(),
  providerExport: z.string().optional(),
  initFunction: z.string().optional(),
  cleanupFunction: z.string().optional(),
  serverHandlerExport: z.string().optional(),
  edgeHandlerExport: z.string().optional(),
  artemisVersion: z.string(),
  nextjsVersion: z.string().optional(),
  reactVersion: z.string().optional(),
  documentation: z.string().optional(),
  props: z.record(z.string(), z.any()).optional(),
  config: z.record(z.string(), z.any()).optional(),
  changelog: z.string().optional(),
  examples: z.string().optional(),
  support: z.string().optional(),
  installation: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  verified: z.boolean().optional(),
  downloads: z.number().optional(),
  rating: z.number().optional()
});

export const ActionBindingSchema = z.object({
  id: z.string(),
  elementId: z.string(),
  trigger: z.string(),
  pluginInstanceId: z.string(),
  actionId: z.string(),
  inputMapping: z.record(z.string(), z.any()),
  outputMapping: z.object({
    target: z.string(),
    transform: z.string().optional()
  }).optional(),
  errorHandling: z.object({
    showError: z.boolean(),
    errorMessage: z.string().optional(),
    retryCount: z.number().optional()
  }).optional(),
  loadingState: z.object({
    show: z.boolean(),
    message: z.string().optional()
  }).optional(),
  successHandling: z.object({
    showSuccess: z.boolean(),
    successMessage: z.string().optional(),
    redirectUrl: z.string().optional()
  }).optional()
});

export const StateBindingSchema = z.object({
  id: z.string(),
  elementId: z.string(),
  pluginInstanceId: z.string(),
  stateHookId: z.string(),
  uiProperty: z.string(),
  transform: z.string().optional(),
  twoWay: z.boolean()
});
