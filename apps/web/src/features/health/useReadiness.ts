import { readinessSchema, type Readiness } from '@syncboard/protocol';
import { useEffect, useState } from 'react';

export const POLL_INTERVAL_MS = 5_000;
const REQUEST_TIMEOUT_MS = 4_000;

export type ReadinessState =
  { kind: 'loading' } | { kind: 'unreachable' } | { kind: 'reported'; report: Readiness };

async function fetchReadiness(signal: AbortSignal): Promise<ReadinessState> {
  try {
    const response = await fetch('/health/ready', {
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
    });
    // A 503 still carries a report. Anything else, such as a proxy error page, fails to parse.
    return { kind: 'reported', report: readinessSchema.parse(await response.json()) };
  } catch {
    return { kind: 'unreachable' };
  }
}

/** Checks the server repeatedly, so the page recovers without a reload. */
export function useReadiness(): ReadinessState {
  const [state, setState] = useState<ReadinessState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      const next = await fetchReadiness(controller.signal);
      if (controller.signal.aborted) return;
      setState(next);
      timer = setTimeout(() => void poll(), POLL_INTERVAL_MS);
    };
    void poll();

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return state;
}
