# AR0892 - Review 1

- Job: 2026-12-30-review-85700e71
- Branch: arthur/2026-12-30-worker-da7f8c41
- Commit reviewed: d94274562ce2c4c06a97b5c29e56c1778fa867f5
- Verdict: PASS

## Final message

## Findings

None that block the merge. Every Done means point is met:

- **Cap and refusal:** `spawn-rules.ts` refuses a spawn or continue at the project's cap before any record exists. The message names the cap and only that project's running jobs.
- **Global cap:** it is still checked first and its message is unchanged. A project without `maxAgents` is held by the global cap alone.
- **Edge cases, each with a test:**
  - a project cap above or equal to the global one
  - nine bad values refused at load, each with and without a `chat`
  - a job's end freeing its slot, while another project's end does not
  - a review counting as a job of its project
  - a refused hand-back tried again when a slot of its project frees
  - two spawns at once for the last slot
- **Docs:** the option table, `arthur spawn --help`, `coordinator.md`, `orchestration.md`, the example config and the roadmap all say it. I searched for `maxAgents`, `every project counted` and `orchestration.project(` and found no stale line.
- **Work beyond the ticket's Scope:** the worker gives a reason for each of its three additions, and they hold. `test/hand-back-cap.test.ts` loads two plugins together. It sits in the root `test/`, where other tests already import plugins, and not in a plugin's own tests.

## Notes

- (minor) packages/orchestration/src/sessions.ts:49: an explicit `chat: undefined` beside a cap is refused with a confusing message. `Piece` allows `{ chat: undefined, maxAgents: 2 }`, but the load refuses it with `expected ... or { maxAgents } alone, got {"maxAgents":2}`, because `JSON.stringify` drops the undefined key. It fails safe.
- (minor) packages/orchestration/docs/commands/coordinator.md:238: the new bullet points to "A project's file" in `arthur projects --help`, whose list of helpers does not name `orchestration.project(...)`. That omission is older than this branch.

## Checks

All ran on `d9427456`. The checkout is clean and every mutation was restored.

- **`npm run check && npm test`:** the type check passed. Of 2590 tests, 2524 passed, 0 failed and 66 were skipped. The skips I read give no systemd user manager or no Unix sockets in the job's sandbox. The counts match the worker's.
- **`npm run mutate`:** the first call ran out of time with 21 mutants left, so I ran it again to the end: 58 mutants, 55 caught, 3 survived.
- **The three survivors:** `orchestration.ts:201`, `sessions.ts:22` and `sessions.ts:25`, the same as the worker's. They change only types and comments. I made each type change by hand and `tsc` rejected all three, including `sessions.ts:22`, which the worker had not tried.
- **Mutations by hand:** 7 tried and all caught by `project-cap.test.ts`, `context.test.ts` or `hand-back-cap.test.ts`; unmutated, those files pass 32 of 32.
  - project filter removed
  - in-a-run filter removed
  - limit moved by one
  - project refusal disabled
  - project cap checked before the global one
  - load check disabled
  - `### Slots` suffix dropped
- **`npx arthur spawn --help`:** prints the new refusal line.
- **Real CLI, not reproduced:** I set up two projects in a temporary folder, but `arthur spawn` is refused inside a job, and `arthur jobs` would not load that config there. I did not work around either. The worker's CLI run therefore rests on its own report; the same behaviour is covered by the tests above, which run against the fake host with real job records.

PASS