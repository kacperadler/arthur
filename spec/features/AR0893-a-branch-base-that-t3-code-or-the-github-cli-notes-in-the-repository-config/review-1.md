# AR0893 - Review 1

- Job: 2026-12-29-review-64a844d6
- Branch: arthur/2026-12-29-worker-bf155f77
- Commit reviewed: 98aa7cbe85c13d24580df18b6023103c6b94282d
- Verdict: PASS

## Final message

No findings. The branch does what the ticket asks:

- **Allowed keys:** the `branch.<name>` line of `ALLOWED` (`packages/core/src/git-config.ts:15`) names the five keys in full, with no pattern. `t3tanstacksourcepull` is in lower case, as Git lists it. The regex stays anchored, so longer, shorter and prefixed names and a key with no branch name are still refused.
- **Tests:** the passing test sets all five keys on a branch whose name holds a slash and a dot (`t3code/a.b`), using T3 Code's own spelling. The refusal test has 18 unknown branch keys, including Git's real `mergeOptions`.
- **Docs:** "Threat model" in `docs/deploy.md` names the five keys and who writes them. `docs/plugin-api.md` only points to that list, so it is not stale. I found no other line that lists the branch keys and is now out of date.
- **Scope and budget:** apart from the ticket's `findings.md`, only the three files in Scope's In changed. `git-config.ts` counts 62 lines at 160 characters on both the base and the tip. The comment was rewrapped wider to fit and no line passes the limit unfairly.
- **Decisions:** the branch contradicts none of them. AR-D983's key is redacted in the ticket text, so I judged the fifth key by Done means, which names it.

## Notes

- (minor) packages/core/test/git-config.test.ts:28: the value for `t3TanstackSourcePull` is made up. The worker says so; the check reads only the key, so the result does not depend on it.

## Checks, all on 98aa7cbe

- **`npm run check && npm test`:** `tsc` printed no error. 2572 tests, 2506 pass, 0 fail, 66 skipped. The skip reasons printed are limits of this sandbox (no systemd user manager, no Unix sockets). This matches the worker's counts.
- **`npm run mutate`:** 2 mutants, 2 caught, 0 survived. The worker named no survivors.
- **Fails before, passes after:** with the base's branch line put back, `git-config.test.ts` gives 1 pass and 6 fail. On the tip it gives 7 pass and 0 fail.
- **Mutations by hand:** 15 tried, all caught by `git-config.test.ts`, and the file is restored.
  - Dropped each of the five keys.
  - Used the mixed-case spelling in the list.
  - Widened the list to `t3.*`, `.*-merge-base`, `t3-merge-base-.*`, `gh-.*`, `t3-pull.*`, `t3tanstack.*`, and any branch key.
  - Made the branch name optional.
  - Removed the end anchor.
- **The Goal:** in a temporary repository holding all five keys, `addWorktree` made the worktree. With `t3-pull-request-x` added, it refused and named that key and the file. The repository is removed. I did not run `arthur merge` or `arthur review` themselves.
- **Git and the keys:** `git help --config` here lists none of the five keys.
- **F1:** the refusal it describes matches the code in `packages/core/src/bash-refusal.ts`, which refuses a `git config` write without `--worktree` or `--file`, whatever `-C` names. I read this and did not run it.

PASS