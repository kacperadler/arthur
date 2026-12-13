# AR0777 - The session test of an unwritable session folder counts the compact line before stdout has delivered it, so a busy merge check fails it

```json
{
  "id": "AR0777",
  "title": "The session test of an unwritable session folder counts the compact line before stdout has delivered it, so a busy merge check fails it",
  "date": "2026-12-13"
}
```

## Description

A session test waits for the files a compaction removes, then counts the `session: compact: done` line in `arthur run`'s output. On a busy machine the files are gone before the pipe has delivered that line, so the count is 1 instead of 2 and the test fails. It failed AR0775's merge check on main on 2026-12-13, on a branch that changed only `spec/roadmap.md`.

## Goal

- Kind: fix

Evidence, from the AR0775 merge check on 2026-12-13 (`arthur merge --auto 2026-12-13-worker-0f813ea9`, main reset to d4697d8): `packages/session/test/session.test.ts:184`, "in arthur run a tick that throws in an unwritable session folder is told once per error, the plugins go on, and the next tick works", failed with `1 !== 2` at line 230. The worker's analysis (2026-12-13-worker-0f813ea9, a finding of that job): `packages/session/src/session.ts:136-137` removes `request.json` before it prints `session: compact: done`; the test's wait at line 229 waits for the files only, not for the line it counts next, against the styleguide's rule that a test of something asynchronous waits until the very state it asserts holds. The test passed alone 3 times out of 3 and in `npm test` once on that branch, so the failure is a timing race.

## Done means

- The wait before the count at `packages/session/test/session.test.ts:229` also waits until the output holds every `session: compact: done` line the next assertion counts, so the assertion reads only what has arrived.
- The test still fails when the behaviour it checks is removed: removing the second compaction's print in `session.ts`, or its `rmSync`, makes it fail (by its own wait's time limit or its assertion), shown in the final message.
- No change to `packages/session/src/session.ts`.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/session/test/session.test.ts`: the wait at line 229.

Out:
- `packages/session/src/session.ts` and every other test.

## Decisions
- 2026-12-13: Ticket approved by the owner: AR0777, the flaky session test waits for the line it counts, budget $9.69; the owner: "AR-D785 yes" (AR-D785)
