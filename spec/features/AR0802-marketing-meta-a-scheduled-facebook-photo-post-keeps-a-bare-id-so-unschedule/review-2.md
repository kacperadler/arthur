# AR0802 - Review 2

- Job: 2026-12-17-review-3ba794d2
- Branch: arthur/2026-12-17-worker-6bcb8cf8
- Commit reviewed: 951e3722c12fb85c5e23ee43d2955ab285c8cead
- Verdict: PASS

## Final message

The branch can merge. Round 1's finding is fixed, and the three things you asked me to check first all hold on 951e3722.

1. **Round 1 FAIL (stale `meta.md:69` key line) is fixed.** `meta.md:69` now names both key forms: `meta unschedule shop/3 <page id>_<post id> …` and `meta unschedule shop/3 <photo id> …`. `meta.md:81` describes the refusal of a read that can't reach the end of the list. `orchestration/docs/commands/decision.md:36`, roadmap entry 123 (`spec/roadmap.md:1110`) and the header comment of `meta-writes.ts` all name the photo id too. Searching packages, roadmap, vision, README, docs and `.agents` for `post id it deletes|unschedule's post id|1000 scheduled` finds only lines that also name the kept photo id. The usage text (`meta-command.ts:25`) never named the key.
2. **The new refusal keeps the draft scheduled and sends no DELETE.** In `meta-post.ts:24-29`, a page with no `next` ends the read, and the lookup reports nothing found only then. A `next` with no `after` cursor, or more than 10 pages, ends in an error. `unschedule` (`meta-writes.ts:159-161`) calls `postOf` after `gate` and before both `send` and `setState`, so the error leaves the draft `scheduled` and sends nothing. The test at `meta-writes.test.ts:517-527` covers both cases and checks the state is still `scheduled` with no DELETE seen.
   - Changing `break` to `return undefined` at `meta-post.ts:28` makes that test fail.
   - Swallowing `postOf`'s error at `meta-writes.ts:159` with `.catch(() => undefined)` makes 2 tests fail.
   - Both files were restored and the file passes again: 18/18.
3. **The budget raise is recorded.** `test/structure.test.ts` sets 2014. Main's ticket Decisions line 51 records 2012 to 2014 (commit 9f9a5337), after line 50's 1951 to 2012. No marketing-meta file is yellow or red.
4. **The lookup runs only after the owner's decision.** At schedule it follows the POST, which itself sits behind the decision. At unschedule it follows `gate`. `meta-delete.ts:30` reads the post's photos only after `gate` and the Instagram owner check.

## Notes
- (minor) `packages/marketing-meta/src/graph-api.ts:70`: the one mutation that survives, "hunk reverted to the base", only adds `"missing"` to a type. Only `tsc` would catch that change; the runtime path is tested.
- (minor) `packages/marketing-meta/src/meta-post.ts:30`: the refusal of an unfinished read comes after `gate`, which has already used up the owner's decision. The message points to `arthur meta scheduled` but doesn't say that trying again needs a new yes.

## Checks (on 951e3722)
- `npm run mutate`: the first call ran 55 mutants (54 caught, 1 survived, 35 not run for time). The second call ended at 90 mutants, 89 caught, 1 survived: `graph-api.ts:70: hunk reverted to the base`.
- The two hand mutations above: the first failed 1 test, the second failed 2 tests. Each file was restored with `git checkout --`, then `meta-writes.test.ts` passed 18/18 and `git status` was clean.
- `npm run check`: tsc, no errors.
- `npm test`: 2126 tests, 2061 passed, 0 failed, 65 skipped. The yellow files it lists are all outside this range.

PASS