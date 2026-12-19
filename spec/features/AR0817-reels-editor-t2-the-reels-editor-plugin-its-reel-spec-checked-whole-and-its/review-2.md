# AR0817 - Review 2

- Job: 2026-12-18-review-d5961b4c
- Branch: arthur/2026-12-18-worker-60c80bd6
- Commit reviewed: 325e6378631dee1952aedadcac96a65174a521a2
- Verdict: PASS

## Final message

The second review of AR0817 passes. All three FAIL findings from review 1 now have tests, and each test fails when I remove its check. The timeout test leaves no process running. Commit 325e6378 changes only the three findings, the notes the worker took, their tests and `docs/commands/reel.md`.

No blocking findings.

1. **New reel folder cleanup** (`reel-command.ts:66`): I replaced `if (!before) rmSync(folder, { recursive: true, force: true });` with a comment. `reel-command.test.ts` then gave `ℹ fail 2`. Both refusal tests now also check `existsSync(join(folder, "launch"))`.
2. **ffprobe `timeoutSeconds`** (`reel-spec.ts:105`): I removed `limit` from the `host.jobs.run` call. The fake ffprobe then ran its full 30 s and the new timeout test failed (`ℹ fail 1`).
   - On timeout the host kills `nice` with SIGKILL, and the fake ffprobe stays behind as an orphan. The test's `t.after` kills it using the pid it logged.
   - After every run, `pgrep` found no ffprobe left.
   - With real `nice`, ffprobe takes over nice's pid, so the host's kill reaches ffprobe directly [INFERENCE].
3. **`readSpec` COPY check** (`reel-spec.ts:133`): I removed `COPY.test(copy) &&` and the run gave `ℹ fail 1`. The two new hand-edited rows, a relative path to the real media file and `"spec.json"`, are refused.
4. **The notes the worker took:**
   - Removing `if (!same) for (const each of made) rmSync(...)` gave `ℹ fail 1`. That test catches the voice files being kept, not the order of the removal before `writeSpec`. The order only matters in a crash and can't be tested sensibly.
   - Putting back the old `verb !== "spec" && !names(...)` check for `drop` gave `ℹ fail 1`: the `drop half` row catches it.
   - The doc page now gives the real `reel name "<name>": …` refusal and the timeout refusal.
5. **Voice `{ file, text }` accepted:** as you said, this stays the owner's question, not a FAIL. It matches the plan's "The spec" section, and it is tested in the limits test.

## Notes
- (minor) `packages/reels-editor/src/reel-spec.ts:40`: `isFile` uses `statSync`, which follows symlinks. A symlink with a valid copy name placed by hand in a reel's folder would pass `readSpec`. It only matters if someone plants a link inside `.arthur/reels-editor/`.
- (minor) `packages/reels-editor/test/reel-command.test.ts:195`: the `t.after` cleanup calls `process.kill(pid)` with no guard. If the orphan has already exited (the test running past its 30 s timer), the call throws ESRCH and the test fails.

## Checks (all on 325e6378)
You asked for single test files only, so I did not run `npm run mutate`, `npm run check` or `npm test`.
- `node --import @arthur/core/testing --test "packages/reels-editor/test/**/*.test.ts"`: 12 tests, 12 pass, 0 fail. `pgrep -af ffprobe` afterwards found nothing.
- **Hand mutations:** each one run alone against `reel-command.test.ts`, then restored with `git checkout`.
  - Folder cleanup removed: `ℹ fail 2`.
  - ffprobe `limit` removed: `ℹ fail 1`, no leftover process.
  - `COPY.test` removed: `ℹ fail 1`.
  - Voice removal removed: `ℹ fail 1`.
  - Old `drop` check put back: `ℹ fail 1`.
- My first two mutations ran in parallel and contaminated each other, so I threw those results away and reran each one alone; the counts above are from the solo runs. `git status --short` is clean.

PASS