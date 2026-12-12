# AR0763 - Review 1

- Job: 2026-12-12-review-b1f93a8e
- Branch: arthur/2026-12-11-worker-9859a39e
- Commit reviewed: 1f7f8a9941bfa0708ee9609487d2442eb70638c7
- Verdict: PASS

## Final message

No blocking findings. The branch meets every Done means point of AR0763, and it changes nothing outside the ticket without saying why.

- **Recording main:** `packages/delivery/src/merge-command.ts:93-95` writes `merging` as `<job>\n<main>\n` (temporary file, then rename) right after main is read from HEAD. Both readers take the first line only: the "in progress" refusal at `merge-command.ts:67` and `merging()` at `merge-recovery.ts:67`. `merge-main.test.ts:258` checks what the file holds while the checks run.
- **Recovery, HEAD is main:** `merge-recovery.ts:30` reads the merge commit from `refs/heads/<main>`. `:42` moves it back through `resetMerge`, so main moves only from the merge commit and the files follow only while HEAD is main. The success message is unchanged, and so is the read-tree refusal message (same wording, still Git's last line).
- **Recovery, checkout off main or no main recorded:** `:38-39` return before any `update-ref`, `read-tree` or rerun, and tell the coordinator, naming the job's branch, main and the checkout's branch (or "a detached HEAD").
- **Hand-edited `merging`:** a second line can only lead to a move when it equals the branch `symbolic-ref --short HEAD` names (`:39`). A made-up name or a `..` path therefore never reaches `update-ref`, and a file with no main never moves anything.
- **The new test** (`pass-forward.test.ts:197`) covers a new branch at the merge commit, a detached HEAD, another branch away from the merge commit, no recorded main, a lock on main's ref and a multi-line read-tree refusal. Each row asserts main, HEAD, the merged file, no rerun and the exact message.
- **Docs:** `packages/delivery/docs/commands/merge.md:18,57` describe the recorded main, the cases left alone and their messages, and the refused-`update-ref` message.
- **Budget:** delivery goes from 2506 to 2511 in `test/structure.test.ts`; the worker asks for the raise to show in outcome.md. All three changed source files stay at or under 220 weighted lines.

## Notes
- (minor) packages/delivery/src/merge-recovery.ts:46: new wording while HEAD is main. A refused `update-ref` used to be dropped without a word; it now tells the coordinator. The Scope's Out names "What the recovery says when HEAD is main", but the worker flagged the change, documented it at `merge.md:57`, and a test row covers it.
- (minor) packages/delivery/src/merge-command.ts:93: `merging` is now written after the config, tip and HEAD checks. That makes the window in which the lock names only `pid <pid>`, and `delivery.merging` gives job `""`, a little longer. Both docs already describe it.
- (minor) packages/delivery/src/merge-recovery.ts:30: if a tag has the same name as main, `symbolic-ref --short` returns `heads/<main>`. The recovery then looks up `refs/heads/heads/<main>`, finds nothing and returns without telling anyone. `resetMerge` (AR0761) builds the ref the same way.
- (minor) packages/delivery/src/merge-command.ts: still yellow, 218 weighted lines against 217 on the base; the branch did not move it into yellow.
- (minor) packages/docker/test/labels.test.ts:204: an out-of-scope test fix, with the reason given. I confirmed this checkout runs with `COMPOSE_PROJECT_NAME` set in its environment. The narrower assertion still catches this job's own `arthur-<short id>` (`docker-prepare.ts:36`) and its `docker/jobs/<id>` folder.

## Checks (on 1f7f8a99)
- `node --import @arthur/core/testing --test packages/delivery/test/pass-forward.test.ts packages/delivery/test/merge-main.test.ts test/structure.test.ts`: 37 tests, 37 pass, 0 fail. The structure test's only yellow line was `merge-command.ts: 218 lines`.
- **Old code against the new test:** with the three `src` files checked out at cbe3a539, `--test-name-pattern "run again by nothing" pass-forward.test.ts` gave pass 0, fail 1. It fails on its first row (`checkout --quiet -b experiment, main recorded: main`) because the coordinator was told nothing. After restoring the files from 1f7f8a99, `git status --short` was empty.
- **Weighted line counts** (the structure test's method), base → tip: `merge-command.ts` 217 → 218, `merge-recovery.ts` 76 → 80.
- **Not run, as you asked:** the full `npm run check && npm test` and `npm run mutate`. The worker reports tsc clean, 1932 pass / 0 fail, and mutate 61 caught / 0 survived; I did not reproduce these.

PASS