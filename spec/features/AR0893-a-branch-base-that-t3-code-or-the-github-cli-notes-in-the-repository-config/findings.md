# AR0893 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The worktree guard refuses `git config` in a job's own scratch repository as a write into the main checkout

- Kind: ux
- Found by: 2026-12-29-worker-bf155f77 (worker), 2026-12-29
- Where: `packages/core/src/bash-refusal.ts:134`
- What: in a job, after `git init -q -b main tmp-goal/shop` in its own worktree, `git -C tmp-goal/shop config branch.x.gh-merge-base main` is refused with `this call writes into the main checkout (git config branch.x.gh-merge-base)`, though it writes only `tmp-goal/shop/.git/config`. The line refuses every `git config` write without `--worktree` or `--file`, whatever repository `-C` names. `git config --file tmp-goal/shop/.git/config <key> <value>` writes the same file and passes, but the refusal does not say so.
- Suggestion: name the `--file <repository>/.git/config` form in the refusal of a call with `-C`. Judging the repository `-C` names stays out: it needs Git's own lookup, and a wrong answer there lets a job write the shared config.
- Status: deferred (client summary)
