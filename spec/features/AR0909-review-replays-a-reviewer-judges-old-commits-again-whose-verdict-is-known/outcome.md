# AR0909 - Outcome

- Merged: 2027-01-01, `f9fa2a28`
- Branch: arthur/2026-12-31-worker-0e0781a0
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $20.76, reviews $3.32; review rounds 2

## What went in

- `packages/develop/src/review-replay.ts`: new; the command, the `review-replay` kind, its task, the scoring, the leak check and the owner's wake
- `packages/develop/src/replay-set.ts`: new; the ten commits, each with its expected result, its known finding and the words that name it
- `packages/develop/src/develop.ts`: registers the replay
- `packages/develop/src/develop-options.ts`: the plugin's summary names `arthur review-replay`
- `packages/develop/docs/commands/review-replay.md`: new; the command's doc page
- `packages/develop/docs/develop.md`: a paragraph on the replay
- `packages/develop/test/review-replay.test.ts`: new; tests the command, its machine, scoring, leak check, refusals and wake
- `packages/develop/test/replay-set.test.ts`: new; checks the set against the filed reviews, the doc page and other wordings
- `packages/develop/test/eval.test.ts`: the command list holds `review-replay`
- `test/review-replay.test.ts`: new; a replay beside the real delivery plugin changes nothing
- `test/job-gate.test.ts`: `review-replay` is refused inside a job
- `test/structure.test.ts`: `develop`'s line budget is 950
- `spec/roadmap.md`: entry 67 has a "Since AR0909" line
- `spec/features/AR0909-review-replays-a-reviewer-judges-old-commits-again-whose-verdict-is-known/findings.md`: new; F1
- `README.md`: the develop row names the command
- `arthur.config.example.ts`: the develop comment names the command
- `arthur.mmd`: the develop node names the command
- `docs/architecture/core-and-plugins.mmd`: the develop node names review replays
- `docs/plugin-api.md`: develop is listed as a provider of `coordinator.wake`

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2683/2756 passed.

## Left open

- Deferred (client summary): F1. A replayed reviewer can still read the known findings in main's other files
- Deferred (client summary): F2. a replay's `npm run mutate` runs as a worker's, not a review's
