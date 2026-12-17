# AR0802 - Review 1

- Job: 2026-12-17-review-dca0352b
- Branch: arthur/2026-12-17-worker-6bcb8cf8
- Commit reviewed: 643a3f46feadbb8fd120249726ab5ed22c7ff541
- Verdict: FAIL

## Final message

**Verdict: FAIL.** One doc line is stale: the doc page still says the unschedule key always names the Facebook post id it deletes. The code itself holds up: none of the four risks you named is a blocker.

## Findings

1. **`packages/marketing-meta/docs/commands/meta.md:69`: stale key description.**
   - The line says "`unschedule` names the Facebook post id it deletes before the hash … (`meta unschedule shop/3 <page id>_<post id> 3f9a0c1d2b4e`), so the yes deletes that post alone (AR0785)."
   - After this branch, a draft that kept the bare photo id is keyed by the photo id. For draft 4 the owner is asked `meta unschedule <p>/4 122102410383581404 <hash>`, and the post that gets deleted is only found after his yes (`meta-writes.ts:149,155,160`).
   - The worker changed the same statement in roadmap entry 123 ("or the photo id a scheduled photo kept, whose post it looks up…") but not on the doc page that `arthur meta unschedule --help` prints.
   - The review criteria fail a branch when a doc line still says what it changed, and Scope's Out does not name `meta.md`.

## The risks you asked about

**(a) Nothing goes to Meta before the decision. Holds.**
- In unschedule, everything before `gate` is the regex check on the recorded id and `live()`. `postOf` (the lookup GET, or `GET /{id}?fields=id`) runs only after `gate` (`meta-writes.ts:149-160`).
- The schedule lookup runs after the POST, which is already gated.
- Tests check that no request is seen and no decision is used without `--decision`: bare-id unschedule, the end-to-end photo test, and delete.

**(b) The two "post is gone" signals. Neither sends a DELETE or marks anything deleted. Going back to `draft` is safe enough: a risk, not a blocker.**
- Both paths send only a GET, never a DELETE. The draft is set to `draft`, not `published` or deleted.
- The ticket's Done means asks for exactly this reset on a "does not exist" answer. Draft 4 holds a bare id, so "no scheduled post holds the photo" is the only signal the documented fields give for it.
- Error 100/33 comes from reading a post id on the project's own Page with that Page's own token, so a missing-permission 100/33 is unlikely.
- Worst case: the post still goes live, and the success line "no longer scheduled on Meta" is wrong. Nothing is lost, and the post can still be removed with `delete facebook`.
- Other failed reads keep the draft `scheduled`. A test covers 100 without subcode 33, and 1/33.

**(c) Lookup bounds (100 per page, at most 10 pages, own-Page ids only). Each limit holds and is tested.**
- After 10 pages with a `next`, the lookup throws. In schedule the error is caught and the photo id is recorded. In unschedule it is refused and the draft stays `scheduled`.
- Ids are accepted only as `<page id>_<1-30 digits>`. Tests cover 31 digits, an empty post part, a non-digit post part, another Page's id, and the 30-digit edge.
- Cursor paging is tested, including a match on the second page.
- At a limit, unschedule treats a truncated read as "gone"; see the notes.

**(d) Delete reads the post's photos only after the decision. Holds.**
- `gate` is at `meta-delete.ts:21-22`; `photosOf` is at :31, before the DELETE at :32, and only when some draft holds a bare id.
- The test sees no request before the decision. My hand mutation forcing `bare = true` failed 3 delete tests, so the "only when needed" condition is covered.

No test calls the real Meta API: all of them run against `fakeGraph`.

## Notes
- (risk) `packages/marketing-meta/src/meta-post.ts:36-46` (adds to F1): resetting the draft to `draft` also lets `meta publish`/`schedule` run again. If the post is in fact still live or scheduled, that means a second public post, not only a misleading `meta drafts` line. F1 understates the impact.
- (risk) `packages/marketing-meta/src/meta-writes.ts:108`: schedule treats "no scheduled post holds the photo" as harmless and records the photo id. Unschedule later treats the same answer as proof the post is gone. If the `attachments{target{id}}` match does not work on the real API (not checked there), every photo unschedule would exit 0 with "nothing deleted" and the post would still go live.
- (risk) The worker's suggested real check, `arthur meta unschedule 4` on draft 4, cannot prove the lookup works: that post is already deleted, so it prints "no longer scheduled" either way. The real proof is a new scheduled photo whose `schedule` line prints `<page id>_<post id>` and not the bare photo id.
- (minor) `packages/marketing-meta/src/meta-post.ts:25`: a page with `paging.next` but no `cursors.after` ends the read as "not found". In unschedule that frees the draft rather than refusing.
- (minor) `packages/marketing-meta/src/meta-post.ts:28`: "holds over 1000 scheduled posts" assumes Meta returns 100 per page. Meta may return fewer, so the number can be wrong.
- (minor) `packages/marketing-meta/src/graph-api.ts:70`: the one mutation survivor is a type-only hunk (the `"missing"` cause type); only `tsc` can catch it.

## Checks (on 643a3f46)
- `npm run check`: tsc, no errors.
- `npm test`: 2126 tests, 2061 passed, 0 failed, 65 skipped, exit 0. Free inodes stayed steady at about 5.0M.
- `npm run mutate`: the first call ran 55 mutants (54 caught, 1 survived) and stopped with 38 not run for time. The second call ended at 93 mutants, 92 caught, 1 survived: `graph-api.ts:70: hunk reverted to the base`.
- Hand mutation of `meta-delete.ts:30` to `bare = true`: the marketing-meta tests went to 105 passed, 3 failed. I restored the file with `git checkout`, and `git status` is clean.

FAIL