# AR0813 - Review 1

- Job: 2026-12-18-review-855c3014
- Branch: arthur/2026-12-18-worker-5aebe0f5
- Commit reviewed: 1bcb110f1d2cb24685c0f73950fd50d9c1c8ef5b
- Verdict: PASS

## Final message

I found no blocking problems. All three risks you named hold up, and every Done means point is met. On your instruction I ran single test files and `npm run check` only, not the full suite or `npm run mutate`.

**Risk 1: every campaign POST sends the field.** `packages/marketing-meta/src/ads-campaign.ts:97` is the only campaign POST in `src/` (searched for `campaigns`). It always sends `is_adset_budget_sharing_enabled: "false"`, and a resumed `ads create` reaches this same call. The plugin never sends a campaign-level budget. The fake (`test/fake-graph.ts:215-216`) still accepts a campaign POST that carries `daily_budget` or `lifetime_budget` without the field, and refuses one with neither and no `true`/`false`, using Meta's 100/4834011 body with every error field.

**Risk 2: the refusal line.** `src/graph-api.ts:100-101,112`:
- Meta's reason is added only to the plain line, and only when the trimmed `error_user_msg` is not empty. A title alone, or a blank message, reads as before.
- The code always comes first (`error <code> for <what>: ...`). Meta's reason goes through the same `fail()` as before (`graph-api.ts:72`), so every token is masked, control characters are dropped, and the 300-character cut is applied after the reason is added. The cut can only shorten the end of the reason; it cannot hide the code.
- The 190, 200–299/10, 270 and throttle lines still use `said`. The new test pins each of them, built with the default title and message, so leaking Meta's reason into any of them would fail.

**Risk 3: the tests fail on main.** With the base's `ads-campaign.ts` and `graph-api.ts` put back, `meta-ads-campaign.test.ts` gave 14 tests, 11 failed. The output shows the owner's exact line: `error 100 for the campaign shop/spring: Invalid parameter`. I restored both files and `git status` was clean.

**Hand mutations.** Each was run against `meta-ads-campaign.test.ts`, then restored with `git checkout`; all were caught:
- `.trim()` removed from title and message: 1 failure.
- The title added even without a message: 1 failure.
- Meta's reason added to the 190 line: 1 failure.
- `"false"` changed to `"true"`: 1 failure.
- The field removed: 10 failures.

**Scope and the rules.** The six other test files changed outside Scope's In only pass `{}` to `graphError`, and the worker's message says why. Docs (`docs/commands/meta.md:51,100`) and roadmap entry 126 now describe both behaviours; nothing else still says the old wording. The budget raise from 2014 to 2018 matches the ticket's Decision. Both changed source files stay green (132 and 141 lines; the structure test passed). Nothing breaks a package boundary, adds a dependency or a class, or uses a production resource. The branch has no `findings.md`.

## Notes
- (minor) packages/marketing-meta/test/fake-graph.ts:84-88: Meta's wording is unchecked. The title and message text of the fake's 4834011 refusal is the worker's recollection, which the worker's message says too. The code prints whatever Meta sends, so the shown text does not depend on it.
- (minor) packages/marketing-meta/src/graph-api.ts:72,101: a long message can be cut off. A long `error_user_msg` loses its end to the existing 300-character cut, but the code and Meta's `message` always survive.

## Checks run (on 1bcb110f)
- `node --import @arthur/core/testing --test packages/marketing-meta/test/meta-ads-campaign.test.ts`: 14 tests, 14 passed, 0 failed.
- The same file with the base's two source files put back: 14 tests, 3 passed, 11 failed. Restored afterwards.
- `node --import @arthur/core/testing --test test/structure.test.ts`: 20 tests, 20 passed, 0 failed.
- The other changed test files, each alone, all with 0 failed:

  | File | Passed |
  |---|---|
  | `fake-shapes` | 2 of 2 |
  | `instagram-writes` | 18 of 18 |
  | `meta-ads` | 12 of 12 |
  | `meta-command` | 18 of 18 |
  | `meta-stats` | 4 of 4 |
  | `meta-writes` | 18 of 18 |
- `npm run check` (tsc): no errors.
- Not run, on your instruction: `npm test` (the full suite) and `npm run mutate`.

PASS