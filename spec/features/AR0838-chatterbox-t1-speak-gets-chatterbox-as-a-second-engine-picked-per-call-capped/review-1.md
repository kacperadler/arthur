# AR0838 - Review 1

- Job: 2026-12-23-review-6e7578cd
- Branch: arthur/2026-12-23-worker-be764015
- Commit reviewed: 4970c5c5133588d886b23bb0e9b3c76903289085
- Verdict: FAIL

## Final message

## Findings

1. **`packages/speak/docs/speak.md:71`: the new "AI label" line gives a command that does not exist.**
   - It says: "mark what you publish with it (`arthur meta draft new --ai`; ...)".
   - `packages/marketing-meta/src/meta-command.ts:41` accepts only `--networks`, `--text-file`, `--picture` and `--alt` for `draft new`. Line 63 sends any other flag to the usage text with exit code 2 (read in the code, not run).
   - `--ai` belongs to roadmap 133, which is not built. `packages/reels-editor/docs/commands/reel.md:136` says so; the new line does not.
   - Following it, a reader cannot label the voice. This is misleading doc text in a Done means item, and `verify.md` step 4 asks that every command a new line names be run as written.
   - Fix: say that `--ai` comes with roadmap 133, and what to do until then.

2. **`packages/speak/src/speak-tools.ts:107`: the doctor probe's time limit has no test.**
   - Mutation: remove `timeout: 8000, killSignal: "SIGKILL"` from the `spawnSync`. All of speak's tests still pass.
   - `spawnSync` blocks the event loop, so the core doctor's own 10 s cut cannot fire. I ran `doctor()` with a fake python that sleeps 25 s: it took 25,007 ms without the option and 8,010 ms with it.
   - `arthur run` runs the doctor before any plugin starts, so without this limit a hung venv python would hold up the whole service.
   - The code is right today, but nothing pins it. Fix: add a test with a hanging python.

3. **`packages/speak/src/speak-tools.ts:81`: refusing a folder as `reference` has no test.**
   - Mutation: replace `isFile(reference)` with a plain existence check. All of speak's tests still pass.
   - The tests cover a folder in place of `python` and an absent clip, but not a folder in place of the clip. `verify.md` step 4 names that row ("a folder with the name of the file it expects").
   - The code does refuse it: `missing: no file <folder>`. Fix: add one row to the refusal test.

## Notes

- (minor) packages/speak/src/speak-tools.ts:88: the shell quoting of a path holding `'` is untested. Removing the `replaceAll` survives the tests; the output is right when run by hand.
- (minor) packages/speak/src/speak-tools.ts:112: a probe that timed out gets the reinstall as its fix. The line reads `python failed: spawnSync <python> ETIMEDOUT`, and reinstalling may not be what is wrong.
- (minor) packages/speak/src/chatterbox.ts:38: the mid-word cut can split an emoji. `"a"` plus 200 emoji gives two lines that are not well-formed UTF-16. It needs 300 characters with no space.
- (minor) packages/speak/src/chatterbox.ts:57: `endsWith` changed to `includes` survives the tests. It matters only if a killed run printed the same timeout words itself.

The rest matches the ticket and plan:
- The argv, option checks, refusals, 300-character split, failure lines, file cleanup and shared queue are as asked.
- The final message gives a reason for each departure from the plan: `allow_patterns`, the doctor code in `speak-tools.ts`, and `CHANGELOG.md` left alone.
- Both Decisions the worker asked for are on main.

## Checks, on `4970c5c5`

- **`npm run check && npm test`:** the type check is clean. 2284 tests, 2218 pass, 0 fail, 66 skipped. No speak file is in the yellow zone.
- **`npm run mutate`:** 100 mutants, 91 caught, 9 survived, 205 not run (cap of 100), the same counts as the worker's. The nine survivors are summary wording, type-only changes or equivalent code, so none is a finding.
- **Mutations by hand:** 19 tried against speak's tests, 15 caught and 4 survived (findings 2 and 3, and two of the notes). Each was restored, and the tree is clean.
- **Doctor line on the real venv:** `ok (chatterbox-tts 0.1.7, torch 2.6.0+cpu, setuptools 80.10.2)` in 669 ms.
- **`PROGRAM` on the real model:** run without `systemd-run` and with `NUMBA_CACHE_DIR` set. Two Polish lines gave a 4.32 s mono 24 kHz WAV; the call took 146 s.
- **`systemd-run --user --scope`:** `Failed to connect to bus: Permission denied` in this job. The capped run is therefore still unproven, as the worker says.
- **`npx arthur say --help`:** `unknown command say`, because this checkout has no `arthur.config.ts`. I read the page in the diff instead.

FAIL