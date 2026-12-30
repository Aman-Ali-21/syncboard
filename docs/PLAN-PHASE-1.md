# SyncBoard: Phase 1 plan

Status: **built 2026-12-30.** CI still has to pass on a pull request.
Versions checked on 2026-12-30.

## Goal

People can sign up, create boards, invite others and work with lists and cards over HTTP. Exit criterion from the build guide: **role tests pass.**

Not in Phase 1: live updates, the operation log, offline edits, and drag and drop. Until Phase 3, you reload the page to see other people's changes.

## Decisions to approve

| # | Question | Proposal |
|---|---|---|
| 1 | How do people sign in? | Email and password |
| 2 | How are invites sent? | The owner copies a link. It works once and expires after 7 days |
| 3 | What if someone forgets their password? | No reset in v1, because there is no email service. Listed as a known limitation |
| 4 | How do list and card changes reach the server? | One route, `POST /boards/:id/ops`, that accepts a typed operation. Phase 2 adds sequence numbers and the log behind it, so this work is kept |
| 5 | How are cards moved without drag and drop? | A "Move" menu on each card. It stays as the keyboard alternative when drag and drop arrives in Phase 4 |

## Who can do what

| Action | Owner | Editor | Viewer | Not a member |
|---|---|---|---|---|
| See the board | Yes | Yes | Yes | 404 |
| Create, edit, move and archive lists and cards | Yes | Yes | 403 | 404 |
| Rename the board, invite, change roles, remove members | Yes | 403 | 403 | 404 |

Outsiders get 404, so they cannot tell whether a board exists. A board always keeps at least one owner.

## Data

| Table | Columns added in Phase 1 |
|---|---|
| `users` | id, email (unique, lower case), name, password_hash |
| `sessions` | token_hash, user_id, expires_at |
| `boards` | id, name |
| `memberships` | board_id, user_id, role |
| `lists` | id, board_id, title, position, archived_at |
| `cards` | id, board_id, list_id, title, description, position, version, archived_at |
| `invites` | board_id, token_hash, role, expires_at |

`sessions` and `password_hash` are additions to the guide's data model. `operations` and `boards.current_seq` arrive in Phase 2. The database itself prevents a card from pointing to a list on another board.

## Security

- **Passwords:** Node's built-in `scrypt` with a random salt, 12 to 128 characters. No extra dependency.
- **Sessions:** a random token in an `HttpOnly`, `SameSite=Lax` cookie, also `Secure` in production. Only its hash is stored. Sessions last 30 days, and signing out deletes them.
- **CSRF:** requests that change data must come from the app's own origin and use JSON.
- **Rate limits:** sign-up and sign-in are limited per address and per email, with counts in Redis. A small helper does this, so no rate-limit package is needed.
- **Sign-in errors** never reveal whether the email exists. Sign-up does say when an email is taken; avoiding that needs an email service.
- **Invite tokens** go after `#` in the link, so they do not reach server logs. Only their hash is stored.
- **Every request** checks membership again and has a size limit.

## New dependencies

| Package | Version | Reason |
|---|---|---|
| `@fastify/cookie` | 11.1.6 | Session cookie |
| `@fastify/helmet` | 13.2.1 | Security headers |
| `react-router` | 8.5.5 | Sign-in, boards, board and invite pages |
| `@testing-library/user-event` | 14.6.15 | Realistic form tests |

## Tasks

One at a time. Every task ends with lint, typecheck, tests and a summary.

| # | Task | Main proof |
|---|---|---|
| 1.1 | Tables and migration | Runs on real Postgres; duplicate emails and cross-board cards are refused |
| 1.2 | Position keys in `domain` | Property test: a new item always fits between two others, in a stable order |
| 1.3 | Sign up, sign in, sign out | Tests for wrong password, expired session, wrong origin and rate limit |
| 1.4 | Boards and role checks | Every cell of the role table above is tested |
| 1.5 | Invites and members | Expired, reused and invalid links fail; the last owner cannot leave or be demoted |
| 1.6 | List and card operations, and the board snapshot | Every operation tested by role; edits to archived cards are rejected with a reason |
| 1.7 | Web: sign-in and board list | Loading, empty and error states tested |
| 1.8 | Web: board, cards, members and invites | Works by keyboard and at 360 px; viewers see no edit controls |
| 1.9 | Browser test and documentation | Owner invites an editor and a viewer in separate browsers; the viewer cannot edit |

## Phase 1 is done when

- [x] Every cell of the role table has a passing test over HTTP.
- [x] The two-person invite flow passes in a real browser.
- [ ] CI passes on the pull request.
- [x] README and architecture notes are updated.
- [ ] Decisions are explained and Aman has been asked three interview-style questions.
