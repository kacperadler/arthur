# AR0731 - Review 1

- Job: 2026-12-27-review-6208fe19
- Branch: arthur/2026-12-27-worker-83ba2c91
- Commit reviewed: c01a05e872b317bda6b7c9cdf55a6fe1af608024
- Verdict: PASS

## Final message

No finding blocks the merge. The code line and its comment are the ticket's "After" text verbatim, and all three Done means points hold. On main's own board (`c43c66a2`), the join gives 117 built entries, with 70, 72, 85 and 108 to 112 all built by the tickets the ticket names. The two halves of entry 71 (AR0644, AR0646) also resolve to a merged ticket.

The worker's claims that I re-ran match:
- **Built entries:** they go from 96 to 117 on the branch's board, and no entry loses its ticket.
- **Changed states:** 118, 134 and 135 become `review`, `planned` and `planned`.
- **Old regex:** it fails 2 tests.

The two edits outside the Scope's In (`site/README.md`, the `Tickets:` key in `spec/roadmap.md`) correct statements this change made stale. A search outside `spec/features` and `spec/retro` found no other stale statement of the rule. The `(roadmap 1)` dropped from the older test's title keeps that test proving the `Tickets:` line.

## Notes

- (minor) site/test/roadmap.test.ts:117: the start anchor is not proven. Removing `^` from `/^Roadmap (\d+):/` passes all tests, because the mid-title row says `roadmap 4:` in lowercase; `What follows Roadmap 4: a list` would catch it. The base has the same gap, that half of the regex is unchanged, and no title on main's board is affected.
- (minor) site/test/roadmap.test.ts:116: two loosenings of the new regex also pass. They are dropping `\(` before `roadmap` (a title ending `(see roadmap 4)` would then count) and widening `[^)]*` to `.*`. No title on main's board is affected by either.

## Checks

All on `c01a05e8`, except where a line names another commit.

- `npm run check && npm test`: check clean; 2531 tests, 2465 pass, 0 fail, 66 skipped. The skip lines cite no systemd user manager or refused Unix sockets.
- `node --test "site/test/*.test.ts"`: 37 pass, 0 fail.
- `npm run mutate`: 3 mutants, 3 caught, 0 survived.
- Mutations by hand of `entryOf`, run against `site/test/roadmap.test.ts`:
  - Caught: old regex (2 fail), no `$` (1 fail), no `, <words>` part (2 fail), ranges allowed (1 fail), no colon after `Roadmap N` (1 fail).
  - Survived: no `^`, no `\(`, `.*` for the words, as in the notes.
  - The file was restored and the tree is clean.
- The base's `site/` (`f9916a8a`) with `^` removed: 14 pass, 0 fail, so that gap predates the branch.
- Old and new `joinBoard` compared on the branch's board, and the new one run on main's board at `c43c66a2`: results above; main's board joins without an error.
- Not run: the site's `npm run build` and `npm run generate`; `site/node_modules` is absent.

PASS