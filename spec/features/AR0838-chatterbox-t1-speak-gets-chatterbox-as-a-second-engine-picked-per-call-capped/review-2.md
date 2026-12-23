# AR0838 - Review 2

- Job: 2026-12-23-review-fffa78f2
- Branch: arthur/2026-12-23-worker-be764015
- Commit reviewed: fde0c6135643d98244ecc2490fa58407548392c1
- Verdict: PASS

## Final message

## Findings

None that block the merge. All three findings of review 1 are fixed in `0990671b`, and each now has a test or a corrected line:

- **`--ai` in the docs:** `packages/speak/docs/speak.md` now says `--ai` needs roadmap 133 and tells the reader to mark the post by hand until then. Main at `6c39f58c` still has no `--ai` flag in `meta-command.ts`, so the line is true.
- **Doctor probe's time limit:** a python that ignores SIGTERM and hangs is now tested. Removing either `timeout: 8000` or `killSignal: "SIGKILL"` fails the tests.
- **A folder as `reference`:** now tested. Replacing `isFile(reference)` with an existence check fails the tests.

The four notes of review 1 are fixed or tested too: shell quoting, the fix shown after a timeout, the emoji cut, and `endsWith`.

The diff meets every Done means point I could check here:

- **Behavior:** the options and their refusals, the `speak.say` argument, the argv, the offline program, the 300-character split, the failure lines, file cleanup and the doctor line are as the ticket asks.
- **Budget and API:** the 471-line budget and the `speak.say` shape change match the ticket's Decisions.
- **Departures from the plan:**
  - The doctor code sits in `speak-tools.ts`, and the model check uses `allow_patterns`. Review 1 records that the worker gave reasons for both; this final message does not repeat them.
  - `CHANGELOG.md` is untouched by the ticket's own commits, because `arthur merge` rebuilds it.

## Notes

- (minor) packages/speak/src/chatterbox.ts:50: the capped run is still unproven. `systemd-run --user --scope` cannot start inside a job, so the argv is tested only against a fake. The plan leaves the real run to the coordinator's smoke run after AR0839.
- (minor) packages/speak/docs/speak.md:51: the plan wanted the install lines marked as not run, and they are not. A dry run of both installs resolved, so the lines look right.
- (minor) packages/speak/test/chatterbox.test.ts:313: the hung-python test waits the full 8 s and asserts under 10 s. A heavily loaded machine could make it fail by chance.

## Checks, on `fde0c613`

- **`npm run check && npm test`:** the type check is clean. 2314 tests, 2248 pass, 0 fail, 66 skipped, the same as the worker's counts. No speak file is in the yellow zone.
- **`npm run mutate`:** 100 mutants, 92 caught, 8 survived, 212 not run (cap of 100); it exits 1 because of the survivors. They are the same eight the worker lists: summary wording, type-only changes or equivalent code, so none is a finding.
- **Mutations by hand:** 21 tried against speak's 24 tests, all caught. They cover the split, the watermark refusal, offline mode, nice, the swap cap, the probe's limits, the refusals, the option limits and the WAV and OGG cleanup. Each was restored, and `git status --short` is empty.
- **Doctor line on the real venv:** the look into the venv passed. The line then read `missing: no file /home/kacper/arthur/.arthur/speak/voices/ref-darkman.wav`, with its fix, in 860 ms. No clip was visible at that path from this job, so check it is there before the smoke run.
- **The doctor's "see why it does not answer" command:** run on the real venv, exit 0.
- **Install lines, `uv pip install --dry-run`:** the torch line resolves to `2.6.0+cpu` in a fresh venv. The `chatterbox-tts==0.1.7 'setuptools<81'` line would change nothing in the existing one. My first try failed on uv's read-only cache, so I reran it with a temporary cache.
- **Not run:** the real model, and `arthur say` or `speak.say` through a real `systemd-run`.

PASS