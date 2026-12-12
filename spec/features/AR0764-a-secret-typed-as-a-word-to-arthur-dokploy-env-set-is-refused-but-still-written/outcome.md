# AR0764 - Outcome

- Merged: 2026-12-12, `7dbf9f6f`
- Branch: arthur/2026-12-11-worker-a46c7330
- Reviews: review-1.md PASS
- Cost: worker $4.92, reviews $0.51; review rounds 1

## What went in

- packages/core/src/commands.ts: `Command.loggedWords?: number`, and registration refuses anything but a whole number of 0 or more, or absent.
- packages/core/src/cli.ts: `command-ran` logs only the first `loggedWords` words of a command that sets it, else all of them.
- packages/core/test/commands.test.ts: refusal rows for -1, 1.5, "4", NaN, Infinity, null and true; 0 and 4 register.
- packages/core/test/cli.test.ts: a command with `loggedWords: 1` or `0` logs only those words; one without the field logs every word.
- packages/core/docs/commands/help.md: lists the `loggedWords` refusal at registration.
- docs/plugin-api.md: the AR0764 change entry, the `Command` row with `loggedWords`, and the `command-ran` row's `args` cut.
- packages/dokploy/src/dokploy.ts: registers `dokploy` with `loggedWords: 4`, with a comment on why 4.
- packages/dokploy/src/dokploy-env.ts: the refusal of a value given as a word now says "which the process list shows".
- packages/dokploy/test/dokploy-setup.test.ts: a value refused as a word, with a flag before it or not, appears in no line of `events.jsonl`; the refusal text is updated.
- packages/dokploy/docs/commands/dokploy.md: says the logs keep the first four words of a call; the `env set` refusal no longer says the value is logged.
- packages/docker/test/labels.test.ts: removes a surrounding job's `COMPOSE_PROJECT_NAME` and `docker/jobs/<id>` `PATH` entry before it starts its fake jobs.
- packages/orchestration/roles/coordinator.md: the reason for stdin is now the process list, not Arthur's logs.
- spec/roadmap.md: entry 113 lists AR0764 and says a value typed as a word is in no log.
- test/structure.test.ts: line budgets core 7684 and dokploy 900.
- spec/features/AR0764-a-secret-typed-as-a-word-to-arthur-dokploy-env-set-is-refused-but-still-written/findings.md: F1, the mistyped calls that still log a secret (open); F2, the docker test's isolation (fixed in 68e31056).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1925/1997 passed.

## Left open

- Deferred (client summary): F1. A secret typed as the fourth word of a mistyped `arthur dokploy env` call is still logged
