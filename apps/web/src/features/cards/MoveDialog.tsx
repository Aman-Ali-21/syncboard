import { positionAt } from '@syncboard/domain';
import type { Card, Change, Snapshot } from '@syncboard/protocol';
import { useState, type SubmitEvent } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Select } from '../../components/Field';
import { Notice } from '../../components/Notice';
import { useSubmit } from '../../components/useSubmit';

interface MoveDialogProps {
  card: Card;
  snapshot: Snapshot;
  apply: (change: Change) => Promise<void>;
  onClose: () => void;
}

export function MoveDialog({ card, snapshot, apply, onClose }: MoveDialogProps) {
  const { busy, error, submit } = useSubmit();
  const inList = (listId: string) => snapshot.cards.filter((item) => item.listId === listId);
  const currentIndex = inList(card.listId).findIndex((item) => item.id === card.id);
  const [listId, setListId] = useState(card.listId);
  const [index, setIndex] = useState(currentIndex);

  const others = inList(listId).filter((item) => item.id !== card.id);

  const move = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit(async () => {
      if (listId !== card.listId || index !== currentIndex) {
        const position = positionAt(others, index);
        await apply({ type: 'card.move', payload: { id: card.id, listId, position } });
      }
      onClose();
    });
  };

  return (
    <Dialog title={`Move “${card.title}”`} onClose={onClose}>
      <form onSubmit={move} className="space-y-4">
        {error && <Notice>{error.message}</Notice>}
        <Select
          label="List"
          value={listId}
          onChange={(event) => {
            const target = event.target.value;
            setListId(target);
            // Back to where it was, or to the end of another list.
            setIndex(target === card.listId ? currentIndex : inList(target).length);
          }}
        >
          {snapshot.lists.map((list) => (
            <option key={list.id} value={list.id}>
              {list.title}
            </option>
          ))}
        </Select>
        <Select
          label="Position"
          value={index}
          onChange={(event) => {
            setIndex(Number(event.target.value));
          }}
        >
          {[...others, null].map((next, i) => (
            <option key={next?.id ?? 'end'} value={i}>
              {next ? `${String(i + 1)}: before “${next.title}”` : `${String(i + 1)}: at the end`}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="primary" disabled={busy}>
          Move card
        </Button>
      </form>
    </Dialog>
  );
}
