# AR0785 - Review 1

- Job: 2026-12-15-review-27427a00
- Branch: arthur/2026-12-14-worker-299080dd
- Commit reviewed: 0820cd27e675a1f6320be64a2ed97dad560ff00b
- Verdict: PASS

## Final message

No blocking findings. All four gaps are closed end to end: each fix sits before any Meta request, each has a test, and each test fails when its fix is removed.

1. **Unschedule key carries the post id.** At `packages/marketing-meta/src/meta-writes.ts:90` the key is now `meta unschedule <p>/<n> ${state.id} <hash>`, built from the same `state.id` that the `DELETE` at `:93` uses. In the test `meta-writes.test.ts` "unschedule keys the scheduled post's id", the fake decision log accepts only the exact key the owner approved. The test rewrites `draft.json`'s id after the yes and the write is refused: the refusal line is pinned, `graph.seen.length === 0`, and the draft is left as edited. With the original id restored, the same decision deletes only that post.
2. **Delete only on the project's Page.** At `meta-writes.ts:101-102` the shape `^\d{1,30}_\d{1,30}$` is checked, and so is `startsWith(`${piece.page}_`)`. Both run before `gate`, so before the decision and before any request.
   - The test pins a bare id, `_9`, `<page>_`, 1, 30 and 31 digits on each side, a longer id that begins with the Page's digits (`<page>4_77`), and another Page's id. It also checks `uses` and `graph.seen` stay empty.
   - Bypass angles: `..`, a missing `_`, an empty side and a prefix that only looks like the Page's are all refused. `startsWith` with the trailing `_` cannot match a longer Page id. I found no bypass.
3. **Decision from the write's project's log.** At `packages/orchestration/src/decision-use.ts:40`, `project !== undefined && where.name !== project` refuses before the kind, answer, `--what` and used checks, so a refusal marks nothing used. A caller without `project` (merge, take-main, planned, `--budget 0`) runs exactly the old path; the existing merge, plan and budget tests in the green suite cover it. The new test runs as the coordinator against a hand-written log in a second project (`web-shop`): the decision is refused and stays unused, while a decision in the write's own project's log passes.
4. **No grant answers an outside ask.** `packages/orchestration/src/silent.ts:24` adds `"outside"` to the excluded kinds. The `silent.test.ts` row asks an outside question with `--recommend` under a grant and expects it to stay open. `granted()`'s wording and `NEVER` name it too.
5. **Compressed comments and messages.** I compared the old and new comments at `meta-writes.ts:6-9,34,96`, `decision-use.ts:14,26-28` and `silent.ts:18-19` against the base. Every rule they stated is still there: the later answer counts, his message, option 1, `--what`, unused, `used/<id>`, re-pass for the same merge or move to planned, and the bounds. Only wording is shorter, plus the new rules. The only refusal text that changed is the post-id shape line, now longer, and tests pin it. No user-facing wording was lost.

Docs cover each rule: `meta.md`, `decision.md`, `silent.md` (the `arthur silent --help` page), and the `decision.owner` row of `docs/plugin-api.md`. The roadmap entry 123 edit follows from the changed key and is listed in the worker's message. I made no budget changes and no files moved into the yellow or red size zones (135, 71 and 152 lines).

## Notes
- (risk) `packages/marketing-meta/src/meta-writes.ts:88-93`: unschedule never checks that `state.id` is on the project's Page. The owner sees the id in the key he approves, so his yes still covers exactly that post, but a mistyped approval of an off-Page id would go through.
- (minor) `packages/orchestration/test/decision-use.test.ts:338-359`: no row pins that a caller without `project` still accepts a decision from another project's log. That behaviour is held only indirectly by the merge, plan and budget tests.

## Checks (all on `0820cd27`)
- `npm run mutate`: 43 mutants, 43 caught, 0 survived.
- Hand mutation: removed `"outside"` from the silent exclusion list. `silent.test.ts` gave 18 pass, 1 fail; restored.
- Hand mutation: disabled the `project` log check in `decision-use.ts`. `decision-use.test.ts` gave 11 pass, 1 fail; restored. `git status --short` was empty afterwards.
- `npm run check`: exit 0.
- `npm test`: 2055 tests, 1990 pass, 0 fail, 65 skipped. This matches the worker's numbers.

PASS