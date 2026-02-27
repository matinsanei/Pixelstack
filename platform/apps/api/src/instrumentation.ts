/**
 * OpenTelemetry Instrumentation — loaded via `node --import ./dist/instrumentation.js`
 * MUST be the first module loaded before anything else.
 *
 * Instruments:
 *  - HTTP (incoming & outgoing requests)
 *  - Express (routes, middleware)
 *  - pg / node-postgres (SQL queries with db.statement)
 *  - ioredis (Redis commands)
 *  - DNS, net, etc.
 *
 * Sends traces → Jaeger via OTLP HTTP on port 4318
 */

import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { Resource } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';

const OTEL_ENABLED = process.env.OTEL_ENABLED !== 'false';
const OTLP_ENDPOINT = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://jaeger:4318';
const SERVICE_NAME = process.env.OTEL_SERVICE_NAME || 'custom-api';
const SERVICE_VERSION = process.env.npm_package_version || '1.0.0';

if (OTEL_ENABLED) {
  const exporter = new OTLPTraceExporter({
    url: `${OTLP_ENDPOINT}/v1/traces`,
    // Short timeout so startup isn't delayed if Jaeger is unreachable
    timeoutMillis: 5000,
  });

  const sdk = new NodeSDK({
    resource: new Resource({
      [ATTR_SERVICE_NAME]: SERVICE_NAME,
      [ATTR_SERVICE_VERSION]: SERVICE_VERSION,
      'deployment.environment': process.env.NODE_ENV || 'production',
    }),

    spanProcessors: [
      new BatchSpanProcessor(exporter, {
        maxQueueSize: 2048,
        scheduledDelayMillis: 5000,   // flush every 5s
        exportTimeoutMillis: 10000,
        maxExportBatchSize: 512,
      }),
    ],

    instrumentations: [
      getNodeAutoInstrumentations({
        // Disable noisy / high-volume instrumentations
        '@opentelemetry/instrumentation-fs': { enabled: false },
        '@opentelemetry/instrumentation-dns': { enabled: false },

        // HTTP: capture request/response details
        '@opentelemetry/instrumentation-http': {
          enabled: true,
          // Don't trace healthcheck / metrics polling — reduces noise
          ignoreIncomingRequestHook: (req) => {
            const url = req.url || '';
            return url === '/health' || url === '/api/health' || url === '/metrics';
          },
        },

        // Express: trace route handlers
        '@opentelemetry/instrumentation-express': { enabled: true },

        // PostgreSQL: trace SQL queries (includes db.statement)
        '@opentelemetry/instrumentation-pg': {
          enabled: true,
          enhancedDatabaseReporting: true,
        },

        // Redis / ioredis
        '@opentelemetry/instrumentation-ioredis': { enabled: true },
      }),
    ],
  });

  sdk.start();

  // Flush on graceful shutdown
  const shutdown = async () => {
    try {
      await sdk.shutdown();
    } catch {
      // ignore shutdown errors
    }
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  console.log(`[OTEL] Tracing enabled → ${OTLP_ENDPOINT} (service: ${SERVICE_NAME})`);
} else {
  console.log('[OTEL] Tracing disabled (OTEL_ENABLED=false)');
}
