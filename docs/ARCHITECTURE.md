# Architecture

## What exists now

| Part                | Responsibility                                                                        |
| ------------------- | ------------------------------------------------------------------------------------- |
| `apps/web`          | React app. Shows service health and keeps checking, so it recovers without a reload   |
| `apps/server`       | Fastify server. Owns the Postgres and Redis connections, health checks and migrations |
| `packages/protocol` | Zod schemas for messages between client and server                                    |
| `packages/domain`   | Pure rules that client and server must apply identically                              |

The server exposes two health routes:

- `GET /health/live` returns 200 while the process is running.
- `GET /health/ready` returns 200 when Postgres and Redis both answer within two seconds, and 503 otherwise. The body names the service that is down.

If Postgres or Redis goes away, the server stays up and reconnects. On SIGTERM or SIGINT it finishes requests in progress, closes its connections and exits. After ten seconds it exits with an error instead.

## Planned sync design

This is the target for Phases 2 to 5 and is not built yet.

1. The client gives each change a unique `opId`, applies it on screen and saves it in a local outbox.
2. The server checks permission, then locks the board row. In one transaction it assigns the next sequence number, applies the change and appends it to the operation log.
3. After the commit, the server acknowledges the sender and broadcasts the change.
4. Clients apply changes in sequence order. A gap means something was missed, so the client asks for the missing operations or a fresh snapshot.

Redis pub/sub carries broadcasts between server instances and may drop messages. Postgres is the only source of truth, and gap detection repairs missed broadcasts.
