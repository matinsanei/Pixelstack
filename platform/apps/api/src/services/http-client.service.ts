import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import http from 'http';
import https from 'https';
import { getSecret } from './secret-store.service.js';

// ===============================================
// Circuit Breaker Pattern Implementation
// ===============================================
// States: CLOSED → OPEN → HALF_OPEN → CLOSED
// 
// CLOSED: Normal operation, requests pass through
// OPEN: Too many failures, reject requests immediately
// HALF_OPEN: Test if service recovered, allow limited requests
// ===============================================

export enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN',
}

export interface CircuitBreakerConfig {
  failureThreshold: number; // Number of failures before opening
  successThreshold: number; // Successful requests to close from half-open
  timeout: number; // Time to wait before half-open (ms)
  resetTimeout?: number; // Time to reset failure count (ms)
  onStateChange?: (state: CircuitState) => void;
}

export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount: number = 0;
  private successCount: number = 0;
  private nextAttempt: number = Date.now();
  private config: Required<CircuitBreakerConfig>;

  constructor(config: CircuitBreakerConfig) {
    this.config = {
      failureThreshold: config.failureThreshold,
      successThreshold: config.successThreshold,
      timeout: config.timeout,
      resetTimeout: config.resetTimeout || 60000,
      onStateChange: config.onStateChange || (() => {}),
    };
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === CircuitState.OPEN) {
      if (Date.now() < this.nextAttempt) {
        throw new Error(`Circuit breaker is OPEN. Retry after ${new Date(this.nextAttempt).toISOString()}`);
      }
      
      // Move to half-open state
      this.setState(CircuitState.HALF_OPEN);
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;

    if (this.state === CircuitState.HALF_OPEN) {
      this.successCount++;
      
      if (this.successCount >= this.config.successThreshold) {
        this.setState(CircuitState.CLOSED);
        this.successCount = 0;
      }
    }
  }

  private onFailure(): void {
    this.failureCount++;
    this.successCount = 0;

    if (this.failureCount >= this.config.failureThreshold) {
      this.setState(CircuitState.OPEN);
      this.nextAttempt = Date.now() + this.config.timeout;
    }
  }

  private setState(state: CircuitState): void {
    const oldState = this.state;
    this.state = state;
    
    console.log(`[CircuitBreaker] State changed: ${oldState} → ${state}`);
    this.config.onStateChange(state);
  }

  public getState(): CircuitState {
    return this.state;
  }

  public getStats() {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      nextAttempt: new Date(this.nextAttempt).toISOString(),
    };
  }
}

// ===============================================
// HTTP Connection Pooling Configuration
// ===============================================
const httpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000, // 30 seconds
  maxSockets: 100, // Max concurrent connections per host
  maxFreeSockets: 10, // Max idle sockets
  timeout: 60000, // Socket timeout
  scheduling: 'lifo', // Last in, first out (reuse recent connections)
});

const httpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 100,
  maxFreeSockets: 10,
  timeout: 60000,
  scheduling: 'lifo',
  rejectUnauthorized: true, // Verify SSL certificates
});

// ===============================================
// Resilient HTTP Client with Circuit Breaker
// ===============================================
export interface ResilientClientConfig {
  baseURL: string;
  timeout?: number;
  retries?: number;
  retryDelay?: number;
  circuitBreaker?: CircuitBreakerConfig;
  headers?: Record<string, string>;
  /** Dynamic headers evaluated per request (supports DB-backed secrets). */
  headersProvider?: () => Record<string, string>;
}

export class ResilientHttpClient {
  private client: AxiosInstance;
  private circuitBreaker: CircuitBreaker;
  private retries: number;
  private retryDelay: number;
  private requestCount: number = 0;
  private errorCount: number = 0;
  private headersProvider: (() => Record<string, string>) | undefined;

