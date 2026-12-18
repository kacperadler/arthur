# AR0809 - A review starts on a branch that conflicts with main, and is paid only to FAIL for it

```json
{
  "id": "AR0809",
  "title": "A review starts on a branch that conflicts with main, and is paid only to FAIL for it",
  "date": "2026-12-18",
  "budget": 6
}
```

## Description

A review is started and paid for even when the branch no longer merges cleanly into main, and it FAILs for that alone. This ticket makes `arthur review`, `arthur review-needed` and the FAIL hand-back check for conflicts first (free, with `git merge-tree`) and send the worker to merge main instead.

## Goal

A paid review round is spent finding what `git merge-tree` reports for free, and the worker merges main afterwards anyway.

Evidence:
- `packages/delivery/src/review-needed.ts:32-34`: the only check before a paid review is `collect("merge.check", job)`.
- `packages/orchestration/src/paper-check.ts:18-21`: that check runs `git merge-tree --write-tree`; on a conflict Git still prints a tree, so the check passes.
- `packages/delivery/src/review-command.ts:85-88`: `reviewTask` refuses only an `untested` gap; `hand-back.ts:86-90` resumes the worker for it, nothing looks for conflicts.
- AR0788 `review-3.md:10-17` FAIL "Merge with main is not clean", 5 conflicts (4 rounds, $79.69); AR0792 `review-3.md:12-15` FAIL "The branch does not merge cleanly into main", 3 conflicts (4 rounds, $149.97). AR0807's branch conflicted with main on 18.12 too.

- Kind: fix

## Done means

- `git merge-tree --write-tree --name-only HEAD <tip>` exiting 1 gives a gap beside `untested`: `arthur/<id> conflicts with main in <files>; merge main into it first`.
- `arthur review` refuses with that line; `arthur review-needed` refuses with it before any rule; the FAIL hand-back resumes the worker with it as it does for an untested tip.
- Tests on real Git with a conflicting branch for each of the three paths; each fails on main.
- `docs/commands/review.md` and `review-needed.md` say so.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/delivery/src/review-command.ts`, `review-needed.ts`, `hand-back.ts` and their tests.
- `packages/delivery/docs/commands/review.md`, `review-needed.md`.

Out:
- Conflicts that appear after a PASS because main moved on: the merge's own refusal handles them.
- Several worker branches of one ticket (AR0806).

## Decisions

- 2026-12-18: Source: audit spec/quality/2026-12-18.md
- 2026-12-18: AR0809 approved, budget $10.48; the owner: "AR-D863: approve" (AR-D863)
- 2026-12-18: Line budget raise: delivery 2651 -> 2658 (+7) in `test/structure.test.ts`, for the conflict check before a review.
- 2026-12-18: Merge AR0809 into main; the owner: "AR-D870 1" (AR-D870)
