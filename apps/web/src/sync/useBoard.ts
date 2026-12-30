import { snapshotSchema, type Change, type Snapshot } from '@syncboard/protocol';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, messageOf, request, send } from '../api/client';

export type BoardState =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; snapshot: Snapshot };

/** Someone else changed the board first, so what is on screen is out of date. */
const OUT_OF_DATE = new Set(['archived', 'target_missing', 'forbidden', 'not_found']);

export interface BoardSync {
  state: BoardState;
  /** Why a change was refused because the board was out of date. */
  notice: string | null;
  dismissNotice: () => void;
  reload: () => Promise<void>;
  /** Sends one change. Fails only if trying the same change again could work. */
  apply: (change: Change) => Promise<void>;
}

/**
 * The only way pages read or change a board. In Phase 1 it loads the board again after every
 * change. Later phases replace this with live and optimistic updates.
 */
export function useBoard(boardId: string): BoardSync {
  const [state, setState] = useState<BoardState>({ kind: 'loading' });
  const [notice, setNotice] = useState<string | null>(null);
  const latestLoad = useRef(0);

  const reload = useCallback(async () => {
    latestLoad.current += 1;
    const thisLoad = latestLoad.current;
    let next: BoardState;
    try {
      const path = `/boards/${encodeURIComponent(boardId)}/snapshot`;
      next = { kind: 'ready', snapshot: await request(snapshotSchema, 'GET', path) };
    } catch (error) {
      next =
        error instanceof ApiError && error.code === 'not_found'
          ? { kind: 'missing' }
          : { kind: 'failed', message: messageOf(error) };
    }
    // Answers can arrive out of order. Only the newest one counts.
    if (thisLoad === latestLoad.current) setState(next);
  }, [boardId]);

  useEffect(() => {
    void (async () => {
      await reload();
    })();
    const loads = latestLoad;
    return () => {
      loads.current += 1;
    };
  }, [reload]);

  const apply = useCallback(
    async (change: Change) => {
      setNotice(null);
      try {
        const path = `/boards/${encodeURIComponent(boardId)}/ops`;
        await send('POST', path, { opId: crypto.randomUUID(), ...change });
      } catch (error) {
        if (!(error instanceof ApiError) || !OUT_OF_DATE.has(error.code)) throw error;
        setNotice(error.message);
      }
      await reload();
    },
    [boardId, reload],
  );

  const dismissNotice = useCallback(() => {
    setNotice(null);
  }, []);

  return { state, notice, dismissNotice, reload, apply };
}
