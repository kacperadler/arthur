# AR0872 - Review 1

- Job: 2026-12-26-review-586b56c6
- Branch: arthur/2026-12-26-worker-851f6d21
- Commit reviewed: e0306383f2bdfe6c95d0f3811ed4e51f3eae31ff
- Verdict: PASS

## Final message

No finding blocks the merge. The branch does what each Done means point asks:

- **Record:** `ads start` writes each ad and ad set into `sent` before its POST (`packages/marketing-meta/src/ads-commands.ts:173-180`).
- **Next start:** it skips those in `sent` and names any that Meta does not show `ACTIVE`, in `ads show`, the ask line and the output. It turns on the rest, then the campaign.
- **Old records:** one without `sent` reads as before.
- **Docs:** `meta.md`, roadmap entry 126 and the code comments match the new behavior.
- **Yellow zone:** the worker's final message explains why `ads-commands.ts` moved to 215 lines, and F1 covers the split.

## Notes

- (risk) packages/marketing-meta/src/ads-commands.ts:177: a JSON server error counts as a refusal. Only failures with cause `unanswered` stay in `sent`. `graph-api.ts` gives any JSON error body no such cause, a 5xx or Meta's transient codes included. If Meta had applied that write anyway (inferred from the code, not reproduced), the id leaves `sent`, and a later pause by hand would be undone without a word.
- (minor) packages/marketing-meta/src/ads-commands.ts:15: the header comment was not rewrapped after the edit. The line is past 160 characters, so it counts as two toward the file's zone and the package's budget.
- (minor) test/structure.test.ts:42: the budget raise from 3248 to 3264 is not in the ticket's Decisions as main holds it. The worker asked the coordinator to add it, and it must also show in `outcome.md`.

## Checks, on `e0306383`

- `npm run check && npm test`: passed. `tsc` printed no errors; 2482 tests, 2416 pass, 0 fail, 66 skipped. The skip reasons printed were no systemd user manager and no Unix sockets in this sandbox.
- `npm run mutate`: 83 mutants, 83 caught, 0 survived. The first call left 16 not run for time; the second finished them.
- Base `src` (`f5067c21`) under the branch's `meta-ads-changes.test.ts`: 32 tests, 27 pass, 5 fail. The 5 are exactly the new tests, so the worker's claim reproduces.
- Six mutations by hand of `ads-commands.ts`, run against `meta-ads-changes.test.ts` and `meta-ads-campaign.test.ts`, all caught:
  - the id recorded after its POST
  - a refused id kept in `sent`
  - an unanswered id taken out
  - `sent` ignored on the next start
  - the record written from the stale copy
  - the partial-start message replaced by the first-start one
- `npx arthur meta --help`: could not print the page, because this checkout has no `arthur.config.ts`. I read `meta.md` in the diff instead.
- Not run: `arthur meta ads start` through the real binary. The behavior was exercised only through the plugin's command on the fake host and fake Graph API. I made no call to the real Meta API.
- All throwaway edits are restored; `git status --short` is empty.

PASS