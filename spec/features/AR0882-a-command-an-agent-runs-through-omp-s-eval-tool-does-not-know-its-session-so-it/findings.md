# AR0882 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The eval kernel also lacks ARTHUR_JOB and ARTHUR_EVAL, which other refusals read

- Kind: security
- Found by: 2026-12-28-worker-5c7c4809 (worker), 2026-12-28
- Where: `packages/core/src/inside-job.ts:15`, `packages/core/src/cli.ts:19`
- What: AR0882's measurement found no `ARTHUR_` variable in omp's eval kernel. A job run without a systemd scope (macOS, a container) is known by `ARTHUR_JOB` alone (`insideJob` returns it, else undefined), so by the code an `arthur` command such a job's agent starts from eval passes as a terminal's: commands without `inJob` run. An `arthur eval` session is refused by `ARTHUR_EVAL` alone, so the real CLI started there from eval code would act. Read from the code, not tried. A job in a systemd scope is still known by its cgroup.
- Suggestion: tell both from the process tree as AR0882 tells a session (the job's wrapper pid and start time in its record, the eval's run); a boundary against an agent that hides stays AR0667's sandbox.
- Status: deferred (client summary)
