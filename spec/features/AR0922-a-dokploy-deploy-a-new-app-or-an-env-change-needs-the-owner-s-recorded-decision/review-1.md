# AR0922 - Review 1

- Job: 2027-01-01-review-736ddd66
- Branch: arthur/2027-01-01-worker-a2cdc0c5
- Commit reviewed: a6940be7d370850c356da79cd2d486f0d33901ca
- Verdict: PASS

## Final message

No findings that block the merge.

- **The decision check:** each of the eight writes asks `decision.owner` inside `call()`, the only place in the plugin that sends a request (`packages/dokploy/src/dokploy-api.ts:26`). A refused write therefore reaches Dokploy with nothing. The reads are the named list, so a verb added later counts as a write (`packages/dokploy/src/dokploy-args.ts:46`).
- **What his yes covers:** the key names the command, app id, instance, other words and flags. An upload adds the hash of the bytes sent, and `env set` adds the variable's name, never its value.
- **The join:** `docs/plugin-api.md` keeps session, schedule and dokploy in the `actor` row. Main has since merged AR0929 and AR0726, and the tip merges with main at `bc8d0e3a` without a conflict (`git merge-tree`). What is left against main is AR0922's own change.
- **The worker's four survivors:** they are equivalent, as its message says. Two are erased types or comments. The other two test for `--instance`, which `own` never holds.

## Notes

- (security) packages/dokploy/src/dokploy-decision.ts:15: an agent that changes `ARTHUR_ORCHESTRATION_FOLDER` passes as the owner's terminal. With the variable set to `/nowhere`, `arthur dokploy deploy` went out with no decision in my run. `arthur coordinator --help` already calls this session check "a check against a slip, not a boundary", but the section "The owner's decision" in `packages/dokploy/docs/commands/dokploy.md` does not say so. The base let every such write through, so nothing got weaker.
- (minor) packages/orchestration/roles/coordinator.md:51: the ticket lets this role line merge only where AR0903's measurements allow it. The branch cannot show that, so the timing is for whoever merges.

## Checks I ran, on a6940be7d370850c356da79cd2d486f0d33901ca

| Check | Result |
| --- | --- |
| `npm run check` | `tsc` printed no error |
| `npm test` | 2864 tests: 2798 pass, 0 fail, 66 skipped (the skip lines name no systemd user manager or a refused Unix socket); no file this branch changes is listed as yellow |
| `npm run mutate` | mutants 101 to 200 of 280: 100 caught, 0 survived, 180 not run (`--max 100`) |

**Mutations by hand:** I made 34 in the dokploy sources, each run against `dokploy-decision.test.ts` and `dokploy.test.ts`. All 34 were caught:
- the check removed for each of the eight writes, and each write's verb treated as a read
- the refusal ignored, the decision asked again at each request, and the terminal checked too
- the instance, flags, app id, upload hash, project, kind or quoting dropped from the key or the ask

**The Goal, end to end:** I used a throwaway test, since removed, with the real orchestration and dokploy plugins and a fake Dokploy. It covered `deploy`, an `upload` from a path holding a quote, `$` and backticks, and `create`:
- Without a decision each was refused, and the printed `arthur decision ask` worked when passed through bash as printed.
- An open decision was refused. After the owner's answer the write went out once, and a second use was refused with no new request.
- For `deploy`, the same decision was refused for another app.

**Stale lines:** I searched for `dokploy`, `redeploy`, `outside`, the old refusal wording and the old approval wording. I found no line that the change made false. The output cut some long lines, and the approval search showed only its first 20 files.

**Not run:** `arthur dokploy` through the CLI, because this checkout has no `arthur.config.ts`, and a real Dokploy server. The checkout is restored, and `git status --short` is empty.

PASS