import { connect, createServer, type AddressInfo, type Socket } from 'node:net';
import { afterEach, expect, inject, it, vi } from 'vitest';
import { buildApp } from './app.js';
import { connectServices } from './services.js';

const cleanups: (() => Promise<void> | void)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** Forwards to a real service and can cut the connection, like an outage. */
async function outageProxy(target: string) {
  const url = new URL(target);
  const upstreamAddress = { host: url.hostname, port: Number(url.port) };
  const sockets = new Set<Socket>();
  const server = createServer((client) => {
    const upstream = connect(upstreamAddress);
    for (const [from, to] of [
      [client, upstream],
      [upstream, client],
    ] as const) {
      sockets.add(from);
      from.on('error', () => to.destroy());
      from.on('close', () => {
        sockets.delete(from);
        to.destroy();
      });
      from.pipe(to);
    }
  });
  const listen = (port: number) =>
    new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  const stop = () =>
    new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
      for (const socket of sockets) socket.destroy();
    });

  await listen(0);
  const { port } = server.address() as AddressInfo;
  cleanups.push(stop);
  url.hostname = '127.0.0.1';
  url.port = String(port);
  return { url: url.href, stop, start: () => listen(port) };
}

it('names each service that goes away, and recovers by itself', async () => {
  const postgres = await outageProxy(inject('postgresUrl'));
  const redis = await outageProxy(inject('redisUrl'));
  const services = connectServices(
    { DATABASE_URL: postgres.url, REDIS_URL: redis.url },
    () => undefined,
  );
  cleanups.push(() => services.close());
  const app = buildApp({ checks: services.checks });
  const expectChecks = (expected: object) =>
    vi.waitFor(async () => {
      const response = await app.inject('/health/ready');
      expect(response.json<{ checks: unknown }>().checks).toEqual(expected);
    }, 10_000);

  await expectChecks({ postgres: 'up', redis: 'up' });
  await redis.stop();
  await expectChecks({ postgres: 'up', redis: 'down' });
  await postgres.stop();
  await expectChecks({ postgres: 'down', redis: 'down' });
  await Promise.all([postgres.start(), redis.start()]);
  await expectChecks({ postgres: 'up', redis: 'up' });
});
