# Architecture

## What exists now

| Part                | Responsibility                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`          | React app: accounts, boards, lists, cards, members and invites, plus a `/status` page                                              |
| `apps/server`       | Fastify server. Accounts, roles and every change to a board; owns the Postgres and Redis connections, health checks and migrations |
| `packages/protocol` | Zod schemas for messages between client and server                                                                                 |
| `packages/domain`   | Pure rules that client and server must apply identically                                                                           |

The server exposes two health routes:

- `GET /health/live` returns 200 while the process is running.
- `GET /health/ready` returns 200 when Postgres and Redis both answer within two seconds, and 503 otherwise. The body names the service that is down.

If Postgres or Redis goes away, the server stays up and reconnects. On SIGTERM or SIGINT it finishes requests in progress, closes its connections and exits. After ten seconds it exits with an error instead.

## Requests

| Route                                                                        | Who                                                  |
| ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| `POST /auth/sign-up`, `/auth/sign-in`, `/auth/sign-out`, `GET /auth/me`      | Anyone                                               |
| `GET /boards`, `POST /boards`                                                | Signed-in users                                      |
| `GET /boards/:id/snapshot`, `GET /boards/:id/members`                        | Members                                              |
| `POST /boards/:id/ops`                                                       | Owners and editors; renaming the board is for owners |
| `POST /boards/:id/invites`, `PATCH` and `DELETE /boards/:id/members/:userId` | Owners; anyone can remove themselves                 |
| `POST /invites/accept`                                                       | Signed-in users with a valid link                    |

Errors always look like `{ "error": { "code", "message", "fields"? } }`. People who are not on a board get 404, so they cannot tell whether it exists.

## Changing a board

Every change to lists, cards or the board name goes through `applyOperation` in `apps/server/src/boards/operations.ts`. In one transaction it locks the board row, reads the user's current role, validates the operation and applies it. Changes to one board therefore happen one at a time. Phase 2 adds the sequence number and the operation log at this point.

In the web app, pages read and change a board only through `apps/web/src/sync/useBoard.ts`. It currently reloads the board after each change. Phases 3 and 4 replace it with live and optimistic updates.

Lists and cards are ordered by text keys from `packages/domain/src/position.ts`. A new key always fits between two others, so moving one card changes only that card. Equal keys are ordered by id.

## Accounts and security

- Passwords are hashed with scrypt. Session and invite tokens are random, and only their hashes are stored.
- The session cookie is `HttpOnly` and `SameSite=Lax`, and also `Secure` when the app is served over HTTPS.
- Requests that change data must send the app's own `Origin` and use JSON.
- Redis counts sign-in attempts and changes. If it is down, these requests are refused, because guessing could not be limited.
- Limits per address use the address of the direct connection. Behind a proxy, Fastify's `trustProxy` must be set, which is part of the Phase 7 deployment.

## Planned sync design

This is the target for Phases 2 to 5 and is not built yet.

1. The client gives each change a unique `opId`, applies it on screen and saves it in a local outbox.
2. The server checks permission, then locks the board row. In one transaction it assigns the next sequence number, applies the change and appends it to the operation log.
3. After the commit, the server acknowledges the sender and broadcasts the change.
4. Clients apply changes in sequence order. A gap means something was missed, so the client asks for the missing operations or a fresh snapshot.

Redis pub/sub carries broadcasts between server instances and may drop messages. Postgres is the only source of truth, and gap detection repairs missed broadcasts.
