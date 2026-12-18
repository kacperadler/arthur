# AR0811 - Outcome

- Merged: 2026-12-18, `99fb6ea8`
- Branch: arthur/2026-12-18-worker-b949669b
- Reviews: review-1.md FAIL, review-2.md FAIL, review-3.md PASS
- Cost: worker $9.20, reviews $2.37; review rounds 3

## What went in

- `packages/core/src/spawn-check.ts`: `pass()` resolves to `{ release, spend }`; `spend` runs the checks' returned functions, and the caller runs it once nothing may refuse.
- `packages/core/src/jobs.ts`: a spawn runs `spend` after its worktree, record and prepares, before `job-started`, and a throw from it removes the worktree and record; a continue's check passes `spend` on; the `Spawn` comment says when a spend runs.
- `packages/core/src/job-control.ts`: `continueJob` runs `spend` after its prepares and the wait for an old wrapper, before the remote start, the record writes and `moveJob`; its `steps.check` type includes `spend`.
- `packages/core/src/remote-job.ts`: `remote-job continue` hands `continueJob` an empty `spend`.
- `packages/core/test/jobs.test.ts`: a spend runs only once the record exists; a spawn whose worktree is refused or whose prepare throws spends nothing; one that starts spends after its prepares.
- `packages/core/test/job-control.test.ts`: a continue refused by its prepares or by the wrapper wait spends nothing; one whose spend throws leaves the record as it was and starts nothing; one that starts spends before anything is written.
- `packages/core/test/machine-spawn.test.ts`: a continue on another machine whose spend throws starts nothing there and writes nothing here.
- `packages/core/docs/commands/spawn.md`: the `--budget 0` decision is spent once the spawn's prepares ran; a spawn that fails before that leaves it unused.
- `packages/core/docs/commands/continue.md`: the decision is spent after every step that may refuse and before anything starts or is written; a spend that fails leaves the record as it was; a refusal from another machine comes after the spend.
- `packages/orchestration/src/decision-use.ts`: the comment says the mark waits until nothing of the core may refuse the job.
- `packages/orchestration/docs/commands/decision.md`: when a `--budget 0` decision is marked at a spawn and at a continue, and what a failed mark does at each.
- `packages/orchestration/test/decision-use.test.ts`: a decision taken while the checks ran fails the spawn with the worktree-and-record-removed error and leaves no record.
- `docs/plugin-api.md`: `jobs.beforeSpawn` and `SpawnCheck` say when the returned function runs; new AR0811 entry.
- `spec/features/AR0811-a-spawn-that-fails-after-its-checks-still-uses-up-the-owner-budget-decision/findings.md`: F1, a continue whose spend throws left the job `working`, fixed in `b4059180`.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2133/2206 passed.

## Left open

- Deferred (client summary): F2. a continue on another machine spends before `arthur remote-job continue` runs over SSH
- Deferred (client summary): F3. a spawn on another machine spends before `launchThere`, so a launch that fails there still uses up the decision
