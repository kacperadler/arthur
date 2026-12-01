# AR0757 - The fake-npm test fails under load: real npm dies of the SIGTERM before its script catches it

```json
{
  "id": "AR0757",
  "title": "The fake-npm test fails under load: real npm dies of the SIGTERM before its script catches it",
  "date": "2026-12-01"
}
```

## Description

The test of the fake npm sends SIGTERM to the real `npm run wait` as soon as its script prints `ready`; on a busy machine real npm sometimes dies of that signal before its script has a handler, and the test fails on timing, not on a fault. This ticket changes that one test so it fails only when the fake npm stops forwarding the signal, so a merge's `npm test` on main and CI stop failing on it for nothing.

## Goal

One test that fails on timing, not on a fault, can fail a merge's checks on main and a CI run, so the owner has to merge again with nothing wrong.

Evidence (audit 2026-12-01, proposal 2):

- `packages/delivery/test/fake-npm.test.ts:48-59`: the test sends `SIGTERM` to real `npm run wait` as soon as the script prints `ready` and expects `{ status: 5, out: "...ready\ncaught\n" }`.
- 6 runs with one busy loop on core 0 (`taskset -c 0 node --import @arthur/core/testing --test packages/delivery/test/fake-npm.test.ts`): run 1 failed after 10569 ms with `actual: { status: null, signal: 'SIGTERM', out: "...ready\n" }`; runs 2 to 6 passed in about 480 ms each.
- The AR0754 worker saw the same failure on its 2nd loaded run, and 1 run in 70 without load (AR0754 findings, F1).
- `packages/delivery/docs/commands/merge.md:64,74`: `arthur merge` runs `npm test` on main, and a failed check resets main.

- Kind: test

## Done means

- The SIGTERM case of `fake-npm.test.ts` passes in 20 runs in a row under one busy loop on core 0 (`taskset -c 0 ...` as above), where today it fails within a few runs; the worker reports the runs and their results.
- The test still fails when the fake npm stops forwarding SIGTERM to its script: removing the forwarding from `fake-npm.ts` by hand makes it fail (stated in the final message, not committed).
- The real npm is held only to what it does once a state shows its script's signal handler is in place, or is dropped from that one case.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/delivery/test/fake-npm.test.ts`: the SIGTERM case only.

Out:
- `fake-npm.ts` and the merge code stay as they are.

## Decisions

- 2026-12-01: Source: audit spec/quality/2026-12-01.md
- 2026-12-01: Source: F1 of AR0754
- 2026-12-01: Pre-approved by policy: test from audit spec/quality/2026-12-01.md, 1 Scope file, budget $3 of the $3 cap
