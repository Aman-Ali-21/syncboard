# SyncBoard: Phase 0 plan

Status: **approved 2026-12-29, in progress.** CI still has to pass on GitHub.
Source of truth: the Project 3 build guide. Versions checked on 2026-12-29.

## Goal

Phase 0 delivers the monorepo, Docker services and CI. Exit criterion: **one command starts everything.**

`pnpm dev` will start Postgres and Redis in Docker, wait until they are healthy, run migrations, then start the server and web app. The web page shows whether the server, Postgres and Redis are reachable.

Not in Phase 0: accounts, boards, operations, WebSockets, or any product table. `domain` and `protocol` start as nearly empty packages.

## Decisions needed

| # | Question | Recommendation |
|---|---|---|
| 1 | Docker is not installed on this PC. How should we get it? | Aman installs Docker Desktop. WSL 2 is already present. Memory is limited, so only Postgres and Redis run in containers; the apps run directly on Windows. |
| 2 | TypeScript 7.1.2 is current, but `typescript-eslint` 8.79.0 supports only versions below 6.1. Which do we use? | Pin TypeScript 6.0.3 and keep type-aware linting. Upgrade when the linter supports 7. |
| 3 | Where is the GitHub repo? | Aman creates an empty repo named `syncboard` and shares its URL. Local work can start without it, but CI cannot be proven until it exists. |

## Setup choices

- **Workspace:** pnpm workspaces, without Turborepo. Four packages do not justify another tool.
- **Shared packages:** `domain` and `protocol` compile to `dist` using TypeScript project references, so client and server run the same code.
- **Ports:** web 5173, server 3000, Postgres **5434**, Redis **6380**. These avoid the default ports, which other local projects often use.
- **Dependencies:** exact versions and a committed lockfile. Packages for later phases are added when first used.

## Versions

| Area | Pinned version |
|---|---|
| Runtime | Node 24 LTS (24.12.0 installed), pnpm 12.18.0 (installed) |
| Language and lint | TypeScript 6.0.3, ESLint 10.17.0, typescript-eslint 8.79.0, Prettier 3.10.3 |
| Web | React and React DOM 19.3.1, Vite 8.4.6, @vitejs/plugin-react 6.4.0, Tailwind CSS 4.3.5 |
| Server | Fastify 5.12.10, Zod 4.6.7, pino 10.4.0, ioredis 6.2.0, pg 8.23.1 |
| Database | Drizzle ORM 0.45.4, Drizzle Kit 0.31.11 |
| Tests | Vitest 5.1.2, fast-check 5.0.1, Testcontainers 12.2.4, Playwright 1.66.1 |
| Dev scripts | tsx 4.23.16, concurrently 10.1.0 |
| Images | postgres:18.7-alpine, redis:8.12.2-alpine |

## Tasks

One at a time, each on a short branch. Every task ends with lint, typecheck, tests and a summary.

| # | Task | Main files | Test or proof |
|---|---|---|---|
| 0.1 | Workspace, strict TypeScript, lint and format | root config, `AGENTS.md`, `.gitignore` | Lint and typecheck pass; a deliberate type error fails |
| 0.2 | `domain` and `protocol` packages | `packages/*` | One unit test and one fast-check property test |
| 0.3 | Postgres and Redis | `docker-compose.yml`, `.env.example` | Both report healthy; data survives a restart |
| 0.4 | Server: validated config, logging, health checks, graceful shutdown | `apps/server/src` | `/health/live` returns 200; `/health/ready` returns 503 when Postgres or Redis is down; missing config stops startup |
| 0.5 | Migration tooling with an empty baseline | `apps/server/src/db` | Testcontainers runs migrations twice on real Postgres without error |
| 0.6 | Web shell with loading, healthy and unavailable states | `apps/web/src` | Component tests; usable at 360 px |
| 0.7 | One-command start and browser test | root scripts, `tests/e2e` | `pnpm dev` works from a fresh clone after `pnpm install` and copying `.env.example`; Playwright sees the healthy page |
| 0.8 | CI | `.github/workflows/ci.yml` | Lint, typecheck, unit, property, integration, build and end-to-end jobs are green on a pull request |
| 0.9 | Documentation | `README.md`, `docs/ARCHITECTURE.md`, `docs/adr/0001-server-ordering.md` | Setup steps followed from a fresh clone |

Tasks 0.1, 0.2 and 0.6 can be finished without Docker. The rest need it for full verification, and 0.8 also needs the GitHub repo.

## Phase 0 is done when

- [ ] `pnpm dev` starts the whole stack from a fresh clone.
- [ ] Stopping Postgres or Redis shows the unavailable state, and restarting it recovers.
- [ ] All CI jobs pass on a pull request.
- [ ] No secrets are in git; `.env.example` has local-only values.
- [ ] Decisions are explained and Aman has been asked three interview-style questions.

## Gaps in the guide to settle later

These do not block Phase 0. Each needs an answer before the phase shown.

| Phase | Gap | Proposed answer |
|---|---|---|
| 1 | No sign-in method is named, and the data model has no password or session storage | Email and password, with a password hash on `users` and a `sessions` table |
| 1 | No email service is listed for invites | Owner copies an expiring invite link |
| 1 | Phase 1 asks for card CRUD over HTTP, but the HTTP contract has no list or card routes | Put changes behind one server function that Phase 2 converts to operations, so Phase 1 work is not thrown away |
| 2 | "The other user is told" about a same-field conflict, but `cards.version` cannot show which field changed | Each operation carries the last `seq` its client had seen; the server checks the log for later changes to that field |
| 2 | Returning the earlier result for a repeated `opId` could expose another user's result | Return it only when the board and user match; otherwise reject |
| 6 | The operation log covers board content, but the guide does not say whether member and role changes are audited | Record them as operations too |
| 6 | Undo is undefined when someone else has since changed the same field | Reject the undo with a reason instead of overwriting their work |
