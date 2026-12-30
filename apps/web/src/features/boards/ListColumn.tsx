import { positionAt } from '@syncboard/domain';
import type { Card, Change, List } from '@syncboard/protocol';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { NameForm } from '../../components/NameForm';
import { Notice } from '../../components/Notice';
import { useSubmit } from '../../components/useSubmit';
import { CardTile } from '../cards/CardTile';

interface ListColumnProps {
  list: List;
  cards: Card[];
  canEdit: boolean;
  apply: (change: Change) => Promise<void>;
  onEditList: () => void;
  onOpenCard: (cardId: string) => void;
  onMoveCard: (cardId: string) => void;
}

export function ListColumn({
  list,
  cards,
  canEdit,
  apply,
  onEditList,
  onOpenCard,
  onMoveCard,
}: ListColumnProps) {
  const [adding, setAdding] = useState(false);
  const { busy, error, submit } = useSubmit();
  // A new form for every added card, which clears it and puts the cursor back.
  const [added, setAdded] = useState(0);

  const addCard = (title: string) =>
    submit(async () => {
      await apply({
        type: 'card.create',
        payload: {
          id: crypto.randomUUID(),
          listId: list.id,
          title,
          position: positionAt(cards, cards.length),
        },
      });
      setAdded((count) => count + 1);
    });

  return (
    <section
      aria-label={list.title}
      className="flex max-h-full w-72 max-w-[calc(100vw-2rem)] shrink-0 flex-col rounded-lg bg-stone-200/70 p-2 dark:bg-stone-800/60"
    >
      <div className="flex items-start justify-between gap-2 pb-2 pl-2">
        <h2 className="min-w-0 pt-2 font-semibold break-words">
          {list.title}{' '}
          <span className="font-normal text-stone-600 dark:text-stone-400">
            <span className="sr-only">cards: </span>
            {cards.length}
          </span>
        </h2>
        {canEdit && (
          <Button variant="quiet" aria-label={`Edit list ${list.title}`} onClick={onEditList}>
            Edit
          </Button>
        )}
      </div>
      <ul className="-m-1 min-h-0 space-y-2 overflow-y-auto p-1">
        {cards.map((card) => (
          <li key={card.id}>
            <CardTile
              card={card}
              canEdit={canEdit}
              onOpen={() => {
                onOpenCard(card.id);
              }}
              onMove={() => {
                onMoveCard(card.id);
              }}
            />
          </li>
        ))}
      </ul>
      {cards.length === 0 && (
        <p className="px-2 py-1 text-sm text-stone-600 dark:text-stone-400">No cards yet.</p>
      )}
      {canEdit && (
        <div className="space-y-2 pt-2">
          {error && <Notice>{error.message}</Notice>}
          {adding ? (
            <>
              <NameForm
                key={added}
                label="Card title"
                submitLabel="Add card"
                maxLength={200}
                busy={busy}
                autoFocus
                onSubmit={addCard}
              />
              <Button
                variant="quiet"
                onClick={() => {
                  setAdding(false);
                }}
              >
                Done
              </Button>
            </>
          ) : (
            <Button
              variant="quiet"
              aria-label={`Add a card to ${list.title}`}
              className="w-full"
              onClick={() => {
                setAdding(true);
              }}
            >
              Add a card
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
