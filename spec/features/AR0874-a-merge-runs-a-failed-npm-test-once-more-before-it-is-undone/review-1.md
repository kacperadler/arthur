# AR0874 - Review 1

- Job: 2026-12-27-review-f987127b
- Branch: arthur/2026-12-26-worker-236e748e
- Commit reviewed: 8d7156f6eb7b5ed588916bf3ee65da8808057b87
- Verdict: PASS

## Final message

No findings that block the merge.

The `mainChecks` change is the ticket's "After" block word for word. I checked each Done means point:

- **Second run passes:** a first `npm test` that fails with counts and a second that passes lets the merge in. `outcome.md` gives both results. With the base source, the two new tests and the extended "a failed check resets main" test fail.
- **Two failures, limit, no counts:** two failures still reset main. A run killed at its limit or without counts, `npm ci` and `npm run check` run only once. Each case has a test row.
- **Docs:** `merge.md` describes the second run, what is never repeated, and the risk of an unstable test getting in. Roadmap entry 54 agrees.
- **Line budget:** the raise from 2658 to 2666 is already in the ticket's Decisions on main, so the worker's request to the coordinator is settled.

The diff touches nothing outside the ticket, and the worker's test and mutation counts match mine.

## Notes

- (minor) packages/delivery/evals/check-failed/scenario.json:21: The simulated merge output shows a single `npm test` run. It prints `npm test: failed.` above `# tests 52` / `# pass 51`. The real command would now print `failed, 51/52 passed.`, the `run once more` line and a second run. The missing counts predate this branch.
- (minor) packages/delivery/test/fake-npm.ts:4: The comment says "a merge starts two" npm processes. That still holds for a normal merge, but one with a failed `npm test` now starts three.
- (minor) packages/delivery/src/merge-checks.ts:69: A run killed by a signal other than the time limit, after printing its counts, is also run again, because its result carries no error text. I read this from `step()` and did not run it. The worker's message names it, `findings.md` does not. The cost is one extra run.

## Checks, on 8d7156f6

- **`npm run check && npm test`:** `tsc` reported no errors. Of 2523 tests, 2457 passed, 0 failed and 66 were skipped. The printed skip reasons are no systemd user manager and no Unix sockets in this sandbox, so the test of each step's systemd scope did not run here.
- **`npm run mutate`:** 13 mutants, 13 caught, 0 survived, none left unrun.
- **Mutations by hand:** I ran `merge-steps.test.ts` against each of these, and every one was caught:
  - the base source restored
  - the `npm test` condition removed
  - the end anchor of the pattern dropped
  - the need for counts removed
  - the check on the second failure removed
  - the first run left out of the result
  - the `run once more` line removed
- **Real npm:** I ran `mainChecks` with real `npm` and `node --test` on a test that fails only the first time. It returned `2/2 passed on the second run; the first failed, 1/2 passed.`
- **`npx arthur merge --help`:** it did not print the page, because this checkout has no `arthur.config.ts` and so no delivery plugin. I read the changed paragraph in `merge.md` instead.
- **Clean-up:** every mutation was restored, and `git status --short` is empty.

PASS