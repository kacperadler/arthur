# AR0861 - Outcome

- Merged: 2026-12-24, `56f1acea`
- Branch: arthur/2026-12-24-worker-82c55ef4
- Reviews: review-1.md PASS
- Cost: worker $0.85, reviews $0.92; review rounds 1

## What went in

- packages/core/test/machine-sync.test.ts: the 20 s copy test waits for `copying` with `until`, or for the sweep to end, instead of a watch begun after the fake started.
- packages/core/test/job-machine.test.ts: the push and the spawn/fetch time-limit tests wait for their fakes' files with `until` instead of a late watch.
- packages/core/test/scope.test.ts: the wrapper's 10 s pid test waits with `until` for the pid to be written, or for the spawn to end.
- packages/core/src/until.ts: the deadline is measured with `performance.now()`, so it still expires when a test mocks `Date`.
- packages/core/test/testing.test.ts: tests that `until` keeps waiting and reaches its deadline under mocked timers and `Date`.
- docs/plugin-api.md: says `until`'s interval and deadline are real time under `t.mock.timers`.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2339/2412 passed.

## Left open

- Findings: none; no findings.md on this ticket.
