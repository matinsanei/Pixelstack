// ===========================================================================
// LOGGING CONFIGURATION
// ===========================================================================

/**
 * Global logging configuration for the application
 * Set to false in production to disable console logs
 */
export const ENABLE_LOGS = process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_ENABLE_LOGS === 'false';

/**
 * Logger utility that respects the global logging configuration
 */
export const logger = {
  log: (...args: unknown[]) => {
    if (ENABLE_LOGS) {
      console.log(...args);
    }
  },
  info: (...args: unknown[]) => {
    if (ENABLE_LOGS) {
      console.info(...args);
    }
  },
  warn: (...args: unknown[]) => {
    if (ENABLE_LOGS) {
      console.warn(...args);
    }
  },
  error: (...args: unknown[]) => {
    if (ENABLE_LOGS) {
      console.error(...args);
    }
  },
  debug: (...args: unknown[]) => {
    if (ENABLE_LOGS) {
      console.debug(...args);
    }
  },
  success: (...args: unknown[]) => {
    if (ENABLE_LOGS) {
      console.info(...args);
    }
  }
};