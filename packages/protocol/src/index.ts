export {
  signInSchema,
  signUpSchema,
  userSchema,
  type SignIn,
  type SignUp,
  type User,
} from './auth.js';
export {
  acceptInviteSchema,
  boardSummarySchema,
  cardSchema,
  changeRoleSchema,
  createBoardSchema,
  createInviteSchema,
  inviteSchema,
  listSchema,
  memberSchema,
  roleSchema,
  snapshotSchema,
  type BoardSummary,
  type Card,
  type Invite,
  type List,
  type Member,
  type Role,
  type Snapshot,
} from './board.js';
export { errorSchema, type ErrorBody } from './error.js';
export { readinessSchema, type Readiness } from './health.js';
export {
  canApply,
  operationSchema,
  POSITION_KEY,
  type Change,
  type Operation,
} from './operation.js';

/** Included in every WebSocket message from Phase 3 onwards. */
export const PROTOCOL_VERSION = 1;
