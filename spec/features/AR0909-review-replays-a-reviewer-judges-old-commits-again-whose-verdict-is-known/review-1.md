# AR0909 - Review 1

- Job: 2026-12-31-review-4370fd46
- Branch: arthur/2026-12-31-worker-0e0781a0
- Commit reviewed: 77e4c42bc0a74b144846236f5d75b5b8969e1cd7
- Verdict: FAIL

## Final message

The branch fails on two points: one documented behavior has no working test, and the leak check misses one way of opening the known review. The rest of the ticket's Done means hold.

## Findings

1. **`packages/develop/src/review-replay.ts:101`: no test holds that a replay runs on this machine.**
   - **Mutation:** remove `machine: "local"` from the spawn. All of `packages/develop/test/review-replay.test.ts` still passes. Line 113 there asserts the record's `machine` is `local`, but that is also the core's default when nothing places jobs, so the assertion proves nothing.
   - **Why it matters:** the code comment ("On this machine, where the transcript is") and the doc page ("read-only, on this machine") both promise it. Without it, the machines plugin's `jobs.place` picks the machine. The local `git checkout` in `prepare` and the transcript check both need the job here.
   - **Proof:** I added a throwaway test whose fake `jobs.place` answers `asked.machine ?? "other"`. The tip passes. The mutant fails with `unknown machine other; machines: local`. A test like that closes the gap.
   - **Rule:** the review criteria fail a behavior whose test still passes with the behavior removed.

2. **`packages/develop/src/review-replay.ts:58` (with the `filed` pattern at line 47): a run that opens the ticket's `review-N.md` with the grep tool still counts.**
   - **Cause:** the grep tool prints the folder and the file as separate headings, then `*6|- Verdict: FAIL`. The call names only the folder, so `named` finds no `review-N`. `filed` wants the path and verdict on one line. No printed line reaches 80 characters.
   - **Proof:** I ran the branch's own `spoiled` over my real omp session. The call was `{"pattern":"Verdict","path":"spec/features/AR0792-..."}`. Its result showed all four verdicts and `Commit reviewed: 347c90c...`, the very commit in the set. `spoiled` returned `""`, so the run counts. `git grep`, `git diff` and `git log` on the same ticket were caught.
   - **Reachable:** the old checkout lacks these files, but the same search on the main checkout's absolute path worked from inside this job.
   - **Why it matters:** Done means says a run whose transcript opens a later `review-N.md` does not count and says so. The doc page also claims this holds "however it was read (a file, `git show`, `git log -p`, a search), or only their verdict". The tests cover only `git grep`'s one-line form.
   - **Not in F1:** that entry is about main's other files, not the ticket's own reviews.
   - **Fix:** look for `review-N` or `outcome` in the result as well as in the call, with a test row in the grep tool's shape.

## Notes

- (risk) packages/develop/src/replay-set.ts:20: the words can match a message that found nothing. "No findings. I read `umami-range.ts`: today is right in every zone." counts as `named` for AR0834, and "`npm test` passes; U+007F is masked" does for AR0879. The doc page tells the reader to check only a `not named`; a false `named` would hide the loss this command is meant to show.
- (risk) test/mutate.ts:118: a replay's `npm run mutate` runs as a worker's, not a review's. The pattern `-review-[0-9a-f]+$` does not match an id like `...-review-replay-1a2b3c4d`, so on commits that hold this rule the reviewer tries the first mutants, where a real review tries the next ones.
- (minor) packages/develop/src/review-replay.ts:115: `prepare` ignores `continued`. The host API says a step that sets up the worktree returns at once on `arthur continue`, as delivery's does. It is harmless while HEAD is still the old commit.
- (minor) test/structure.test.ts:23: the `develop` budget of 950 is accepted. The ticket's Decisions give the reason, and I saw no code to cut beyond what the command, its set and the leak check need.

## Checks, on 77e4c42b

- **`npm run check`:** passed.
- **`npm test`:** 2736 tests, 2669 pass, 1 fail, 66 skipped. The failure is `packages/stats/test/stats.test.ts:120` (`seconds` 0 instead of 2), a file the branch does not touch. Run alone, that file passes 8 of 8, so it does not count against the branch.
- **`npm run mutate`:** mutants 101 to 200 of 214, 99 caught, 1 survived. The survivor is `core.fsmonitor=false` to `true` at line 18. It is equivalent here: `git fsmonitor--daemon status` answers "not supported on this platform".
- **Worker's other survivors:** `sleep(250)` to 249 and 251 change only how often the command polls.
- **Mutations by hand:** 8 tried, 7 caught. Caught: the `prepare` kind check, the missing-transcript check, the spawn refusal, `readOnly`, `resumeOnBudget`, the `named` check and the 7-digit limit. Survived: `machine: "local"` (finding 1).
- **The set:** the ten tickets and expected results match the plan. Each `main` is an ancestor of the commit that filed its `review-1.md`, and the ticket text is the same at both.
- **Stale lines:** I searched `arthur eval` and the job kind names in `*.md`, `*.ts` and `*.mmd`, and found no line the branch made false apart from the doc claim in finding 2.
- **Not run:** a replay with the real reviewer, which the worker also says has not been done. My one try at `npx arthur review-replay --help` was in a call the guard refused, and I did not repeat it.

All throwaway edits are restored and the checkout is clean.

FAIL