import type { Card, Change } from '@syncboard/protocol';
import type { SubmitEvent } from 'react';
import { Button } from '../../components/Button';
import { ConfirmButton } from '../../components/ConfirmButton';
import { Dialog } from '../../components/Dialog';
import { formValue, TextArea, TextField } from '../../components/Field';
import { Notice } from '../../components/Notice';
import { useSubmit } from '../../components/useSubmit';

interface CardDialogProps {
  card: Card;
  canEdit: boolean;
  apply: (change: Change) => Promise<void>;
  onClose: () => void;
}

export function CardDialog({ card, canEdit, apply, onClose }: CardDialogProps) {
  const { busy, error, submit } = useSubmit();

  if (!canEdit) {
    return (
      <Dialog title={card.title} onClose={onClose}>
        <p className="break-words whitespace-pre-wrap">{card.description || 'No description.'}</p>
      </Dialog>
    );
  }

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = formValue(event.currentTarget, 'title').trim();
    // Browsers send line breaks from a form as \r\n.
    const description = formValue(event.currentTarget, 'description').replaceAll('\r\n', '\n');
    // Send only what changed, so someone else's edit to the other field is kept.
    const edit = {
      ...(title === card.title ? {} : { title }),
      ...(description === card.description ? {} : { description }),
    };
    void submit(async () => {
      if (Object.keys(edit).length > 0) {
        await apply({ type: 'card.edit', payload: { id: card.id, ...edit } });
      }
      onClose();
    });
  };

  return (
    <Dialog title="Edit card" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        {error && <Notice>{error.message}</Notice>}
        <TextField label="Title" name="title" defaultValue={card.title} required maxLength={200} />
        <TextArea
          label="Description"
          name="description"
          defaultValue={card.description}
          rows={6}
          maxLength={10_000}
        />
        <Button type="submit" variant="primary" disabled={busy}>
          Save
        </Button>
      </form>
      <div className="mt-6 border-t border-stone-200 pt-4 dark:border-stone-700">
        <ConfirmButton
          label="Archive card"
          question="Archive this card? It cannot be brought back."
          confirmLabel="Archive card"
          disabled={busy}
          onConfirm={() =>
            void submit(async () => {
              await apply({ type: 'card.archive', payload: { id: card.id } });
              onClose();
            })
          }
        />
      </div>
    </Dialog>
  );
}
