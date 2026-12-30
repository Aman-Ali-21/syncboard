import type { EventEmitter } from 'node:events';

const FORCE_EXIT_MS = 10_000;

interface ShutdownOptions {
  signals: Pick<EventEmitter, 'once'>;
  close: () => Promise<unknown>;
  exit: (code: number) => void;
  onError: (error: unknown) => void;
}

/** Closes once on the first signal. Exits with an error if closing fails or takes too long. */
export function shutdownOnSignal({ signals, close, exit, onError }: ShutdownOptions): void {
  let closing = false;

  const shutdown = async () => {
    if (closing) return;
    closing = true;
    const timer = setTimeout(() => {
      onError(new Error('Shutdown timed out'));
      exit(1);
    }, FORCE_EXIT_MS);
    try {
      await close();
      exit(0);
    } catch (error) {
      onError(error);
      exit(1);
    } finally {
      clearTimeout(timer);
    }
  };

  signals.once('SIGTERM', () => void shutdown());
  signals.once('SIGINT', () => void shutdown());
}
