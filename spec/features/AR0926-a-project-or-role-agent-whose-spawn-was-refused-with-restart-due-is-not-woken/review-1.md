# AR0926 - Review 1

- Job: 2027-01-01-review-943e39d0
- Branch: arthur/2027-01-01-worker-b5ebc3a5
- Commit reviewed: 6a072d5a4876788e0c90ab68821cd5603b28a159
- Verdict: PASS

## Final message

No findings. The branch does what the ticket and its Decisions ask, and each Done means point has a test that fails without the change. The merge resolution keeps main's `actor` row and adds only the session entry.

## Notes

- (minor) packages/session/src/refused.ts:42: an unreadable `refused/` folder stops the start. `readdirSync` sits outside the `try`, so with the folder at mode 000 the plugin's `start` throws `EACCES`, although the comment above says none ever stops it. An unreadable record, which the ticket asks about, is logged and dropped correctly. It takes a hand-made `chmod`.
- (minor) packages/session/src/refused.ts:25: a refused `arthur review` is kept as the bare ticket id, like a worker's spawn. The message does not say which of the two was held back.
- (risk) packages/core/test/spawn.test.ts:230: an intermittent test drops the child's stderr. The worker saw "two arthur spawn processes at once…" fail once with only `exit 1`. The file is outside this range and my full run passed it, so the cause is unknown until stderr is in the rejection.

## Checks on 6a072d5a

- **`npm run check && npm test`**: the type check passed. Of 2821 tests, 2755 passed, 0 failed and 66 were skipped. The skip lines name no systemd user manager or no Unix sockets in this sandbox.
- **`npm run mutate`**: 86 mutants, 83 caught, 3 survived (exit 1). I read all three survivors in `refused.ts` as equivalent:
  - Line 61, listed twice (`Array.isArray(what)` removed): any non-array JSON value has no `every` function or fails the length check. It either throws into the `catch` or is refused, so the result is still `undefined`.
  - Line 63 (`return undefined;` deleted): the function returns `undefined` anyway.
- **Mutations by hand**: 12 tried against `refused.test.ts` and `restart-guard.test.ts`, all caught, each restored:
  - Start order: sending while a restart is due, and telling before the code is noted.
  - Who is kept: no `run.pid` check, the coordinator kept, `--ignore-restart` kept, a broken note not kept, and only the first `actor` answer read.
  - Record and message: earlier refusals dropped, no dedupe, record not removed, `agent` left out, and drafts under way read as records.
- **Probes of unreadable files**: a throwaway test, since removed, gave the first note's result. The checkout is clean.
- **Routing, by reading**: orchestration's `inbox.ts` queues a `coordinator-message` by `project` and `agent`. The session names `actor` answers are the ones `orchestration.sessions` lists.
- **Stale text**: I searched `restart guard`, `restartGuard`, `beforeSpawn`, `coordinator-message` and `just started again`, and found no line the change made false.
- **Size**: `refused.ts` has 64 lines and `session.ts` 174, both green. The budget raise to 1150 is in the ticket's Decisions.
- **Not run**: a live `arthur run` restart with a real agent session, since tmux cannot start in this sandbox.

PASS