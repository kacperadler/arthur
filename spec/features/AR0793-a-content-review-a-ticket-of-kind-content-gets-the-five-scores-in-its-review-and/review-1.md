# AR0793 - Review 1

- Job: 2026-12-16-review-09049f2a
- Branch: arthur/2026-12-14-worker-1fdc9e0b
- Commit reviewed: 5cfcd124e20bb5428e4332f0fdd2aea29f751126
- Verdict: FAIL

## Final message

All 18 leftover test processes are stopped (`ps` finds none of them) and the checkout is clean.

I'm failing this branch. The code does what the ticket asks and every check I ran passed. But risk (5) doesn't hold: three doc pages still give the old kinds list without `content`, although the worker's message says every list was updated.

## Findings

1. **`packages/core/docs/commands/ticket.md:34`: kinds list missing `content`.** It reads "The template's Kind line lists the kinds a ticket may have: `feat`, … `chore`, `ux`, Conventional Commits types and two of Arthur's own, `security` and `ux`." The branch updated line 40 of this same page but not line 34, so the page now disagrees with itself. `content` is a third kind of Arthur's own, so the sentence's count of two is wrong too. `arthur ticket --help` prints this page.
2. **`packages/orchestration/docs/commands/board.md:9`: `/board KIND` kinds list missing `content`.** It says a kind is "one of the ticket template's, in either case: `feat`, … `ux`". `/board content` is now valid, because the list comes from `board.kinds` / `KINDS`, but the doc doesn't say so. `board-commands.test.ts:39` was updated; this doc was not.
3. **`packages/findings/docs/findings.md:53`: on-merge kinds list missing `content`.** It lists `host.board.kinds` as `feat` … `ux`. The branch now makes on-merge copy a finding's Kind `content` into its ticket (the template at `packages/findings/templates/findings.md:9` lists it), but the doc's list leaves it out.

The review criteria fail a branch for a doc line that still says what the branch changed. All three are in files the ticket's Scope "Out" does not name. They also contradict the worker's claim that every other place stating the kinds list was updated.

The other four risks hold:
- **Rubric (1).** `roles/content-review.md` has the five scores 1-10 in whole numbers, quotes with `file:line` and a rewrite, FAIL under 8 on any score of any piece, and the picture skipped only when absent and not asked for.
- **Kind read in the main checkout (2).** `contentTicket` reads under `job.root` (and under `root` in `review-needed`), and a missing or unreadable ticket returns `false`.
- **No symlinks (3).** `lstat` plus a `realpath` comparison refuses both a symlinked file and a symlinked folder.
- **Rule order (4).** In `decide()`, the content rule sits after the always-review, deleted, `.env` and binary rules and before the docs, size and checks rules.
- **Budget.** The raise 2511 → 2558 is recorded in the ticket's Decisions on main (2026-12-16), with the F1 template sync after the merge.

## Notes
- (minor) `docs/plugin-api.md:120`: AR0378's changelog entry lists `board.kinds` without `content`. It is a historical entry, so it may stay as written.
- (minor) `packages/delivery/src/content-review.ts:32`: an absolute `criteriaDir` is compared to its own `realpath`. A criteria folder whose path has a symlink above it (for example `/home` linked elsewhere) is warned about and skipped even though it holds a regular file. This only affects absolute paths.

## Checks (all on 5cfcd124)
- `npm run check`: exit 0.
- `--test-reporter=tap` on `content-review`, `review-needed`, `test/structure`, `test/ticket-kinds` and core `board` tests: 59 tests, 59 pass, 0 fail. The structure test reported no yellow file that this branch changed.
- An earlier untargeted run over the delivery, root and core board tests printed no summary (my filter did not match the reporter's output), so it gives no result.
- `npm run mutate`, three calls to clear `not run (time)`: last summary `61 mutants, 61 caught, 0 survived`.
- `df -i /` free inodes went from 5177667 to 5103078 across the test run; the drop was not fast, so I did not stop it.
- I did not run the full `npm test`.

FAIL