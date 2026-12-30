import { z } from 'zod';
import { label } from './text.js';

export const roleSchema = z.enum(['owner', 'editor', 'viewer']);
export type Role = z.infer<typeof roleSchema>;

export const boardNameSchema = label(120);
export const createBoardSchema = z.strictObject({ name: boardNameSchema });

export const boardSummarySchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  role: roleSchema,
});
export type BoardSummary = z.infer<typeof boardSummarySchema>;

export const listSchema = z.strictObject({
  id: z.uuid(),
  title: z.string(),
  position: z.string(),
});
export type List = z.infer<typeof listSchema>;

export const cardSchema = z.strictObject({
  id: z.uuid(),
  listId: z.uuid(),
  title: z.string(),
  description: z.string(),
  position: z.string(),
  version: z.int(),
});
export type Card = z.infer<typeof cardSchema>;

/** Everything visible on a board. Archived lists, and cards that are archived or in them, are left out. */
export const snapshotSchema = z.strictObject({
  board: boardSummarySchema,
  lists: z.array(listSchema),
  cards: z.array(cardSchema),
});
export type Snapshot = z.infer<typeof snapshotSchema>;

export const memberSchema = z.strictObject({
  userId: z.uuid(),
  name: z.string(),
  role: roleSchema,
});
export type Member = z.infer<typeof memberSchema>;

export const changeRoleSchema = z.strictObject({ role: roleSchema });

/** Owners are made by changing a member's role, never by a link that could be forwarded. */
export const createInviteSchema = z.strictObject({ role: roleSchema.exclude(['owner']) });
export const inviteSchema = z.strictObject({ token: z.string(), expiresAt: z.iso.datetime() });
export type Invite = z.infer<typeof inviteSchema>;
export const acceptInviteSchema = z.strictObject({ token: z.string().min(1).max(100) });
