# AR0768 - Review 1

- Job: 2026-12-12-review-737a3423
- Branch: arthur/2026-12-12-worker-d638d7b6
- Commit reviewed: 30165fd8baf3f4866578173502dcc0f25a83e3b5
- Verdict: PASS

## Final message

No findings block the merge. The branch does what AR0768 asks. `candidate` now returns `a plan question always goes to the owner (AR-D603): no class answers it` for a plan shape, and it checks this first, so the line wins even when an approved class names every ask. The doc page's `Candidate:` list names it first too.

- **Test:** the new test in `packages/manage/test/repeats.test.ts` fails on 3 plan asks without the check and passes with it. It also covers the class-less case (no `--kind plan` line), the case where an approved plan class names all 3 asks, and a merge shape of the same size, which still gets its `arthur decision class propose ... --kind merge` line.
- **Where the ticket's comment went:** the ticket's After puts a "why" comment inside `candidate`, but the worker folded it into the doc comment above (157 characters, so it counts as one line). The worker's reason holds: with both lines, `packages/manage` would go over its line budget, and raising it means editing `test/structure.test.ts`, which the Scope's Out rules out. `repeats.ts` is 157 lines, well inside green.
- **The mutant that survived:** `list[0]` → `list[1]` at `packages/manage/src/repeats.ts:131` changes nothing a test could see. Shapes are grouped by a key that starts with `${ask.kind}:` (line 93), and a shape needs at least `REPEATED` (3) asks (line 94). So `list[1]` always exists and has the same kind as `list[0]`.
- **Docs elsewhere:** `packages/manage/roles/retro.md:20` and `packages/manage/criteria/retro.md:14` still send a shape where no class fits to a code default. They are roles and criteria, which the Scope's Out keeps off this branch, and the worker already filed them as F1.
- **The worker's claims:** test counts, the mutate result and the files changed all match what I ran and saw.

## Notes
- (minor) `.agents/arthur/criteria/retro.md:14`: this copy of the retro criteria has the same code-default line F1 names in `packages/manage/criteria/retro.md:14`, but F1 does not list it. Whoever fixes F1 should change both copies.

## Checks (on `30165fd8`)
- **`npm run check`:** tsc ran clean.
- **`node --import @arthur/core/testing --test packages/manage/test/repeats.test.ts test/structure.test.ts`:** 31 tests, 31 pass, 0 fail. A first run showed 1 failure because it overlapped with my hand mutation of the same file; rerun on the clean tree it passed.
- **Hand mutation** (plan check replaced by `if (false)`), repeats tests: 10 pass, 1 fail, the new test. I restored the file with `git checkout -- packages/manage/src/repeats.ts`, and `git status` is clean.
- **`npm test`:** 1999 tests, 1934 pass, 0 fail, 0 cancelled.
- **`npm run mutate`:** 5 mutants, 4 caught, 1 survived (the `list[1]` mutant above).

PASS