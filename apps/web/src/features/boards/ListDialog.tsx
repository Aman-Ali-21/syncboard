import { positionAt } from '@syncboard/domain';
import type { Change, List } from '@syncboard/protocol';
import { Button } from '../../components/Button';
import { ConfirmButton } from '../../components/ConfirmButton';
import { Dialog } from '../../components/Dialog';
import { NameForm } from '../../components/NameForm';
import { Notice } from '../../components/Notice';
import { useSubmit } from '../../components/useSubmit';

interface ListDialogProps {
  list: List;
  lists: List[];
  apply: (change: Change) => Promise<void>;
  onClose: () => void;
}

export function ListDialog({ list, lists, apply, onClose }: ListDialogProps) {
  const { busy, error, submit } = useSubmit();
  const index = lists.findIndex((item) => item.id === list.id);
  const others = lists.filter((item) => item.id !== list.id);

  const change = (next: Change) =>
    submit(async () => {
      await apply(next);
      onClose();
    });
  const moveTo = (target: number) =>
    void change({
      type: 'list.move',
      payload: { id: list.id, position: positionAt(others, target) },
    });

  return (
    <Dialog title="Edit list" onClose={onClose}>
      <div className="space-y-6">
        {error && <Notice>{error.message}</Notice>}
        <NameForm
          label="List name"
          initial={list.title}
          submitLabel="Save name"
          maxLength={200}
          busy={busy}
          onSubmit={(title) => change({ type: 'list.rename', payload: { id: list.id, title } })}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={busy || index <= 0}
            onClick={() => {
              moveTo(index - 1);
            }}
          >
            Move left
          </Button>
          <Button
            disabled={busy || index === lists.length - 1}
            onClick={() => {
              moveTo(index + 1);
            }}
          >
            Move right
          </Button>
        </div>
        <ConfirmButton
          label="Archive list"
          question="Archive this list and all its cards? They cannot be brought back."
          confirmLabel="Archive list"
          disabled={busy}
          onConfirm={() => void change({ type: 'list.archive', payload: { id: list.id } })}
        />
      </div>
    </Dialog>
  );
}
