# AR0759 - Outcome

- Merged: 2026-12-05, `af3accf2`
- Branch: arthur/2026-12-05-worker-1762c024
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $3.75, reviews $1.29; review rounds 2

## What went in

- `packages/dokploy/src/dokploy-env.ts`: `env set` reads its value from stdin (one trailing newline dropped). It refuses, before any request, a value given as a word, a terminal on stdin, and no input at all.
- `packages/dokploy/src/dokploy-args.ts`: the usage line shows `env <app> set <NAME> (its value on stdin)`. `env set` takes a name plus at most one more word, which `dokploy-env.ts` then refuses.
- `packages/dokploy/test/dokploy-setup.test.ts`: the `env set` tests pipe their value in. New rows cover the word, terminal and empty-input refusals and the dropped newline. A real-CLI test checks the value reaches the app while `command-ran` and `events.jsonl` never hold it.
- `packages/dokploy/test/dokploy.test.ts`: new usage line. `env <app> set A` is no longer wrong usage; `set` with no name, and `set -A`, are.
- `packages/dokploy/docs/commands/dokploy.md`: usage, the `env set` item, refusals and wrong usage describe the stdin form, and note that a refused word is already in `command-ran`.
- `packages/orchestration/roles/coordinator.md`: line 49 says an env value goes in through `printf '%s' '<value>' | arthur dokploy env <app> set <NAME>`, never as a word.
- `spec/roadmap.md`: the dokploy entry lists AR0759 and describes `env set` taking its value on stdin, with its refusals.
- `test/structure.test.ts`: dokploy line budget 887 → 899.
- `spec/features/AR0759-arthur-dokploy-env-set-writes-the-secret-value-into-the-event-log-the-activity/findings.md`: F1 (a refused value-word is still logged by `command-ran`) and F2 (stdin that never closes blocks; `\r` kept).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1913/1985 passed.

## Left open

- Deferred (client summary): F1. A value given as a word to `env set` is refused, yet its `command-ran` still logs it
- Deferred (client summary): F2. `env set` waits forever on a standard input that stays open
