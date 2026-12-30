import type { Card } from '@syncboard/protocol';
import { Button } from '../../components/Button';

interface CardTileProps {
  card: Card;
  canEdit: boolean;
  onOpen: () => void;
  onMove: () => void;
}

export function CardTile({ card, canEdit, onOpen, onMove }: CardTileProps) {
  return (
    <div className="flex items-start gap-1 rounded-md border border-stone-200 bg-white p-1 dark:border-stone-700 dark:bg-stone-900">
      <button
        type="button"
        onClick={onOpen}
        className="min-h-10 min-w-0 flex-1 cursor-pointer rounded px-2 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
      >
        <span className="block break-words">{card.title}</span>
        {card.description && (
          <span className="mt-1 line-clamp-2 block break-words text-stone-600 dark:text-stone-400">
            {card.description}
          </span>
        )}
      </button>
      {canEdit && (
        <Button variant="quiet" aria-label={`Move ${card.title}`} onClick={onMove}>
          Move
        </Button>
      )}
    </div>
  );
}
