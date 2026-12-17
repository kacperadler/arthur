# AR0798 - Review 1

- Job: 2026-12-16-review-46537f63
- Branch: arthur/2026-12-16-worker-5d20db59
- Commit reviewed: 1c4521fffe8e67e3950420cf89df7808ed33a8a2
- Verdict: PASS

## Final message

Verdict: PASS. No finding blocks the merge. `drafts.ts` is untouched, every check passes on 1c4521ff, and all four of your risks hold, with the limits listed under Notes.

**Your four risks:**
1. **Can the cleanup remove anything outside its own folder?**
   - The folder comes from `mkdtempSync(join(tmpdir(), "arthur-mutate-"))` (`test/mutate.ts:256`), and `clear` only acts on that path (`test/mutate.ts:276-280`).
   - An empty TMPDIR falls back to `/tmp`.
   - `rmSync` does not follow symlinks. GNU `chmod -R` ignores symlinks it meets while walking down, and the top folder is always a real directory.
   - A relative TMPDIR is resolved against mutate's own working folder, and the test run gets `cwd: root`. `npm run mutate` starts in the repo root, so the two are the same folder.
2. **Does reopening closed folders stay inside that folder?** It does for folders and symlinks. One gap: a hard link inside the folder to a file outside it shares that file's permissions, so `u+rwx` changes the outside file too (see Notes).
3. **Is a killed run still cleaned?** A run killed for time (spawn's `timeout` with SIGKILL) fires `exit`, which calls `clear(folder)`. Mutate stopped by SIGINT, SIGTERM or SIGHUP cleans up in its `exit` handler. Both cases are asserted by the new `noScratch` checks in `test/mutate.test.ts`. If mutate itself is SIGKILLed, nothing cleans up.
4. **Does it leave `drafts.ts` and AR0795's code alone?** Yes: the range changes nothing under `packages/marketing-meta`. Main at 8a78e605 already holds AR0795's bound (36ee952d, "bound draft number claims to 100 tries"), so Done means point 2 is met on main.

**Done means:**
- **Cause named and reproduced under a cap:** the worker's message names it. The first cap failed, and the worker says so.
- **Draft-number loop bounded:** done on main by AR0795.
- **TMPDIR removed after a timeout:** done and tested.
- **Read-only folders reopened before cleanup:** done in `git-config.test.ts`, `merge-checks.test.ts` and `dokploy.test.ts`. The other tests that close folders already reopened them in `t.after`: doctor, labels, decisions, restart and session.

## Notes
- (risk) test/mutate.ts:38-40: in the `exit` handler, `clear(scratch)` runs before `writeFileSync(kept.path, kept.bytes)`. If `rmSync` throws, the mutant's file is not written back and stays in the tree, though `git checkout -- .` still undoes it. Examples: ENOTEMPTY while a detached grandchild (AR0742/AR0732) is still writing, or a file the owner cannot change. Writing the file back first would avoid this.
- (risk) test/mutate.ts:269: `clear(folder)` inside the child's `exit` listener is not guarded, so a throw from `rmSync` crashes mutate in the middle of a run instead of moving on to the next mutant. This became likelier once 1c4521ff removed `maxRetries`.
- (risk) test/mutate.ts:278: `chmod -R u+rwx` also changes a file outside the folder when a test left a hard link to it inside a killed run's TMPDIR. On a tracked file this would make the tree dirty (mode change).
- (minor) test/mutate.ts:36: if mutate itself is SIGKILLed, the current `arthur-mutate-*` folder is left behind; the AR0732/AR0742 process work could cover this. This adds to F1: F1 is about growth while a run lasts, this is about what a hard kill leaves.

## Checks (on 1c4521ff)
- `npm run check`: tsc passed, no errors.
- `npm test`: 2083 tests, 2018 pass, 0 fail, 65 skipped. It first ran in 811 s with a filter that printed no counts; the rerun (711 s) shows these counts.
- `npm run mutate`: `mutate: 26 mutants, 26 caught, 0 survived`; the tree was clean afterwards.
- `df -i /` free inodes: 5,110,688 at the start, 5,149,854 after the first `npm test`, 5,136,460 after the second, 5,137,610 after mutate. No fast drop at any point.

PASS