  constructor(config: ResilientClientConfig) {
    this.retries = config.retries || 3;
    this.retryDelay = config.retryDelay || 1000;
    this.headersProvider = config.headersProvider;

    // Create axios instance with connection pooling
    this.client = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeout || 10000,
      headers: {
        'User-Agent': 'PixelStack-API/1.0',
        ...config.headers,
      },
      httpAgent,
      httpsAgent,
      
      // Decompress responses
      decompress: true,
      
      // Max content length (10MB)
      maxContentLength: 10 * 1024 * 1024,
      maxBodyLength: 10 * 1024 * 1024,
      
      // Validate status
      validateStatus: (status) => status >= 200 && status < 300,
    });

    // Add request interceptor
    this.client.interceptors.request.use(
      (config) => {
        this.requestCount++;

        if (this.headersProvider) {
          const dynamic = this.headersProvider();
          if (Object.keys(dynamic).length > 0) {
            Object.assign(config.headers, dynamic);
          }
        }

        console.log(`[HTTP] Request ${this.requestCount}: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        console.error('[HTTP] Request error:', error.message);
        return Promise.reject(error);
      }
    );

    // Add response interceptor
    this.client.interceptors.response.use(
      (response) => {
        console.log(`[HTTP] Response: ${response.status} ${response.config.url} (${response.headers['content-length'] || 0} bytes)`);
        return response;
      },
      (error) => {
        this.errorCount++;
        console.error(`[HTTP] Response error: ${error.message}`);
        return Promise.reject(error);
      }
    );

    // Initialize circuit breaker
    this.circuitBreaker = new CircuitBreaker(
      config.circuitBreaker || {
        failureThreshold: 5,
        successThreshold: 2,
        timeout: 60000, // 1 minute
        onStateChange: (state) => {
          console.log(`[CircuitBreaker] ${config.baseURL} → ${state}`);
        },
      }
    );
  }

  /**
   * Execute HTTP request with circuit breaker and retries
   */
  private async executeWithRetry<T>(
    fn: () => Promise<AxiosResponse<T>>,
    attempt: number = 1
  ): Promise<AxiosResponse<T>> {
    try {
      return await this.circuitBreaker.execute(fn);
    } catch (error) {
      const axiosError = error as AxiosError;
      
      // Don't retry client errors (4xx)
      if (axiosError.response && axiosError.response.status >= 400 && axiosError.response.status < 500) {
        throw error;
      }

      // Retry on network errors or 5xx
      if (attempt < this.retries) {
        const delay = this.retryDelay * attempt;
        console.log(`[HTTP] Retry attempt ${attempt}/${this.retries} after ${delay}ms`);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.executeWithRetry(fn, attempt + 1);
      }

      throw error;
    }
  }

  /**
   * GET request
   */
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.executeWithRetry<T>(
      () => this.client.get<T>(url, config)
    );
    return response.data;
  }

  /**
   * POST request
   */
  async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.executeWithRetry<T>(
      () => this.client.post<T>(url, data, config)
    );
    return response.data;
  }

  /**
   * PUT request
   */
  async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.executeWithRetry<T>(
      () => this.client.put<T>(url, data, config)
    );
    return response.data;
  }

  /**
   * DELETE request
   */
  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.executeWithRetry<T>(
      () => this.client.delete<T>(url, config)
    );
    return response.data;
  }

  /**
   * PATCH request
   */
  async patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.executeWithRetry<T>(
      () => this.client.patch<T>(url, data, config)
    );
    return response.data;
  }

  /**
   * Get client statistics
   */
  getStats() {
    return {
      requests: this.requestCount,
      errors: this.errorCount,
      errorRate: this.requestCount > 0 ? (this.errorCount / this.requestCount) * 100 : 0,
      circuitBreaker: this.circuitBreaker.getStats(),
    };
  }
}

// ===============================================
// Pre-configured HTTP Clients
// ===============================================

// Strapi CMS Client
export const strapiClient = new ResilientHttpClient({
  baseURL: process.env.STRAPI_API_URL || 'http://strapi:1337',
  timeout: 10000,
  retries: 3,
  retryDelay: 1000,
  circuitBreaker: {
    failureThreshold: 5,
    successThreshold: 2,
    timeout: 30000, // 30 seconds
  },
  headersProvider: () => ({
    'Authorization': `Bearer ${getSecret('STRAPI_API_TOKEN')}`,
  }),
});

// Saleor E-commerce Client
export const saleorClient = new ResilientHttpClient({
  baseURL: process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/',
  timeout: 15000,
  retries: 3,
  retryDelay: 1000,
  circuitBreaker: {
    failureThreshold: 5,
    successThreshold: 2,
    timeout: 30000,
  },
  headers: {
    'Content-Type': 'application/json',
  },
});

// External API Client (generic)
export const externalApiClient = new ResilientHttpClient({
  baseURL: process.env.EXTERNAL_API_URL || 'http://localhost:3000',
  timeout: 5000,
  retries: 2,
  retryDelay: 500,
  circuitBreaker: {
    failureThreshold: 10,
    successThreshold: 3,
    timeout: 60000, // 1 minute
  },
});

// ===============================================
// Utility Functions
// ===============================================

/**
 * Get all HTTP clients stats
 */
export function getHttpClientsStats() {
  return {
    strapi: strapiClient.getStats(),
    saleor: saleorClient.getStats(),
    external: externalApiClient.getStats(),
  };
}

/**
 * Create custom HTTP client
 */
export function createHttpClient(config: ResilientClientConfig): ResilientHttpClient {
  return new ResilientHttpClient(config);
}
