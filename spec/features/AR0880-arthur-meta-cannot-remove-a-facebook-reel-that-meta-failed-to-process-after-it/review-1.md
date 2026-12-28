# AR0880 - Review 1

- Job: 2026-12-28-review-4a8202d3
- Branch: arthur/2026-12-28-worker-8523eb7a
- Commit reviewed: 59b2366220c0485ae5917c94a97499d5fafee48d
- Verdict: PASS

## Final message

No finding blocks the merge. Each Done means point is met:

- **Failed reel:** one that fails Meta's processing keeps its video id on the draft's `failed` state. `delete facebook <video id>` removes it on the recorded decision, after the Page owner check.
- **Failure before an id:** a reel that fails before Meta gives an id is recorded with its line alone, as before.
- **`uploadUrl`:** a URL without a version path is refused at load, and the line names the option.
- **Docs:** `meta.md` says what `delete` takes for a failed reel.
- **Real Meta API:** the tests use the fake Graph API on loopback, and I saw no call to Meta's real address in the range.

Both choices the worker flagged hold up:

- **Ids kept under `reels/<project>/`:** the Goal is a reel removable "whatever state Meta left it in". A failed draft can be edited, dropped or republished, and each of those takes the id off the draft.
- **Id kept on a failed upload or a refused finish:** this follows from the same Goal. The `meta-reel.ts` change outside the Scope list is small, and the final message gives its reason.

## Notes

- (bug) packages/marketing-meta/src/meta-delete.ts:27: a broken `draft.json` in the project now surfaces only after the reel is deleted. A kept id skips the draft scan that ran before the decision, so with draft 1 broken and the reel on draft 2, my probe used the decision, sent the `DELETE`, then threw `draft shop/1 is broken`. Draft 2 stayed `failed`. From the code, the base refused this order before the decision for a published reel. Repairing the draft and deleting again, on a new yes, recovers it.
- (minor) packages/marketing-meta/src/drafts.ts:63: a kept id is never removed, even after a successful `delete`. A second `delete` of the same id therefore asks for a decision again instead of being refused; in the probe it went through to the fake again.
- (minor) packages/marketing-meta/src/drafts.ts:6: the file's header comment describes only `drafts/<project>/<n>/`. The new `reels/<project>/` folder is described only beside its functions.

## Checks

All ran on `59b2366220c0485ae5917c94a97499d5fafee48d`.

- **`npm run check && npm test`:** `tsc` passes; 2552 tests, 2486 pass, 0 fail, 66 skipped. The skip lines name no systemd user manager or refused Unix sockets. No file this branch changes is listed yellow.
- **`npm run mutate`:** the first call gave 48 mutants, 48 caught, 0 survived, 12 not run (time). Resumed, it gave 60 mutants, 60 caught, 0 survived.
- **Hand mutations:** I ran `meta-reels.test.ts` and `marketing-meta.test.ts` against each of these, and each was caught:
  - id not kept outside the draft: 3 tests fail
  - processing failure drops the id: 3 fail
  - upload or finish failure drops the id: 3 fail
  - no Page owner check: 2 fail
  - draft not reset after the delete: 5 fail
- **New tests on the base's `src`:** 8 fail, 30 pass, so they fail before the change as claimed.
- **Throwaway probe on the fake host:** it covered a broken neighbouring draft and a repeated delete, with the results in the notes above. The probe file and all mutations are removed, and `git status --short` is empty.
- **`npx arthur meta --help`:** it could not run here. This checkout has no `arthur.config.ts`, so the plugin's commands do not load. I read the doc page in the diff instead.
- **Stale lines:** I searched `*.md`, `*.ts` and `*.mmd` for `uploadUrl`, `goes out again only`, `no reel draft` and `reel draft holds`, among others. I found no line the change made false.

PASS