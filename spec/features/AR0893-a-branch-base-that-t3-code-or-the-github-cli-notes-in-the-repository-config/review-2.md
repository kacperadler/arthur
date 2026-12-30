# AR0893 - Review 2

- Job: 2026-12-29-review-f4467231
- Branch: arthur/2026-12-29-worker-bf155f77
- Commit reviewed: b93eb2728db1219ee470c15681dc464f6eef4830
- Verdict: PASS

## Final message

No findings that block the merge. The diff meets every Done means point that AR0893 names.

- **Allowed keys:** `packages/core/src/git-config.ts:15` adds exactly the five keys, spelled out inside the anchored expression, with no pattern. `t3TanstackSourcePull` is matched in lower case, as Git lists it.
- **They run no program:** none of the five names appears in the Git 2.43.0 binary here, which fits the ticket's statement that Git reads none of them. `mergeoptions`, which Git does know, is still refused and has a test row.
- **Tests:** the accepting test sets all five keys on a branch name holding `/` and `.`. The refusing test adds 18 near misses, including keys with no branch name, prefixes, suffixes and `mergeOptions`. The test file fails against the base's source and passes on the tip.
- **Docs:** the allowed set in `docs/deploy.md:45` ("Threat model") names the five keys and who writes them. I found no other line in the docs, packages, roadmap or roles that the change made false.
- **Line budget:** `git-config.ts` swaps 7 lines for 7, and none of the new ones is over 160 characters, so the core gains no counted line. The structure test passes.
- **Scope:** four files changed, all in the ticket's Scope or its `findings.md`. The last merge of main left `git-config.ts` and its test unchanged from `98aa7cbe`.

## Notes

- (minor) worker's final message: hit count is off by one. It gives 16 `git grep` hits for the five keys; I count 15 matching lines, in the same files it names.

## Checks

All ran on `b93eb272`.

- `npm run check && npm test`: `tsc` printed no error. 2580 tests, 2514 pass, 0 fail, 66 skipped. The skip reasons printed are limits of this sandbox (no systemd user manager, no Unix sockets). This matches the worker's counts.
- `npm run mutate`: 2 mutants, 2 caught, 0 survived. The worker also reported no survivors.
- Mutations by hand, each against `packages/core/test/git-config.test.ts`, all 9 caught:
  - each of the five keys dropped in turn
  - `t3-merge-base` and `gh-merge-base` widened to `.*-merge-base`
  - `t3-merge-base-ref` widened to `t3-merge-base-.*`
  - the last two keys widened to `t3.*`
  - the base's whole source file put back
- `packages/core/test/git-config.test.ts` after restoring the source: 7 pass, 0 fail. `git status --short` is empty and HEAD is the reviewed commit.
- I did not reproduce F1 (the worktree guard's refusal in a scratch repository), and I did not check T3 Code's or the GitHub CLI's own source for the key names. I took those from the ticket.

PASS