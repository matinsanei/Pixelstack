/**
 * Enterprise Initialization Configuration
 * Controls startup behavior, retries, and circuit breakers
 */

export interface InitConfig {
  // Cache warming configuration
  cacheWarming: {
    enabled: boolean;
    delayMs: number; // Delay before starting cache warming
    timeoutMs: number; // Overall timeout for cache warming
    retries: number; // Number of retries for failed cache warming
    retryDelayMs: number; // Delay between retries
    // Individual cache type controls
    userCache: { enabled: boolean; limit: number };
    productCache: { enabled: boolean };
    categoryCache: { enabled: boolean };
    configCache: { enabled: boolean };
  };

  // Service readiness checks
  serviceReadiness: {
    checkDatabase: boolean;
    checkRedis: boolean;
    checkExternalApis: boolean; // Strapi, Saleor, etc.
    timeoutPerServiceMs: number;
    maxRetries: number;
  };

  // Startup sequence control
  startupSequence: {
    // Phases of startup
    phases: Array<{
      name: string;
      tasks: string[]; // Task names
      timeoutMs: number;
      continueOnError: boolean;
    }>;
  };

  // Logging
  logging: {
    level: 'error' | 'warn' | 'info' | 'debug';
    suppressInitErrors: boolean; // Whether to suppress non-critical init errors
  };
}

// Default configuration
export const defaultInitConfig: InitConfig = {
  cacheWarming: {
    enabled: process.env.DISABLE_CACHE_WARMING !== 'true',
    delayMs: parseInt(process.env.CACHE_WARMING_DELAY_MS || '30000', 10), // 30 seconds
    timeoutMs: 60000, // 1 minute
    retries: 2,
    retryDelayMs: 10000, // 10 seconds
    userCache: { enabled: true, limit: 100 },
    productCache: { enabled: true },
    categoryCache: { enabled: true },
    configCache: { enabled: true }
  },

  serviceReadiness: {
    checkDatabase: true,
    checkRedis: false, // Often problematic during startup
    checkExternalApis: false, // External APIs may not be ready
    timeoutPerServiceMs: 5000,
    maxRetries: 3
  },

  startupSequence: {
    phases: [
      {
        name: 'critical',
        tasks: ['shippingBootstrapper'],
        timeoutMs: 30000,
        continueOnError: false
      },
      {
        name: 'background',
        tasks: ['cacheWarming', 'searchIndex'],
        timeoutMs: 60000,
        continueOnError: true // Background tasks can fail without affecting startup
      }
    ]
  },

  logging: {
    level: (process.env.LOG_LEVEL as any) || 'info',
    suppressInitErrors: true
  }
};

// Runtime configuration loader
export function getInitConfig(): InitConfig {
  // In the future, this could load from database or external config
  return defaultInitConfig;
}

// Helper functions
export function shouldLogError(error: unknown, config: InitConfig): boolean {
  if (!config.logging.suppressInitErrors) {
    return true;
  }

  // Suppress certain non-critical errors
  const errorMessage = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const suppressedPatterns = [
    'timeout',
    'connection refused',
    'econnrefused',
    'relation.*does not exist',
    'cache',
    'warm',
    'payload',
    'redis'
  ];
  return !suppressedPatterns.some(pattern => new RegExp(pattern).test(errorMessage));
}