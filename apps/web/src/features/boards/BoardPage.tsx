import { positionAt } from '@syncboard/domain';
import { canApply, type Snapshot } from '@syncboard/protocol';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, buttonStyle } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { NameForm } from '../../components/NameForm';
import { Notice } from '../../components/Notice';
import { Loading, Page } from '../../components/Page';
import { useSubmit } from '../../components/useSubmit';
import { useBoard, type BoardSync } from '../../sync/useBoard';
import { CardDialog } from '../cards/CardDialog';
import { MoveDialog } from '../cards/MoveDialog';
import { ListColumn } from './ListColumn';
import { ListDialog } from './ListDialog';
import { MembersDialog } from './MembersDialog';

type OpenDialog =
  | { kind: 'members' }
  | { kind: 'rename' }
  | { kind: 'list'; id: string }
  | { kind: 'card'; id: string }
  | { kind: 'move'; id: string };

interface BoardProps {
  snapshot: Snapshot;
  sync: BoardSync;
}

function RenameDialog({ snapshot, sync, onClose }: BoardProps & { onClose: () => void }) {
  const { busy, error, submit } = useSubmit();
  return (
    <Dialog title="Rename board" onClose={onClose}>
      {error && <Notice>{error.message}</Notice>}
      <NameForm
        label="Board name"
        initial={snapshot.board.name}
        submitLabel="Save name"
        maxLength={120}
        busy={busy}
        onSubmit={(name) =>
          submit(async () => {
            await sync.apply({ type: 'board.rename', payload: { name } });
            onClose();
          })
        }
      />
    </Dialog>
  );
}

function AddList({ snapshot, sync }: BoardProps) {
  const { busy, error, submit } = useSubmit();
  const { lists } = snapshot;
  return (
    <div className="w-72 max-w-[calc(100vw-2rem)] shrink-0 space-y-2 p-2">
      {error && <Notice>{error.message}</Notice>}
      <NameForm
        // A new form after each added list, which clears it.
        key={lists.length}
        label="New list name"
        submitLabel="Add list"
        maxLength={200}
        busy={busy}
        onSubmit={(title) =>
          submit(() =>
            sync.apply({
              type: 'list.create',
              payload: {
                id: crypto.randomUUID(),
                title,
                position: positionAt(lists, lists.length),
              },
            }),
          )
        }
      />
    </div>
  );
}

function Board({ snapshot, sync }: BoardProps) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const { board, lists, cards } = snapshot;
  const canEdit = canApply(board.role, 'card.edit');
  const close = () => {
    setDialog(null);
  };

  const openDialog = () => {
    switch (dialog?.kind) {
      case undefined:
        return null;
      case 'members':
        return <MembersDialog board={board} onClose={close} onOwnRoleChange={sync.reload} />;
      case 'rename':
        return <RenameDialog snapshot={snapshot} sync={sync} onClose={close} />;
      case 'list': {
        const list = lists.find((item) => item.id === dialog.id);
        return list && <ListDialog list={list} lists={lists} apply={sync.apply} onClose={close} />;
      }
      case 'card':
      case 'move': {
        const card = cards.find((item) => item.id === dialog.id);
        if (!card) return null;
        return dialog.kind === 'card' ? (
          <CardDialog card={card} canEdit={canEdit} apply={sync.apply} onClose={close} />
        ) : (
          <MoveDialog card={card} snapshot={snapshot} apply={sync.apply} onClose={close} />
        );
      }
    }
  };

  return (
    <div className="flex h-dvh flex-col">
      <title>{`${board.name} · SyncBoard`}</title>
      <header className="flex flex-wrap items-center gap-2 border-b border-stone-200 px-4 py-2 dark:border-stone-800">
        <Link to="/" className={`${buttonStyle('quiet')} -ml-3`}>
          Your boards
        </Link>
        <h1 className="order-first w-full min-w-0 text-lg font-semibold break-words sm:order-none sm:w-auto sm:flex-1">
          {board.name}
        </h1>
        {!canEdit && <span className="text-sm text-stone-600 dark:text-stone-400">View only</span>}
        {canApply(board.role, 'board.rename') && (
          <Button
            onClick={() => {
              setDialog({ kind: 'rename' });
            }}
          >
            Rename
          </Button>
        )}
        <Button
          onClick={() => {
            setDialog({ kind: 'members' });
          }}
        >
          Members
        </Button>
      </header>
      {sync.notice && (
        <div className="px-4 pt-3">
          <Notice>
            {sync.notice}
            <Button onClick={sync.dismissNotice}>Dismiss</Button>
          </Notice>
        </div>
      )}
      <main className="relative flex min-h-0 flex-1 items-start gap-3 overflow-x-auto p-4">
        {lists.map((list) => (
          <ListColumn
            key={list.id}
            list={list}
            cards={cards.filter((card) => card.listId === list.id)}
            canEdit={canEdit}
            apply={sync.apply}
            onEditList={() => {
              setDialog({ kind: 'list', id: list.id });
            }}
            onOpenCard={(id) => {
              setDialog({ kind: 'card', id });
            }}
            onMoveCard={(id) => {
              setDialog({ kind: 'move', id });
            }}
          />
        ))}
        {lists.length === 0 && !canEdit && <p>This board has no lists yet.</p>}
        {canEdit && <AddList snapshot={snapshot} sync={sync} />}
      </main>
      {openDialog()}
    </div>
  );
}

function BoardLoader({ boardId }: { boardId: string }) {
  const sync = useBoard(boardId);
  switch (sync.state.kind) {
    case 'loading':
      return <Loading />;
    case 'missing':
      return (
        <Page title="Board not found">
          <p className="mb-4">It does not exist, or you are not a member of it.</p>
          <Link to="/" className={buttonStyle('secondary')}>
            Your boards
          </Link>
        </Page>
      );
    case 'failed':
      return (
        <Page title="The board did not load">
          <p className="mb-4">{sync.state.message}</p>
          <Button onClick={() => void sync.reload()}>Try again</Button>
        </Page>
      );
    case 'ready':
      return <Board snapshot={sync.state.snapshot} sync={sync} />;
  }
}

export function BoardPage() {
  const { boardId = '' } = useParams();
  // The key gives every board its own state.
  return <BoardLoader key={boardId} boardId={boardId} />;
}
