# AR0910 - A FAIL that misses only a test or a text gets a short check of that fix

```json
{
  "id": "AR0910",
  "title": "A FAIL that misses only a test or a text gets a short check of that fix",
  "date": "2026-12-30"
}
```

## Description

When a review finds the code right and only a test, a doc, a comment or the final message missing, the fix is still required, but the next review checks that fix alone. Everything else stays a full round.

## Goal

Fewer repeated rounds with no loss of safety. The plan's section "Reviews" binds this ticket: the line between the two, who decides, what code allows, what the short check does, and the unchanged merge. This is T3 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: feat

## Done means

- The reviewer writes `Recheck: fix` or `Recheck: full` above its verdict; a missing or different line means full.
- Code starts a short check only when the fix holds no merge commit, deletes no file, touches nothing on the always-review list, and changes only `*.md`, files under `test/`, or whole lines starting with `//`. Anything else starts a full round, whose task names the file that caused it.
- Never a short check, whatever the reviewer wrote, when the fix changes an `AGENTS.md`, a `CLAUDE.md` or a published `.md` (the project names its published paths in its delivery piece), or when it removes or loosens an existing test. A changed or removed line of an existing test counts as loosened; only added test lines pass. A test for each.
- For a missing test the short check makes the named mutation, sees the new test fail and restores the code, a security or money rule included (AR-D1006). For a stale text it searches the whole repository for the subject.
- `arthur merge` still asks for a PASS of exactly the tip it merges; a FAIL of either kind counts toward the limit of 4; the hand-back and the spawn check use the same function.
- The tests named in the plan's "How to test", Reviews, are there.
- After the merge the next 20 FAILs are listed with their label and what the check found.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/delivery/`: the files the plan lists for T3, `fix-diff.ts` new, and an option in `delivery.project()` for the published paths.
- `test/structure.test.ts`: `delivery` to 2750, as the plan expects.

Out:
- The verdict words, the merge rules, CI, and what a full review does.

## Decisions

- 2026-12-30: Source: T3 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-30: The owner (AR-D1010): "A short check is not allowed when the fix changes AGENTS.md, CLAUDE.md or a .md file that is published to users, or when it removes or loosens an existing test. Those get a full round."
- 2026-12-30: A missing test for a security or money rule, where the code itself is right, gets the short check too, which must see the new test fail (AR-D1006).
- 2026-12-31: Ticket approved by the owner: AR0910, a short check of a fix that only a test or a text was missing, budget $16.60; the owner: "AR-D1013 1" (AR-D1013)
- 2026-12-31: Published .md files of Arthur: README.md and docs/; a fix in a command help page may get the short check; the owner: "AR-D1024 1" (AR-D1024)
- 2027-01-01: Delivery's line budget goes from 2666 to 2800, not the plan's 2750: the branch counts 2788 lines; the plan had marked 2750 as an estimate to measure (coordinator).
- 2027-01-01: Merge AR0910 (a short check of a small fix after a failed review) into main; right after it set published: README.md and docs/** for Arthur, CHANGELOG.md and marketing/posts/** for the other project he named; the owner: "AR-D1045 1 Right after the merge, set `published` in the config, so my condition from AR0903 holds" (AR-D1045)
