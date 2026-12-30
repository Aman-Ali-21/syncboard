export {
  signInSchema,
  signUpSchema,
  userSchema,
  type SignIn,
  type SignUp,
  type User,
} from './auth.js';
export { errorSchema, type ErrorBody } from './error.js';
export { readinessSchema, type Readiness } from './health.js';

/** Included in every WebSocket message from Phase 3 onwards. */
export const PROTOCOL_VERSION = 1;
