import { useState } from 'react';
import { ApiError, messageOf } from '../api/client';

/** Runs one request at a time and keeps its error for display. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const submit = async (action: () => Promise<unknown>): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : new ApiError('unknown', messageOf(cause)));
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, submit };
}
