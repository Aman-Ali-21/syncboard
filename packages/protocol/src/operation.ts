import { z } from 'zod';
import { boardNameSchema, type Role } from './board.js';
import { label, text } from './text.js';

/** Base-62 digits, never ending in "0". See `position.ts` in the domain package. */
export const POSITION_KEY = /^[0-9A-Za-z]*[1-9A-Za-z]$/;

const id = z.uuid();
const position = z.string().max(256).regex(POSITION_KEY);
const title = label(200);
const description = text(10_000);

const operation = <Type extends string, Payload extends z.ZodType>(type: Type, payload: Payload) =>
  // The client creates opId, so a retry can be recognised as the same operation.
  z.strictObject({ opId: z.uuid(), type: z.literal(type), payload });

export const operationSchema = z.discriminatedUnion('type', [
  operation('board.rename', z.strictObject({ name: boardNameSchema })),
  operation('list.create', z.strictObject({ id, title, position })),
  operation('list.rename', z.strictObject({ id, title })),
  operation('list.move', z.strictObject({ id, position })),
  operation('list.archive', z.strictObject({ id })),
  operation('card.create', z.strictObject({ id, listId: id, title, position })),
  operation(
    'card.edit',
    z
      .strictObject({ id, title: title.exactOptional(), description: description.exactOptional() })
      .refine((edit) => edit.title !== undefined || edit.description !== undefined),
  ),
  operation('card.move', z.strictObject({ id, listId: id, position })),
  operation('card.archive', z.strictObject({ id })),
]);

export type Operation = z.infer<typeof operationSchema>;

type WithoutId<O> = O extends unknown ? Omit<O, 'opId'> : never;
/** What someone wants to change, before it is sent as an operation with its own id. */
export type Change = WithoutId<Operation>;

export const canApply = (role: Role, type: Operation['type']): boolean =>
  role === 'owner' || (role === 'editor' && type !== 'board.rename');
