# Rules for AI agents

The build guide is the source of truth. The approved plan is in `docs/PLAN.md`.

- Work on one phase and one small task at a time. Stop for approval between phases.
- For each task: restate it, list the files, write tests, implement, then run
  `pnpm lint`, `pnpm typecheck`, `pnpm format:check` and `pnpm test`.
- Check official docs for the installed versions. Never invent an API.
- Pin exact versions. Do not add a dependency without a reason.
- Never commit secrets, weaken tests, or use `any` to hide errors.
- Do not replace the sync protocol with a ready-made sync library.
- `packages/domain` stays pure and deterministic: no clock, randomness, network or storage.
- UI components never use the socket directly; they go through the sync layer.
- Ask when requirements are unclear or conflict.
