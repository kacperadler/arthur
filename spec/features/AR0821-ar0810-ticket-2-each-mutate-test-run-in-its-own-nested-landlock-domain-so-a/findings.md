# AR0821 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. any failure of the scope script other than the exit-125 path still counts every mutant as caught

- Kind: fix
- Found by: 2026-12-18-review-0edb81fa (review), 2026-12-18
- Where: `test/mutate.ts:24-37`
- What: I replaced `import ctypes` with a module that does not exist, and the first new test's run printed `mutate: 2 mutants, 2 caught, 0 survived` with exit 0, without running a single test. So the comment's "a run never goes on unscoped nor counts as caught" is only half true. On Linux, a `python3` without `ctypes` would make mutate report no survivors without saying anything. A job's sandboxed host always has `ctypes`, since the core's sandbox needs it, so only unsandboxed runs are at risk. A `try`/`except` around everything up to `os.execv` that exits 125 would close this.
- Status: deferred (client summary)

## F2. the new domain scopes signals only, as the ticket asks

- Kind: fix
- Found by: 2026-12-18-review-0edb81fa (review), 2026-12-18
- Where: `test/mutate.ts:24`
- What: A mutant can still reach other processes through path Unix sockets (tmux, the systemd user bus).
- Status: deferred (client summary)
