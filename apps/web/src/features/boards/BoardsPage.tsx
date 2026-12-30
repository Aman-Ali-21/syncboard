import { boardSummarySchema, type BoardSummary } from '@syncboard/protocol';
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { messageOf, request } from '../../api/client';
import { Button } from '../../components/Button';
import { formValue, TextField } from '../../components/Field';
import { Notice } from '../../components/Notice';
import { Loading, Page } from '../../components/Page';
import { useSubmit } from '../../components/useSubmit';
import { useUser } from '../auth/RequireUser';
import { useSession } from '../auth/session';
import { ROLE_NAMES } from './roles';

type State =
  | { kind: 'loading' }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; boards: BoardSummary[] };

function BoardList({ boards }: { boards: BoardSummary[] }) {
  if (boards.length === 0) {
    return <p>You have no boards yet. Create your first one below.</p>;
  }
  return (
    <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
      {boards.map((board) => (
        <li key={board.id}>
          <Link
            to={`/b/${board.id}`}
            className="flex min-h-12 items-center justify-between gap-4 px-4 py-3 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <span className="min-w-0 font-medium break-words">{board.name}</span>
            <span className="text-sm text-stone-600 dark:text-stone-400">
              {ROLE_NAMES[board.role]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function BoardsPage() {
  const user = useUser();
  const { signOut } = useSession();
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const create = useSubmit();
  const leave = useSubmit();

  const load = useCallback(async () => {
    try {
      const boards = await request(z.array(boardSummarySchema), 'GET', '/boards');
      setState({ kind: 'ready', boards });
    } catch (error) {
      setState({ kind: 'failed', message: messageOf(error) });
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const onCreate = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = formValue(event.currentTarget, 'name');
    void create.submit(async () => {
      const board = await request(boardSummarySchema, 'POST', '/boards', { name });
      await navigate(`/b/${board.id}`);
    });
  };

  return (
    <Page title="Your boards">
      <div className="space-y-8">
        {state.kind === 'loading' && <Loading />}
        {state.kind === 'failed' && (
          <Notice>
            {state.message}
            <Button onClick={() => void load()}>Try again</Button>
          </Notice>
        )}
        {state.kind === 'ready' && <BoardList boards={state.boards} />}

        <form onSubmit={onCreate} className="space-y-3">
          {create.error && <Notice>{create.error.message}</Notice>}
          <TextField label="New board name" name="name" required maxLength={120} />
          <Button type="submit" variant="primary" disabled={create.busy}>
            Create board
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4 text-sm dark:border-stone-800">
          <span className="min-w-0 break-words">Signed in as {user.name}</span>
          <Button disabled={leave.busy} onClick={() => void leave.submit(signOut)}>
            Sign out
          </Button>
          {leave.error && <Notice>{leave.error.message}</Notice>}
        </div>
      </div>
    </Page>
  );
}
