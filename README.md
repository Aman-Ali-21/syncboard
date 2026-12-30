# SyncBoard

A shared Kanban board that stays correct when several people edit at once or lose their connection. Every change is ordered by the server, so all clients end up in the same state.

**Status:** Phase 0 is complete; phases run from 0 to 7. The project setup, server health checks and web shell work. Accounts, boards and live sync are not built yet.

## Run it

You need Node 24.12 or later (24.x), pnpm 12 and Docker.

```sh
pnpm install
cp .env.example .env
pnpm dev
```

Open <http://localhost:5173>. The page should say "All services running". Ctrl+C stops the apps, and `pnpm services:down` stops Postgres and Redis but keeps their data.

## Commands

| Command                                            | What it does                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm dev`                                         | Starts the databases, runs migrations, then starts the server and web app |
| `pnpm test`                                        | Unit and property tests                                                   |
| `pnpm test:integration`                            | Tests against real Postgres and Redis (needs Docker)                      |
| `pnpm test:e2e`                                    | Browser test (needs Docker, and Chrome when run locally)                  |
| `pnpm lint`, `pnpm typecheck`, `pnpm format:check` | Static checks                                                             |
| `pnpm db:generate`, `pnpm db:migrate`              | Create and apply database migrations                                      |

## Stack

React, Vite and Tailwind CSS; Fastify, PostgreSQL with Drizzle, and Redis; Zod for messages shared by client and server; Vitest, fast-check, Testcontainers and Playwright for tests.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Why the server orders changes](docs/adr/0001-server-ordering.md)
- [Phase 0 plan](docs/PLAN.md)
- [Phase 1 plan](docs/PLAN-PHASE-1.md)
