# AR0909 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A replayed reviewer can still read the known findings in main's other files

- Kind: test
- Found by: 2026-12-31-worker-0e0781a0 (worker), 2026-12-31
- Where: `packages/develop/src/review-replay.ts:39`
- What: a replay's checkout shares its Git objects with main, as every job's does. The leak check sees the ticket's later reviews, its outcome and the commits that filed them. It does not see the other places main names the same findings: AR0903's plan ("The last 34 FAILs"), `packages/develop/src/replay-set.ts` and its doc page. A reviewer that runs `git grep AR0792 main` and prints one of those lines still counts. So does one that an earlier call moved into the ticket's folder and that then prints only a verdict, neither the call nor its result naming the ticket (`git grep Verdict main -- .`: `main:review-1.md:- Verdict: FAIL`). No run has done so; the old checkout itself holds none of these files.
- Suggestion: give a replay a repository that ends at its commit and the main of that day (a clone with those two refs alone), so nothing later can be read. The leak check then only confirms it. The job runner's worktree is one of the project's repository, so this needs a step of the core's; out: any change of real reviews.
- Status: deferred (client summary)

## F2. a replay's `npm run mutate` runs as a worker's, not a review's

- Kind: fix
- Found by: 2026-12-31-review-1806c161 (review), 2027-01-01
- Where: `test/mutate.ts:118`
- What: The pattern `-review-[0-9a-f]+$` does not match an id like `...-review-replay-1a2b3c4d`, so the reviewer tries the first mutants where a real review tries the next ones. Of the ten commits only AR0885's `16ae02c` holds that rule. Review 1 noted it, and it is not in `findings.md`.
- Status: deferred (client summary)
