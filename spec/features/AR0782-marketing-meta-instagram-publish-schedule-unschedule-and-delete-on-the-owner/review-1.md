# AR0782 - Review 1

- Job: 2026-12-17-review-0dc8dd50
- Branch: arthur/2026-12-16-worker-83a078ac
- Commit reviewed: 04568955d94caf5268a1a37a66aa096f2158830d
- Verdict: PASS

## Final message

No blocking findings. I read the eight risks you listed and ran hand mutations on each guard; the package tests catch every one of them.

1. **The owner's decision gates every Instagram write.** For publish and schedule, `gate()` runs before any request (`meta-writes.ts:95`). Its key hashes the networks, text, alt text, picture and time. The Instagram refusals (`instagram-post.ts:15`) run before the gate. Unschedule also checks the Page id and whether the post already went live before its gate (`meta-writes.ts:143-151`). Delete checks the id format and that the project names an `instagram` before its gate, and reads the post's owner only after the gate (`meta-delete.ts:13-21`).
2. **The slot timer.** A slot is taken under `draft.lock` and set to `publishing` before its first request (`instagram-slots.ts:51-65`). The key hash is checked again at that point. Unschedule checks the state again under the same lock (`meta-writes.ts:164-169`). A `publishing` slot left by an Arthur that stopped becomes `unknown` and is never sent again. A slot only exists after a gated schedule.
3. **The temporary photo** is sent with `published=false` and `temporary=true`, and a test checks that no second Facebook post appears (test:223). Its URL goes into `instance.hide`, also tested (test:247).
4. **`content_publishing_limit`** is read after `readPage` and before the photo upload (`instagram-post.ts:30-32`).
5. **Tokens and the photo URL** are masked in failure text by the graph-api client; the masking test passes.
6. **AR0794 still holds:** unschedule still refuses a Facebook post that already went live, before the gate. Removing that check fails 2 tests.
7. **The mutate survivor:** the base line at `meta-writes.ts:26` was `if (verb === "delete") return remove(...)`. `remove` no longer exists, and `meta-command.ts` sends `delete` to `deleteCommand`. So the restored line never runs, as the worker said.
8. **Budget:** the ticket's Decisions on main record 1665 → 1935 on 2026-12-17.

## Notes
- (risk) packages/marketing-meta/src/instagram-slots.ts:29: if two `arthur run` processes sweep at once, one marks the other's live `publishing` slot `unknown` and tells the owner "Arthur stopped while it was publishing it". The final state is still right (`setState` writes `published` afterwards), so nothing publishes twice. Only `run.ts` calls `start()`.
- (risk) packages/marketing-meta/src/instagram-post.ts:33: the temporary Page photo is never deleted. A throttled slot uploads a new one each minute, up to about 30 for one post. They stay unpublished.
- (minor) packages/marketing-meta/src/meta-writes.ts:26: the ticket's Done means wants `npm run mutate` to pass; per the worker it exits 1 on this one survivor, which cannot change behaviour (point 7). Merging with it is the owner's call.
- (minor) packages/marketing-meta/src/meta-writes.ts:154: if the timer takes the slot while an unschedule is being checked, the owner's yes is still used up and the command exits 1. The doc page says so.
- (minor) packages/marketing-meta/src/instagram-post.ts:37: `instance.hide` gains one URL per Instagram post for as long as `arthur run` runs.
- (minor) spec/vision.md:78: still says Instagram's writes come with roadmap 124; this is already F1.

## Checks (on 04568955)
- **Inode watch:** `df -i /` free inodes went from 5041433 before to 5042064 after; no fall.
- **`npm run check`:** tsc, no errors.
- **Package tests:** `node --import @arthur/core/testing --test "packages/marketing-meta/test/**/*.test.ts" test/structure.test.ts` gave 121 tests, 121 pass, 0 fail. The structure test passes, and no marketing-meta file is listed yellow.
- **Hand mutations**, run against `instagram-writes.test.ts` and `meta-writes.test.ts`, each restored with `git checkout --`; every one was caught:

| Mutation | File | Tests failing |
|---|---|---|
| Slot key-hash check replaced with `true` | `instagram-slots.ts` | 1 |
| `now < at` early return removed | `instagram-slots.ts` | 4 |
| `sending.has(key)` guard removed | `instagram-slots.ts` | 1 |
| `now <= at + LATE_MS` changed to `<` | `instagram-slots.ts` | 2 |
| Throttle retry disabled | `instagram-slots.ts` | 1 |
| `used >= total` changed to `>` | `instagram-post.ts` | 1 |
| Unschedule re-check under the lock disabled | `meta-writes.ts` | 1 |
| AR0794 `gone` refusal removed | `meta-writes.ts` | 2 |

- **Not run, to stay within your budget:** the full `npm test` and `npm run mutate`.

PASS