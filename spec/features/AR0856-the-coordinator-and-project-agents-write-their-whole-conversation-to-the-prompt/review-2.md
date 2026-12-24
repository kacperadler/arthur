# AR0856 - Review 2

- Job: 2026-12-24-review-63ddffbc
- Branch: arthur/2026-12-23-worker-2fbf5892
- Commit reviewed: a8e1e292d80f4714586c7b71293e98df0e7d5b3d
- Verdict: FAIL

## Final message

## Findings

I found no defect in the code. Both findings concern the worker's final message, so fixing them needs no code change.

1. **`packages/core/src/fake-agent.ts:1`: the branch moves this file into the yellow zone, and the final message does not say so or why.** Counted by width, it goes from 181 lines at the base (green) to 220 at the tip, the last yellow line before red. `npm test` prints `packages/core/src/fake-agent.ts: 220 lines, yellow (over 200)`.
   - The review criteria list this as a FAIL: "A branch moves a source file into yellow (201 to 220 lines) or red and its final message does not say why."
   - The message gives the `core/testing` budget raise and mentions F2 only as "move the fake agent's session code into its own file". It never says the file changed zone. That fact is only in `findings.md`, F2.
   - The missing split itself is not a reason to fail, since F2 records it.
   - Fix: one sentence in the final message, for example: "`fake-agent.ts` goes from 181 to 220 lines, yellow, because the fake omp now keeps its session entries; F2 proposes the split."

2. **The final message does not give the real omp numbers in the form the ticket requires.** Done means asks for "the cache write of each turn on main and on the branch, side by side, from the same script of turns". The message gives only two ranges for turns 2-6 (about 24.7k-24.9k against 188-196) and says they were "measured earlier". Review 1 mentions a worker's table, so an earlier message probably had it. The owner decides the merge on these numbers, so the per-turn table should be in this message too.

The three findings of review 1 are fixed. A search for the old headings and the "every turn" and "for how long" wording found no line in the docs, roles, comments or roadmap that is now wrong.

## Notes

- (risk) packages/core/src/secret-names.ts:19: a raw secret can match across a JSON escape and break `--parts`. The value `nabcdefgh` against a line break followed by `abcdefgh` prints `\ACME`, and a value ending in `\` swallows the escape of a following quote. `JSON.parse` failed in both cases when I ran them on `secretNames` alone. The agent would then get the "could not build your context" fallback.
- (minor) packages/orchestration/src/context-message.ts:27: a line inside a hand-edited ticket title that starts like another ticket's id shares that ticket's key and is resent every turn. I reproduced it; no change is lost and the line stays quoted.
- (minor) packages/orchestration/src/context.ts:133: new blank line at the end of the file, reported by `git diff --check`.
- (minor) packages/core/src/testing.ts:46: the `fakeAgent` comment lists the files the fake writes but leaves out the new `context.jsonl` and `session.jsonl`.

## Checks

All ran on `a8e1e292`; the checkout is clean afterwards.

- **`npm run check && npm test`:** the type check passed. 2365 tests: 2299 passed, 0 failed, 66 skipped. The skip reasons printed are no systemd user manager and refused Unix sockets in this sandbox, so the real tmux tests did not run here.
- **`npm run mutate`:** four calls, resumed until no `not run (time)` was left. 100 mutants, 100 caught, 0 survived; 246 not run (`--max 100`).
- **Hand mutations:** 11, each caught by at least one test in `context.test.ts` or `secret-names.test.ts`. They covered:
  - reading the last output line
  - the compaction stop
  - the run check
  - the reset after a failed turn
  - where the `context` handler inserts
  - sending a board by its tickets
  - jobs' `since` time
  - `no longer listed`
  - quoting of changed tickets
  - the JSON form of a secret
  - that form split across chunks
- **Changes since review 1 (`1b9e449a`):** in `packages/orchestration/src`, only one comment line in each of three files. `context-extension.ts`, `context-message.ts` and `context.ts` are unchanged.
- **Installed omp binary:** it contains `compactionSummary`, `custom_message`, `reset_boundary` and `getBranch`, the names the extension relies on.
- **`arthur coordinator --help`:** exits 0 in a temporary folder with a config.
- **Not verified:**
  - `arthur coordinator context`, with and without `--parts`, is refused inside a job, so I did not run it by hand. `context.test.ts` runs the real CLI for it and passes.
  - I did not repeat the real omp cache measurement; those numbers are the worker's claim.

FAIL