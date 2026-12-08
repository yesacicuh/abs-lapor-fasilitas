import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

const isTestEnv = process.env.NODE_ENV === 'test';

const traceExporter = new OTLPTraceExporter({
  url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318/v1/traces',
});

const sdk = new NodeSDK({
  serviceName: process.env.OTEL_SERVICE_NAME || 'notification-service',
  traceExporter,
  instrumentations: [
    getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-fs': { enabled: false },
    }),
  ],
});

if (!isTestEnv) {
  sdk.start();
}

const shutdown = async () => {
  try {
    await sdk.shutdown();
  } catch {
    // Abaikan error saat proses shutdown
  }
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export default sdk;