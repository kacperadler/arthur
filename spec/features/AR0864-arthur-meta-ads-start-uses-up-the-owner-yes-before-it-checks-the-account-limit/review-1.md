# AR0864 - Review 1

- Job: 2026-12-25-review-ace086d5
- Branch: arthur/2026-12-25-worker-f61ec888
- Commit reviewed: 0d9e5909e92c774298afb54255d16176d7fdce41
- Verdict: PASS

## Final message

No finding blocks the merge. Each Done means point holds:
- **Account limit:** `start` reads the account and refuses one with no limit before `gate`, with and without `--decision` (`packages/marketing-meta/src/ads-commands.ts:153-160`). The same decision then starts the campaign once the limit is set, and it is used once.
- **Restart:** only the campaign is sent `ACTIVE`. A paused ad set is named in `ads show`, the ask line and the output, each pointing to Ads Manager.
- **First start:** it still writes every ad and ad set, then the campaign last.
- **Docs and roadmap:** the `ads start` paragraphs of `meta.md` and the "Since" line of roadmap entry 126 say the new behavior.
- **Ask line quoting:** the ad set names put in the single-quoted question come from the record. `NAME` in `ads-brief.ts:21` limits them to lowercase letters, digits and dashes, so none can break the quoting.
- **Scope:** the diff stays inside the ticket's Scope. `ads-commands.ts` stays green, and the budget raise to 3211 is allowed by the ticket.

## Notes

- (minor) packages/marketing-meta/src/ads-commands.ts:48: comment is true of a first start only. It says "`start` turns on the record's ad sets and ads", but a restart now turns on neither. The doc page's matching sentence was updated to "what the campaign runs".
- (minor) spec/roadmap.md:1138: the "Delivers" line of entry 126 keeps the old order, with the decision before the limit check. The "Since AR0860 and AR0864" line right under it corrects this, and that is the line the ticket asked to change.
- (minor) packages/marketing-meta/test/meta-ads-watch.test.ts: outside the range, it failed once in the unmutated baseline of `npm run mutate`, on a loaded 2-core host. I did not find the cause.

## Checks

All ran on `0d9e5909`.

- **`npm run check && npm test`:** `tsc` printed no errors. 2458 tests: 2392 passed, 0 failed, 66 skipped. The skip reasons shown were no systemd user manager or a refused Unix socket.
- **`npm run mutate`, three calls:**
  - First: 36 mutants, 36 caught, 0 survived, 16 not run (time).
  - Second: refused, because `meta-ads-watch.test.ts` failed without any mutant.
  - Third: 52 mutants, 52 caught, 0 survived.
- **`meta-ads-watch.test.ts` alone, three times:** 19 of 19 passed each time. The range touches neither it nor `ads-watch.ts`, so it does not count against the branch.
- **New tests against the old `ads-commands.ts`:** 4 failed and 35 passed, as the worker claimed. On the tip, the same two files pass 39 of 39.
- **Mutations by hand, each caught by the campaign and changes tests:**

| Mutation | Tests failed |
|---|---|
| Decision used before the limit check | 1 |
| Limit checked only with `--decision` | 1 |
| Restart writes the ad sets | 3 |
| First start skips the ad sets | 5 |
| Ask line leaves out the ad set | 1 |
| `before` inverted for ad sets | 2 |

- **`test/structure.test.ts` and marketing-meta's `fake-shapes.test.ts`:** 22 of 22 passed.
- **The Goal:** `npx arthur meta --help` does not run in this checkout, which has no `arthur.config.ts`. I checked the command only through the plugin's tests with the fake host and fake Meta API, and made no real Meta API call.
- **Checkout:** every mutation was restored, and `git status --short` was empty after the last one.

PASS