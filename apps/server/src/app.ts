import fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { checkReadiness, type HealthChecks } from './health/readiness.js';

const MAX_BODY_BYTES = 64 * 1024;

export interface AppOptions {
  checks: HealthChecks;
  logger?: FastifyServerOptions['logger'];
}

export function buildApp({ checks, logger = false }: AppOptions): FastifyInstance {
  const app = fastify({ logger, bodyLimit: MAX_BODY_BYTES });

  // A kept-alive connection would otherwise hold up shutdown after its last response.
  let closing = false;
  app.addHook('preClose', (done) => {
    closing = true;
    done();
  });
  app.addHook('onSend', (_request, reply, _payload, done) => {
    if (closing) reply.header('connection', 'close');
    done();
  });

  // Health checks run every few seconds, so routine requests are not logged.
  const quiet = { logLevel: 'warn' } as const;

  app.get('/health/live', quiet, () => ({ status: 'ok' }));

  app.get('/health/ready', quiet, async (_request, reply) => {
    const report = await checkReadiness(checks);
    return reply
      .code(report.status === 'ok' ? 200 : 503)
      .header('cache-control', 'no-store')
      .send(report);
  });

  return app;
}
