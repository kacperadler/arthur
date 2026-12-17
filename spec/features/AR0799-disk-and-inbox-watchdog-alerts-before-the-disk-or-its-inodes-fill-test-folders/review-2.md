# AR0799 - Review 2

- Job: 2026-12-17-review-1d9f0e00
- Branch: arthur/2026-12-16-worker-f56fbad7
- Commit reviewed: 62dc62b2a31955f42399bd793c1b99b31dcc67f1
- Verdict: FAIL

## Final message

## Findings

1. `packages/core/src/testing.ts:25`: the header comment says a SIGKILLed run's root is left "for the next runner to remove (test-env.ts)". That is the plan's runner-only rule, which this branch dropped. `test-env.ts:8-9` says the opposite: "node --test's runner loads none, each test file's process does". The worker's message also claims this comment now says the folder "is removed by the next process that loads the kit", and it does not. The review criteria fail a branch for a code comment that still says what the branch changed, and for a claim the diff does not match. The fix is one phrase: "for the next process that loads the kit to remove".

## The plan departure, judged

Letting every process that loads the kit remove dead runs' folders is justified. The worker's reason, that on Node 24 the runner does not load the kit, matches what `testing.test.ts` exercises. I read the code (`test-env.ts:11-22`) for each case you asked about. No live run's folder can be removed when everything runs in one pid namespace:
- **Reused pid:** `alive()` returns true, so the folder is kept. Only manage removes it later.
- **Another user's run:** EPERM counts as alive. A dead one cannot be renamed in sticky `/tmp`, so it gets a `kept` line.
- **No pid in the name:** the regex does not match, so it is skipped. Tested with `arthur-test-abcdef` and a 3-letter suffix.
- **Several processes at once:** `renameSync` is atomic. The processes that lose get ENOENT, which is silent.
- **Remover killed midway:** the folder already carries the dead remover's pid, so the next process takes it.
- **Rename onto a folder already named with its own pid:** the rename fails with ENOTEMPTY or EEXIST and the folder is kept with a line (tested). If that folder is empty, Linux `rename(2)` replaces it. It can only be a dead earlier holder of the same pid, so nothing is lost.

## Your other three points

- **Manage's cleanup stays inside `arthur-*`:** it only touches direct children of the temp folder named `arthur-*`. `lstat` must say it is a directory, and the uid must be Arthur's. `reopen` only goes down into entries whose dirent is a directory, so it never follows a link and never changes a file's mode.
- **`disk.reclaim` with `collectEach`:** it is registered as `() => reclaim(...)`, ignores any arguments, and returns one line synchronously. That fits `collectEach("disk.reclaim")`, an `Answer<string>`. Main at 72484664 has no caller yet.
- **AR0798 F3 is fixed:** `clear` catches the `rmSync` error and names the folder. My hand check of the guard was not needed; mutate caught all its mutants.
- **AR0798 F2 is only partly fixed:** you asked for the kept file to be restored before scratch is cleared. The order is unchanged (`mutate.ts:34-38`), so only the throw path is fixed. See the F2 note.

## Notes
- (risk) packages/core/src/test-env.ts:13: the kit checks no `/proc` use before removing. A SIGKILLed run's leftover children (a tmux server, a detached grandchild) still holding its root lose it under them; manage checks `/proc`, the kit does not. A container with its own pid namespace that shares `tmpdir()` would see live roots as gone.
- (risk) packages/manage/src/manage.ts:72: `disk.reclaim` runs `rmSync` synchronously inside `arthur run`. Removing a leftover of about 1.7M inodes blocks its event loop, and with it the Discord bridge and the watchdog, for minutes.
- (risk) test/mutate.ts:34-38: adds to AR0798 F2. Even though `clear` no longer throws, a SIGKILL during a long `clear(scratch)` still leaves the mutant's file in the tree. Writing the file back first would close this, which no test distinguishes.
- (risk) packages/manage/src/cleanup.ts:31: the in-use check reads `/proc/<pid>/environ`, which holds a process's starting environment. It does not show the kit's later `process.env` changes. A live kit process older than the cutoff, whose cwd is outside its root, can lose its root. Before this branch any old root was removed with no check at all.
- (minor) packages/core/src/test-env.ts:20: a dead root of another user in a shared `/tmp` prints `test kit: kept ... EPERM` in every test process.
- (minor) packages/manage/src/cleanup.ts:83-89: between `readdir` and `chmodSync`, a process of the same user could swap a folder for a link, and `chmodSync` follows links.
- (minor) test/mutate.ts: Scope Out gives mutate to AR0798. The worker's message names fixing F3 and F2 as its reason for the change.

## Checks (all on 62dc62b2)
- `npm run check`: tsc, no errors.
- `npm test`: 2104 tests, 2039 pass, 0 fail, 65 skipped.
- `npm run mutate`: five calls on the same commit. The last ends `mutate: 100 mutants, 100 caught, 0 survived; 29 not run (--max 100)`, with no `not run (time)` left.
- Hand mutation, `test-env.ts` `alive` made to return false (so pid 1 counts as gone): `testing.test.ts` 22 pass, 1 fail. Restored.
- Hand mutation, `cleanup.ts` in-use check disabled (`if (false)`): `cleanup.test.ts` 8 pass, 1 fail. Restored; `git status` is clean.
- `df -i /` stayed between 40% and 41% through every run.

FAIL