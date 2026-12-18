# AR0742 - Review 1

- Job: 2026-12-17-review-7389c798
- Branch: arthur/2026-12-17-worker-462b90f4
- Commit reviewed: 8fb42299881d67e6cc8b5d2a4f198e3facd9715a
- Verdict: PASS

## Final message

I found nothing that blocks the merge. I checked by reading the code and listing mutate's own mutants without running them: no mutant mutate can make of the sweep, or of the code that calls it, can signal a process outside the test run's TMPDIR. As you instructed, I ran neither `npm test` nor `npm run mutate`, so the worker's test and mutate results are still unconfirmed.

**Which mutants exist.** I loaded `lineMutants` and its constants from `test/mutate.ts` into a `node -e` script that writes nothing and kills nothing, and listed the mutants of lines 34-40 and 253-302. Mutate cuts `test/mutate.ts` into 5 hunks (`git diff --unified=0`). The import hunk and the two comment hunks are inert, which leaves 6 mutants. That matches the worker's "6 mutants":
- `test/mutate.ts:300`, the line deleted: no kill.
- `:300` without the cwd test (`if (readFileSync(…cmdline).includes(folder)) process.kill(…)`): it kills fewer processes. The test catches it because the fixture's process that works in TMPDIR (`keep([], tmpdir())`) does not name it in its arguments.
- `:300` without the cmdline test (`if (…cwd….startsWith(`${folder}/`)) process.kill(…)`): it kills fewer processes. The test catches it because the fixture's process that names TMPDIR (`keep([tmpdir()], "/")`) works in `/`.
- `:283`, the `stopLeft(folder);` line deleted, and that hunk reverted: no sweep at all, and the processes left behind keep running.
- The `stopLeft` hunk reverted: the call at `:283` throws a ReferenceError, so the mutate that the test starts crashes and the test fails.
- Lines 298 and 301 get no mutant: there is no comparison, number or `&&`/`||` in them, and the array is empty.

**The code around the sweep.** It sits outside the diff, so mutate does not touch it on this branch. Reading it:
- `:282` with `===` turned into `!==`, or the line deleted, calls `stopLeft(undefined)`. The cwd test becomes `startsWith("undefined/")`, which never matches an absolute path. `Buffer.includes(undefined)` throws, and the `try` catches it.
- `:274` with `!==` turned into `===` calls `process.kill(NaN)`, which throws and is caught.
- Deleting `:36`, `:37` or `:257` only drops a kill.
- `:256` (`mkdtempSync`) has no mutant, so `folder` is always a fresh `arthur-mutate-XXXXXX` folder. `mutate`'s own process works in the repo root and its arguments don't name the folder, so the sweep never matches it.

**Would the outsider test catch a kill that reached too far?** Yes:
- The outsider works in the kit's `temporaryFolder()` (`root/tmp/folder-*`). The run's folder is a sibling, `<TMPDIR>/arthur-mutate-*`, so neither the cwd test nor the cmdline test matches the outsider.
- A kill that grows to cover the parent folder kills the outsider, and `noneLeft` fails with "a process outside the test run's TMPDIR runs on".
- A kill of every process kills the test runner too, so the test fails, but only after the host has already been hit (F1).
- `runs()` treats a zombie as gone, so a killed process that hasn't been reaped yet can't make the test pass by mistake.
- In both tests `noneLeft` runs after mutate has exited, with `until` waiting for the processes to be gone.

**Other angles checked:**
- A process working in a TMPDIR folder that was deleted still matches: its cwd link reads `…/x (deleted)`, which still starts with the folder path.
- A TMPDIR reached through a symlink would make the sweep miss processes, never kill extra ones.
- Another user's processes, and pids that are already gone, throw and are caught.
- Without `stopLeft`, nothing reaches the detached children. The test run is SIGKILLed, so the kit's exit sweep (`packages/core/src/testing.ts:34`) never runs. So the new tests fail on main, as the ticket requires.

The change stays inside the ticket's scope: `test/mutate.ts`, `test/mutate.test.ts` and `findings.md`. `test/mutate.ts` was 287 lines on the base and is 302 now; the structure test's size zones and budgets count package sources, not root `test/` files. No doc, README or roadmap line describes the changed cleanup.

## Notes
- (risk) test/mutate.ts:300: adds to F1 (`stopLeft` is safe only against mutate's current mutation types). `lineMutants` never empties a string or template literal and never negates a condition. A single hand edit like `` `${folder}/` `` → `"/"`, or `if (!(…))`, would SIGKILL every process of the user. The outsider check would catch it only after the damage. If either mutation type is ever added to `lineMutants`, the 21:31 kill can happen again.
- (minor) test/mutate.ts:300: the cmdline test also kills a process outside the TMPDIR that only names it, such as the owner's `ls`/`tail` of that folder. That is what the ticket's Done means asks for.
- (minor) test/mutate.test.ts:28: if the test run is cut before the fixture writes `left.pid`, `noneLeft` throws ENOENT. This can make the test flaky; it can never make it pass by mistake.

## Checks
- `npm run check` on 8fb42299: tsc, no errors.
- `lineMutants` loaded into a throwaway `node -e` script for lines 34-40 and 253-302: 3 mutants of `:300`, 2 of `:282`, 1 of `:283`; none makes the kill reach further. Together with the hunk reverts that is 6, matching the worker's count.
- `git diff --unified=0` of base..tip for `test/mutate.ts`: 5 hunks.
- Not run, on your instruction:
  - `npm test`, which includes `test/mutate.test.ts` and so runs the sweep on the host.
  - `test/mutate.test.ts` on its own.
  - `npm run mutate`.
  - The worker's results (2166 tests, 0 fail; 6 mutants, 6 caught, 0 survived) are therefore unconfirmed.

PASS