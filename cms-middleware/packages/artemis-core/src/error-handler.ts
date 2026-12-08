/**
 * @file error-handler.ts
 * @description Centralized error handling utilities
 */

import { ArtemisError, ValidationError } from './types';

/**
 * Error types for categorization
 */
export enum ArtemisErrorType {
  VALIDATION = 'VALIDATION_ERROR',
  NETWORK = 'NETWORK_ERROR',
  STORAGE = 'STORAGE_ERROR',
  RENDER = 'RENDER_ERROR',
  WORKER = 'WORKER_ERROR',
  ELEMENT_NOT_FOUND = 'ELEMENT_NOT_FOUND',
  UNKNOWN = 'UNKNOWN_ERROR',
}

/**
 * Extended Artemis Error with type and metadata
 */
export class TypedArtemisError extends ArtemisError {
  public readonly type: ArtemisErrorType;
  public readonly originalError?: Error;
  public readonly timestamp: number;

  constructor(
    message: string,
    code: string,
    type: ArtemisErrorType = ArtemisErrorType.UNKNOWN,
    originalError?: Error,
    details?: Record<string, unknown>
  ) {
    super(message, code, details);
    this.name = 'TypedArtemisError';
    this.type = type;
    this.originalError = originalError;
    this.timestamp = Date.now();

    // Maintain stack trace
    if ((Error as any).captureStackTrace) {
      (Error as any).captureStackTrace(this, TypedArtemisError);
    }
  }
}

/**
 * Error handler options
 */
export interface ErrorHandlerOptions {
  /** Whether to emit error event */
  emit?: boolean;
  /** Whether to log to console */
  log?: boolean;
  /** Whether to rethrow the error */
  rethrow?: boolean;
  /** Custom error message */
  message?: string;
  /** Error type */
  type?: ArtemisErrorType;
  /** Additional context */
  context?: Record<string, any>;
}

/**
 * Default error handler options
 */
const defaultOptions: ErrorHandlerOptions = {
  emit: true,
  log: true,
  rethrow: false,
  type: ArtemisErrorType.UNKNOWN,
};

/**
 * Handle error with consistent logging and event emission
 */
export function handleError(
  error: Error | unknown,
  options: ErrorHandlerOptions = {}
): TypedArtemisError {
  const opts = { ...defaultOptions, ...options };
  
  // Convert to TypedArtemisError
  const typedError = error instanceof TypedArtemisError
    ? error
    : new TypedArtemisError(
        opts.message || (error instanceof Error ? error.message : String(error)),
        opts.type || ArtemisErrorType.UNKNOWN,
        opts.type || ArtemisErrorType.UNKNOWN,
        error instanceof Error ? error : undefined,
        opts.context
      );

  // Log to console
  if (opts.log) {
    console.error(
      `[${typedError.type}] ${typedError.message}`,
      typedError.originalError || typedError,
      typedError.details
    );
  }

  // Emit error event (use custom error event outside of EventType enum)
  if (opts.emit) {
    try {
      // We cannot emit ERROR_OCCURRED as it's not in EventType enum
      // Just log for now
      console.warn('[Error Handler] Error emitted:', {
        message: typedError.message,
        type: typedError.type,
        code: typedError.code,
      });
    } catch (err) {
      console.error('Failed to log error:', err);
    }
  }

  // Rethrow if needed
  if (opts.rethrow) {
    throw typedError;
  }

  return typedError;
}

/**
 * Async error wrapper
 * Wraps an async function and handles errors automatically
 */
export function asyncErrorHandler<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  options: ErrorHandlerOptions = {}
): T {
  return (async (...args: Parameters<T>): Promise<ReturnType<T>> => {
    try {
      return await fn(...args);
    } catch (error) {
      handleError(error, options);
      throw error;
    }
  }) as T;
}

/**
 * Try/catch wrapper with error handling
 */
export async function tryCatch<T>(
  fn: () => Promise<T>,
  options: ErrorHandlerOptions = {}
): Promise<{ success: true; data: T } | { success: false; error: TypedArtemisError }> {
  try {
    const data = await fn();
    return { success: true, data };
  } catch (error) {
    const typedError = handleError(error, { ...options, rethrow: false });
    return { success: false, error: typedError };
  }
}

/**
 * Retry wrapper
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    delay?: number;
    backoff?: boolean;
    errorOptions?: ErrorHandlerOptions;
  } = {}
): Promise<T> {
  const {
    maxRetries = 3,
    delay = 1000,
    backoff = true,
    errorOptions = {},
  } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      if (attempt < maxRetries - 1) {
        const waitTime = backoff ? delay * Math.pow(2, attempt) : delay;
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }

  // All retries failed
  handleError(lastError!, {
    ...errorOptions,
    message: `Failed after ${maxRetries} retries: ${lastError?.message}`,
    rethrow: true,
  });

  throw lastError!;
}

/**
 * Validation error
 */
export function validationError(
  message: string,
  context?: Record<string, any>
): ValidationError {
  return new ValidationError(message, context);
}

/**
 * Network error
 */
export function networkError(
  message: string,
  originalError?: Error,
  context?: Record<string, any>
): TypedArtemisError {
  return new TypedArtemisError(message, ArtemisErrorType.NETWORK, ArtemisErrorType.NETWORK, originalError, context);
}

/**
 * Storage error
 */
export function storageError(
  message: string,
  originalError?: Error,
  context?: Record<string, any>
): TypedArtemisError {
  return new TypedArtemisError(message, ArtemisErrorType.STORAGE, ArtemisErrorType.STORAGE, originalError, context);
}

/**
 * Render error
 */
export function renderError(
  message: string,
  originalError?: Error,
  context?: Record<string, any>
): TypedArtemisError {
  return new TypedArtemisError(message, ArtemisErrorType.RENDER, ArtemisErrorType.RENDER, originalError, context);
}

/**
 * Worker error
 */
export function workerError(
  message: string,
  originalError?: Error,
  context?: Record<string, any>
): TypedArtemisError {
  return new TypedArtemisError(message, ArtemisErrorType.WORKER, ArtemisErrorType.WORKER, originalError, context);
}
