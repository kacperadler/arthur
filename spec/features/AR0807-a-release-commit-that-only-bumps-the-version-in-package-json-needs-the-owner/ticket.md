# AR0807 - A release commit that only bumps the version in package.json needs the owner take-main before the next merge

```json
{
  "id": "AR0807",
  "title": "A release commit that only bumps the version in package.json needs the owner take-main before the next merge",
  "date": "2026-12-17"
}
```

## Description

A project whose release script commits the version bump straight to main (`chore(release): vX.Y.Z`, `package.json`'s `"version"` and the changelog) blocks every later `arthur merge` until the owner answers a take-main question. One project has needed 24 such decisions since 2026-11-26, each answered "take main as it is". After this ticket, a commit on main's first-parent line whose only change outside the files already exempt is the `"version"` value of a `package.json` no longer counts as code reaching main around `arthur merge`.

## Goal

Keep the guard of AR0361/AR0441 (only `arthur merge` puts code on main) and stop asking the owner about a version bump he made himself. Evidence:
- `packages/delivery/src/merge-command.ts:124`: a stray is any first-parent commit since the last merge that changes a file outside `spec/`, `CHANGELOG.md` and `*.md`; `package.json` is not exempt, so a version bump refuses with `main has 1 commits since its last merge that change code (...)`, `:127`.
- `arthur decisions --project <that project> --kind merge 'main as it is'` lists 24 take-main decisions, from 2026-11-26 to 2026-12-17, each on a `chore(release)` commit.

- Kind: fix

## Done means

- A first-parent commit since the last merge whose diff against its first parent, outside `spec/`, `CHANGELOG.md` and `*.md`, changes only the `"version"` string of one or more `package.json` files (nothing else in those files, no other file) is not a stray: the merge goes in without `arthur take-main`. A test in delivery's merge tests, with a real Git repository, fails before the change and passes after.
- Still a stray, each with a test: a `package.json` change to anything besides `"version"` (a dependency, a script), a version bump together with any other code file, a `package.json` that does not parse, a `package-lock.json` or other lock file change.
- `docs/` for `arthur merge` (its refusals) and `arthur take-main` say a version-only commit passes.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/delivery/src/merge-command.ts`: the stray check skips a version-only commit.
- `packages/delivery/test/`: the merge test file that covers strays.
- `packages/delivery/docs/commands/merge.md`, `packages/delivery/docs/commands/take-main.md`: the exemption.

Out:
- Changing a project's own release script, or Arthur running releases: a project's matter.
- Any other kind of commit made on main by hand: still the owner's take-main.

## Decisions

- 2026-12-17: Source: a project agent's report of its release commits refused by the stray check, confirmed by the coordinator in `merge-command.ts:124` and the decision log.
- 2026-12-17: AR0807 approved: a main commit that changes only the version in package.json is not counted as code around arthur merge; budget $10.48; the owner: "AR-D861 1" (AR-D861)
- 2026-12-17: Line budget raise: delivery 2558 -> 2592 (+34) in `test/structure.test.ts`, for the new `strays.ts`; `merge-command.ts` stays yellow (217 -> 218 counted lines, one import).
- 2026-12-18: Line budgets as merged with main after AR0788: delivery main 2610 -> 2651 (+41 for strays.ts, the release-commit exemption and its checks); core main 7721 -> 7721 (no change).
- 2026-12-18: Merge AR0807; the owner: "AR-D868: merge" (AR-D868)
