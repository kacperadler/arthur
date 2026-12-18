# AR0809 - Review 1

- Job: 2026-12-18-review-ace06764
- Branch: arthur/2026-12-18-worker-b9af9acb
- Commit reviewed: 8b81bb95fbdb673ecfe6bf41b9ab9a0cff2e6c33
- Verdict: PASS

## Final message

No finding blocks the merge. The branch does what AR0809 asks, end to end, and every hand mutation of the new behaviour I tried was caught by a test.

**1. Conflicting branch refused, clean branch reviewed.** `branchOf` (`packages/delivery/src/review-command.ts:113-117`) runs `git merge-tree --write-tree --name-only HEAD <tip>`. When it exits 1, it builds the line `arthur/<id> conflicts with main in <files>; merge main into it first`, with the conflicting files taken from Git's output. `untested` returns that line before looking at the checks (`:137`), so `arthur review` refuses through `reviewTask`. `arthur review-needed` throws it before `merge.check` (`review-needed.ts:32`). Each test merges main into the branch afterwards and sees the review start or the rules decide. The review-needed test also checks that a change elsewhere on main is no conflict.
- **When merge-tree cannot run** (any exit other than 1: 128, 129, or the call failing to start), the code reports no conflict and the review starts with no word. This is the base's behaviour, so nothing new breaks. I saw exit 128 myself on unrelated histories ("refusing to merge unrelated histories"); in that case `merge-base` has already failed on the base too. Old Git is out of scope: `docs/setup.md:35` sets up Git 2.43, which has `--write-tree`. It is a note below, not a reason to fail.

**2. Hand-back.** `hand-back.ts:83` calls `untested` with the default `branchOf`, so a tip that conflicts with main sends the worker back once with `Arthur starts no review yet: <conflict line>. …`. The test covers the whole path: worker continued, no new review, the worker merges main, and its next end starts the review at the new tip.

**3. The two survivors.**
- `:98` is a comment-only hunk. No test can see it, so it is accepted.
- `core.fsmonitor=false` at `:107`: I proved the mutant behaves the same as the original. In a temporary repo on Git 2.43, I set `core.fsmonitor` to a program that writes a line to a log each time it runs. Then I ran every command that goes through this `git`, each without the `-c` flag, with `=false` and with `=true`. The commands were `rev-parse --verify`, `rev-parse HEAD`, `merge-base`, `merge-tree --write-tree --name-only`, `show <tip>:f`, `diff --numstat a b`, `diff --no-renames --numstat a b --` and `log`. None of them ran the program, in any of the three cases. As a control, `git status` ran it twice. So dropping or flipping the flag changes nothing these calls do. The flag stays as existing extra hardening (AR0330). Not a finding.

**4. `review-needed.ts`.** The diff only adds `conflicts` to the destructuring, adds one `throw` before `merge.check`, and rewords one comment. Nothing beyond what the ticket asks.

**Docs, budget and claims.** `review.md` and `review-needed.md` describe the refusal and the hand-back step, and they match the code. The delivery budget raise from 2651 to 2658 is in the ticket's Decisions. No file moved into yellow: `review-command.ts` is 150 lines. Everything I re-ran matches what the worker's message claims.

## Notes
- (risk) `packages/delivery/src/review-command.ts:116`: merge-tree failure counts as "no conflict". Any exit other than 1 (128 on unrelated histories or missing objects, 129 on a Git without `--write-tree`, or a call that fails to start) lets the paid review start with no word. No test covers it: mutating `=== 1` to `!== 0` would pass the tests.
- (minor) `packages/delivery/src/review-command.ts:115`: file names arrive quoted. Without `-z`, Git quotes names that have spaces or non-ASCII characters, so I saw `"sp ace \303\251.txt"` in my probe, and the message would show that quoted form.
- (minor) `packages/delivery/test/review-needed.test.ts:204`: the test title "merge.check is asked first" is now out of date, since the conflict check comes before `merge.check`.

## Checks (on 8b81bb95)
I followed your limits: single test files only, and I never ran `npm run mutate` or the full `npm test`, so I can't vouch for the worker's full-suite or mutate counts.
- **Changed tests:** `node --import @arthur/core/testing --test` on `review.test.ts`, `review-needed.test.ts` and `hand-back.test.ts` together: 36 tests, 36 pass, 0 fail.
- **Type check:** `npm run check` (tsc) gave no errors.
- **Structure test:** `test/structure.test.ts` passed 20 of 20. The yellow files it lists are all outside the diff.
- **Hand mutations** (each restored with `git checkout -- <file>`; the tree is clean):
  - Removing `if (conflicts !== undefined) return conflicts;` failed the review test and the hand-back conflict test.
  - Removing the `throw` in `review-needed.ts` failed the review-needed conflict test. This run happened alongside the first one in the same tree, but `review-needed.ts` does not use `untested`, so only this mutation could affect it.
  - `slice(1)` changed to `slice(2)` in the file parsing failed the review-needed conflict test.
  - `reviewTask` calling `untested` without `conflicts` failed the review conflict test.

PASS