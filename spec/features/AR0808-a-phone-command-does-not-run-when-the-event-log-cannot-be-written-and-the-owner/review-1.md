# AR0808 - Review 1

- Job: 2026-12-18-review-c8336b6e
- Branch: arthur/2026-12-18-worker-eca21257
- Commit reviewed: b115dda5a2ff7b842a95d14e27807a25ac2c1b2d
- Verdict: PASS

## Final message

I found nothing that blocks the merge. The fix is in `packages/core/src/plugin-host.ts:109-111`, and it meets the ticket's Done means, as far as the single test files I ran can show. As you asked, I did not run the full `npm test` or `npm run mutate`. For those I only have the worker's report.

**Your two risks**
- **The catch covers only the log write:** the `try` holds only the `own.job === undefined` check and the `bus.emit` of `phone-command`. `names.collect("chat.project")` and `commands.route(...)` sit after the catch, so an error from the command itself still reaches the caller. An error from a plugin handler can't land in this catch by mistake either: `deliver` (`events.ts:141-150`) already catches those. So what reaches it is the lock, open, stamp or append of the log write. That matches the "not logged" wording.
- **Only the first word is printed:** the stderr line holds `${own.name}: ${text.split(/\s/)[0]} … ${message}`, never the rest of the text. The test checks this with `"/ping now\nsecond line"` and expects exactly `telegram: /ping runs, …`.
- **The `/dev/full` test** (`packages/core/test/actor.test.ts:100-116`):
  - The home comes from `config()` → `temporaryFolder()`, a fresh folder from `mkdtempSync`, never a real `.arthur/`. The symlink is made at `<tmp>/.arthur/events.jsonl` and removed by `rmSync(log)` in the test.
  - Inside the job, still nothing is logged: the existing test at `actor.test.ts:118` covers it.
  - After the link is removed, the next `/ping` is logged and no second warning comes.
  - The `ponged` flag added to `load` (`actor.test.ts:72-79`) is needed: the reply's own `ponged` event would also fail on `/dev/full`.

**Scope and budget:** the changes are the three Scope files plus `test/structure.test.ts`. The core budget goes from 7721 to 7722, and the ticket's Decisions carry that raise. The `phone-command` row in `docs/plugin-api.md:212` was updated.

## Notes
- (risk) `packages/core/test/spawn.test.ts:229`: the "two arthur spawn processes at once" test looks flaky. It starts three `arthur spawn` children at once and rejects with only `exit ${code}`, dropping stderr. The worker saw it fail once in the full suite and pass on a rerun; alone it passes 17/17. This branch doesn't touch it.
- (minor) `packages/core/src/plugin-host.ts:111`: a text that starts with whitespace gives an empty first word, so the line reads `telegram:  runs, …`.
- (minor) `packages/core/src/plugin-host.ts:111`: `(error as Error).message` prints `undefined` if something other than an Error is thrown. That links to AR0799 F3, which the ticket leaves out of scope.
- (minor) `packages/core/src/plugin-host.ts:110-111`: the try/catch is packed onto two lines with the closing `}` at the end of a line, to keep the budget raise at +1.

## Checks (on `b115dda5`)
- `node --import @arthur/core/testing --test packages/core/test/actor.test.ts`: tests 5, pass 5, fail 0.
- `node --import @arthur/core/testing --test test/structure.test.ts`: tests 20, pass 20, fail 0.
- `node --import @arthur/core/testing --test packages/core/test/spawn.test.ts`: tests 17, pass 17, fail 0.
- `npm run check` (tsc): no errors.
- Mutations I made by hand in `plugin-host.ts`, each run against `actor.test.ts`; all four caught (`fail 1`):
  - printing the whole `text` instead of its first word;
  - removing the `console.error`;
  - re-throwing the error from the catch;
  - dropping the `own.job === undefined` check.
- After each mutation I put the file back with `git checkout -- packages/core/src/plugin-host.ts`. `git status` is clean.
- Not run, as you instructed: `npm test` (full) and `npm run mutate`.

PASS