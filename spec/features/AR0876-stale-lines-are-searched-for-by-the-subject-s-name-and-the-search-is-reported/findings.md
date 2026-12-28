# AR0876 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The stale-line search fails on an option name and misreads brackets

- Kind: chore
- Found by: 2026-12-27-worker-735bce2e (worker), 2026-12-26
- Where: `.agents/arthur/criteria/verify.md:8`
- What: step 4 says `git grep -n '<its name>' -- '*.md' '*.ts' '*.mmd'`. With an option's name, `git grep -n '--budget' -- '*.md' '*.ts' '*.mmd'` exits 129 with "error: unknown option `budget'". A name with regex characters is read as a pattern: `git grep -c '[Arthur]' -- packages/orchestration/roles/coordinator.md` prints 79, with `-F` it prints 3. The text is the ticket's After, so this branch keeps it.
- Suggestion: `git grep -nF -e '<its name>' -- '*.md' '*.ts' '*.mmd'` in step 4; the rest of the step stays.
- Status: fixed in ebefb5d6

## F2. The reviewer's stale-line search now skips some file types

- Kind: fix
- Found by: 2026-12-28-review-1212844a (review), 2026-12-28
- Where: `.agents/arthur/criteria/review.md:18`
- What: The old text named no file types. Step 4's command covers only `*.md`, `*.ts` and `*.mmd`, so it misses comments in `.github/workflows/*.yml`, `packages/core/src/job-omp.yml`, `.githooks/commit-msg` and `site/src/components/MarkdownContent.astro`. The file list is the ticket's own text, so the branch is right to keep it.
- Status: deferred (client summary)
