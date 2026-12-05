# AR0760 - Review 1

- Job: 2026-12-05-review-c0fe4d81
- Branch: arthur/2026-12-05-worker-33811750
- Commit reviewed: 7a01fcb8fffd692581ed399a37bfcec677b4dd35
- Verdict: PASS

## Final message

PASS

The branch does what the ticket asks. A job now gets the folder `<home>/projects` instead of the three files, so a list the projects plugin renames over the old one can be read again during the run. Nothing else in the home is shown. The new test fails on the base code, all three hand mutations are caught, and check, test and mutate pass on `7a01fcb8`. I found nothing that blocks the merge.

**Scope and what the job can now read**
- `packages/core/src/job-sandbox.ts:116`: the list of shown paths swaps the three list files for `join(home, "projects")` and leaves the other entries alone: records, the docker folder and the extension folders. That meets the ticket's second "Done means" point.
- The projects plugin writes only these into `<home>/projects`: `checkouts`, `folders` and `prefixes` (by temp file and rename, `projects.ts:54`), and the onboarding question counts in `onboarding/<id>/<run>` (`onboarding.ts:57`). None of these is a secret, and the ticket's Scope Out allows the onboarding counts. Clones can't land there, because `clone.ts:29-30` refuses a `reposDir` inside the home.
- No other plugin's folder or secrets file is shown. The grant covers only `<home>/projects`, and the home stays hidden as a whole. The new test shows an entry made next to that folder (`<home>/later`) is still denied.
- If `<home>/projects` were a symlink, the shown path would be skipped, because it is opened with `O_NOFOLLOW`. The job gets less access in that case, not more.
- The docs now match the change: `spawn.md:131`, `docs/deploy.md:39` and `projects.md:57`. A search finds no outdated mention of the three shown files. `docs/plugin-api.md:130` is an AR0590 changelog entry and still correct, and `test/job-home.test.ts:11` ("the projects plugin's lists") is still true.
- `job-sandbox.ts` went from 216 to 215 counted lines. It was already yellow, so the branch moves it into no new zone.

**The new test fails on the base code**
I put back `job-sandbox.ts` from `c8a5d035` and ran the AR0760 tests: 0 pass, 2 fail. The real-sandbox test got `cat: …/home/projects/prefixes: Permission denied` and the same error for `checkouts`, which is the ticket's EACCES. The `hidden()` unit test also failed. I restored the file and `git status` was clean.

**Hand mutations of `hidden()`**
Each run covered `packages/core/test/sandbox.test.ts` and `test/job-home.test.ts`, and I restored the file after each.

| Mutation | Result | Tests that fail |
|---|---|---|
| Remove `join(home, "projects")` | 12 fail | the 3 `hidden()` unit tests (one has 6 subtests); AR0593/AR0749 "every project's prefix" (real sandbox); the new AR0760 test; AR0590/AR0687 in `job-home.test.ts` |
| Widen it to `home` | 12 fail | the same set; the AR0760 test fails because `later` becomes readable |
| Show only `projects/prefixes` (the file) | 12 fail | the same set; the AR0760 test fails with `Permission denied` on the renamed `prefixes` and on the new `checkouts` |

## Notes
- (minor) packages/core/src/job-sandbox.ts:116: the grant on `<home>/projects` covers everything beneath it. If someone put a project folder from `projects.folders` under `<home>/projects/`, other projects' jobs could now read its `project.config.ts`, which the sandbox used to hide. Nothing refuses that layout today (only `reposDir` is checked to be outside the home), but it is an unlikely setup.

## Checks run (all on 7a01fcb8)
- `node --import @arthur/core/testing --test --test-name-pattern="AR0760|hidden" packages/core/test/sandbox.test.ts`: 13 pass, 0 fail, 0 skipped, so the real sandbox ran.
- The same AR0760 tests with `job-sandbox.ts` from `c8a5d035`: 0 pass, 2 fail (`Permission denied`), then restored.
- 3 hand mutations, `sandbox.test.ts` and `test/job-home.test.ts` each time: 40 tests, 12 fail, 4 skipped for each mutation; restored with `git checkout --`.
- `npm run mutate`: 6 mutants, 6 caught, 0 survived.
- `npm run check`: tsc clean.
- `npm test`: 1984 tests, 1919 pass, 0 fail, 0 cancelled, 65 skipped.
- Counted lines of `job-sandbox.ts`, base against tip: 216 and 215.
- `git status --short` after the checks: clean.

PASS