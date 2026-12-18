# AR0807 - Review 2

- Job: 2026-12-18-review-862e618b
- Branch: arthur/2026-12-17-worker-1a5bd374
- Commit reviewed: 53608ab844c019d90f7383de1280d561107645fe
- Verdict: PASS

## Final message

## Findings

None block the merge. Two things the owner asked for are not covered here: I did not run `npm test` or `npm run mutate`, because you said to run single test files only.

- **`bumped()` keeps both checks, as asked.** It exempts a `package.json` only when four things hold:
  - Both texts parse and both versions are strings that differ.
  - `{...old, version: next.version}` stringifies the same as `next`, so key order counts too.
  - The new text is the old text with exactly one `"<old>"` literal swapped for `"<new>"`.
  - Every changed path outside `spec/`, `CHANGELOG.md` and `*.md` is named `package.json`.
- **What stays code, checked against the code and the tests:**
  - A reformat, a duplicate key that JSON.parse drops, a dependency or script change, a moved key, a non-string version before or after, a version added, a new or deleted `package.json` (the `cat-file` fails, so its text is empty and does not parse).
  - A text that does not parse, or a mode change with no bump.
  - A `package-lock.json` bump, `bun.lock`, or any other file beside the bump.
  - A key renamed into a second `"version"`: the JSON compare catches it (`strays.test.ts:39`).
  - Failed calls fall to "code": merge-command's `git` is `spawnSync`, so a root commit's missing `^1` gives no paths, and a gitlink or deleted file gives empty text.
- **Swapping a literal somewhere else is no bypass.** Any swap that is not the version's changes a parsed value, which the JSON compare catches. Swapping a dropped duplicate leaves the version unchanged, which also refuses.
- **`merge-command.ts`** (on the always-review list): the one inline `git log` became `codeCommits(git, range)`, with the same range and pathspec, and the comment points to `strays.ts`. It is yellow at 218 lines (217 at base, already yellow); a 2026-12-17 Decision says why.
- **Merge of main (`f0e11c11`):** the second parent is the base `8255e266`. `git diff f0e11c11^2 f0e11c11` shows only the 7 files of this ticket, so nothing of AR0788 is lost. Delivery's budget is 2651 in `test/structure.test.ts`, matching the 2026-12-18 Decision, and the structure test passes.
- **F1** (a symlink or mode change beside a bump) is filed in `findings.md`, Status open, not fixed here, as you said.
- **Docs:** `merge.md:25` and `take-main.md:5` match what the code checks. Other mentions of the stray refusal (`merge.md:88`, `projects/docs/commands/init.md:40`, `onboarding-ended.md:8`) only quote the refusal text, which did not change.
- **Worker's mutate survivors:** both are equivalent. `:(exclude)*.md` already covers `CHANGELOG.md`, and an empty `catch` also returns `undefined`.

## Notes
- (minor) packages/delivery/src/strays.ts:1: new file outside the Scope's In list. The 2026-12-17 budget Decision and the worker's message give the reason.

## Checks (on 53608ab8)
- `npm run check`: tsc, no errors.
- `node --import @arthur/core/testing --test packages/delivery/test/strays.test.ts packages/delivery/test/merge-main.test.ts test/structure.test.ts`: 33 tests, 33 pass, 0 fail. Delivery's budget of 2651 holds.
- Mutations by hand on `strays.ts`, each run against `strays.test.ts` and `merge-main.test.ts`, each restored with `git checkout`. Every one was caught by at least one failing test:
  - `paths.length === 0 ||` removed
  - old-version typeof check removed
  - new-version typeof check removed
  - `old.version === next.version` removed
  - JSON compare disabled
  - text check made `return true`
  - `basename === "package.json"` made `true`
  - loop step `at + 1` (2 failed; the others 1 each)
  - `"."` dropped from the pathspec
- `git status --short` after the mutations: clean.
- Not run, on your instruction: `npm test` (full suite) and `npm run mutate`.

PASS