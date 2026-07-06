/**
 * @fileoverview Prometheus Metrics Service for Artemis API
 * @module services/metrics
 * 
 * Exposes performance metrics for monitoring:
 * - artemis_render_time_ms: Component generation duration histogram
 * - artemis_component_size_bytes: Component size histogram  
 * - artemis_publish_total: Total publish operations counter
 * - artemis_publish_errors_total: Failed publish operations counter
 * - artemis_websocket_clients: Current WebSocket connections gauge
 * - artemis_websocket_messages_total: WebSocket messages sent counter
 */

import { Registry, Counter, Histogram, Gauge } from 'prom-client';
import { logger } from '../config/logger.js';

export class MetricsService {
  private registry: Registry;
  
  // Counters
  public publishTotal: Counter;
  public publishErrors: Counter;
  public websocketMessages: Counter;
  
  // Histograms
  public renderTime: Histogram;
  public componentSize: Histogram;
  
  // Gauges
  public websocketClients: Gauge;

  constructor() {
    this.registry = new Registry();

    // Component render time (code generation)
    this.renderTime = new Histogram({
      name: 'artemis_render_time_ms',
      help: 'Time taken to generate component code in milliseconds',
      labelNames: ['component_name', 'status'],
      buckets: [10, 50, 100, 200, 500, 1000, 2000, 5000], // milliseconds
      registers: [this.registry]
    });

    // Component size in bytes
    this.componentSize = new Histogram({
      name: 'artemis_component_size_bytes',
      help: 'Generated component size in bytes',
      labelNames: ['component_name'],
      buckets: [1024, 5120, 10240, 51200, 102400, 512000], // bytes (1KB to 500KB)
      registers: [this.registry]
    });

    // Total publish operations
    this.publishTotal = new Counter({
      name: 'artemis_publish_total',
      help: 'Total number of component publish operations',
      labelNames: ['component_name', 'status'],
      registers: [this.registry]
    });

    // Failed publish operations
    this.publishErrors = new Counter({
      name: 'artemis_publish_errors_total',
      help: 'Total number of failed publish operations',
      labelNames: ['component_name', 'error_type'],
      registers: [this.registry]
    });

    // WebSocket active connections
    this.websocketClients = new Gauge({
      name: 'artemis_websocket_clients',
      help: 'Number of active WebSocket connections',
      registers: [this.registry]
    });

    // WebSocket messages sent
    this.websocketMessages = new Counter({
      name: 'artemis_websocket_messages_total',
      help: 'Total number of WebSocket messages sent',
      labelNames: ['message_type'],
      registers: [this.registry]
    });

    logger.info('Metrics service initialized with Prometheus registry');
  }

  /**
   * Record component render time
   */
  recordRenderTime(componentName: string, durationMs: number, status: 'success' | 'error' = 'success') {
    this.renderTime.observe({ component_name: componentName, status }, durationMs);
  }

  /**
   * Record component size
   */
  recordComponentSize(componentName: string, sizeBytes: number) {
    this.componentSize.observe({ component_name: componentName }, sizeBytes);
  }

  /**
   * Increment publish counter
   */
  incrementPublish(componentName: string, status: 'success' | 'error' = 'success') {
    this.publishTotal.inc({ component_name: componentName, status });
  }

  /**
   * Increment publish error counter
   */
  incrementPublishError(componentName: string, errorType: string) {
    this.publishErrors.inc({ component_name: componentName, error_type: errorType });
  }

  /**
   * Set WebSocket client count
   */
  setWebSocketClients(count: number) {
    this.websocketClients.set(count);
  }

  /**
   * Increment WebSocket messages
   */
  incrementWebSocketMessage(messageType: string = 'update') {
    this.websocketMessages.inc({ message_type: messageType });
  }

  /**
   * Get all metrics in Prometheus format
   */
  async getMetrics(): Promise<string> {
    return await this.registry.metrics();
  }

  /**
   * Get metrics as JSON (for debugging)
   */
  async getMetricsJSON(): Promise<any> {
    const metrics = await this.registry.getMetricsAsJSON();
    return metrics;
  }

  /**
   * Reset all metrics (useful for testing)
   */
  reset() {
    this.registry.resetMetrics();
    logger.debug('Metrics reset');
  }
}

export const metricsService = new MetricsService();
