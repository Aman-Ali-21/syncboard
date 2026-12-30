import { EventEmitter } from 'node:events';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from './app.js';
import { shutdownOnSignal } from './shutdown.js';

const setup = (close: () => Promise<unknown>) => {
  const signals = new EventEmitter();
  const exit = vi.fn<(code: number) => void>();
  const onError = vi.fn<(error: unknown) => void>();
  shutdownOnSignal({ signals, close, exit, onError });
  return { signals, exit, onError };
};

afterEach(() => {
  vi.useRealTimers();
});

describe('shutdownOnSignal', () => {
  it('finishes a request in progress before exiting', async () => {
    let finishCheck: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => (finishCheck = resolve));
    const started = vi.fn(() => slow);
    const app = buildApp({ checks: { postgres: started, redis: () => Promise.resolve() } });
    await app.listen({ host: '127.0.0.1', port: 0 });
    const { port } = app.server.address() as AddressInfo;

    const { signals, exit } = setup(() => app.close());
    const response = fetch(`http://127.0.0.1:${String(port)}/health/ready`);
    await vi.waitFor(() => {
      expect(started).toHaveBeenCalled();
    });

    signals.emit('SIGTERM');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(exit).not.toHaveBeenCalled();

    finishCheck();
    expect((await response).status).toBe(200);
    await vi.waitFor(() => {
      expect(exit).toHaveBeenCalledExactlyOnceWith(0);
    });
  });

  it('closes only once when several signals arrive', async () => {
    const close = vi.fn(() => Promise.resolve());
    const { signals, exit } = setup(close);
    signals.emit('SIGINT');
    signals.emit('SIGTERM');
    await vi.waitFor(() => {
      expect(exit).toHaveBeenCalledWith(0);
    });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('exits with an error when closing fails', async () => {
    const { signals, exit, onError } = setup(() => Promise.reject(new Error('stuck')));
    signals.emit('SIGTERM');
    await vi.waitFor(() => {
      expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    });
    expect(onError).toHaveBeenCalled();
  });

  it('exits with an error when closing takes too long', async () => {
    vi.useFakeTimers();
    const { signals, exit } = setup(() => new Promise(() => undefined));
    signals.emit('SIGTERM');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  });
});
