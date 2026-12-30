import { registerApi } from './api.js';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { connectServices } from './services.js';
import { shutdownOnSignal } from './shutdown.js';

const config = loadConfig(process.env);

const services = connectServices(config, (service, error) => {
  app.log.warn({ service, err: error }, 'service connection error');
});
const app = buildApp({ checks: services.checks, logger: { level: config.LOG_LEVEL } });
app.addHook('onClose', () => services.close());
await registerApi(app, { ...services, appOrigin: config.APP_ORIGIN });

shutdownOnSignal({
  signals: process,
  close: () => app.close(),
  exit: (code) => process.exit(code),
  onError: (error) => {
    app.log.error(error, 'shutdown failed');
  },
});

await app.listen({ host: config.HOST, port: config.PORT });
