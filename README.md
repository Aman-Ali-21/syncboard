# SyncBoard

A shared Kanban board that stays correct when several people edit at once or lose their connection. Every change is ordered by the server, so all clients end up in the same state.

**Status:** Phase 1 of 0 to 7 is built. You can create an account, make boards, invite people as editors or viewers, and work with lists and cards. Live updates, offline edits and drag and drop are not built yet, so reload the page to see other people's changes.

## Run it

You need Node 24.12 or later (24.x), pnpm 12 and Docker.

```sh
pnpm install
cp .env.example .env
pnpm dev
```

Open <http://localhost:5173>. Create an account to start. <http://localhost:5173/status> shows whether the server, Postgres and Redis are running. Ctrl+C stops the apps, and `pnpm services:down` stops Postgres and Redis but keeps their data.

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

React, React Router, Vite and Tailwind CSS; Fastify, PostgreSQL with Drizzle, and Redis; Zod for messages shared by client and server; Vitest, fast-check, Testcontainers and Playwright for tests.

## Known limitations

- A forgotten password cannot be reset, because there is no email service.
- Archived lists and cards cannot be brought back.
- An unused invite link cannot be cancelled. It expires after 7 days.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Why the server orders changes](docs/adr/0001-server-ordering.md)
- [Phase 0 plan](docs/PLAN.md)
- [Phase 1 plan](docs/PLAN-PHASE-1.md)
