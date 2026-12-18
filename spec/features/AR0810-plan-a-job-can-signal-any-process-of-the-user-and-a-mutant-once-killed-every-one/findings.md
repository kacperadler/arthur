# AR0810 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. No line on the main host says a machine's kernel leaves its jobs' signals unscoped

- Kind: security
- Found by: 2026-12-18-worker-95f406f5 (worker), 2026-12-18
- Where: `packages/core/src/requirements.ts:124` (`core signals`), `packages/machines/src/machines.ts:143` (a machine's `online` line)
- What: `core signals` probes only the kernel `arthur doctor` runs on. A machine of the machines plugin below Linux 6.12 (Landlock ABI 6) runs its jobs with signals not scoped, so a job there can kill every process of that machine's user, and its `arthur machines` line (`online (<os> <arch>, arthur <version>)`) does not say so; only `arthur doctor` run on that machine would. The open question (a) of the plan keeps such a job starting, so nothing on the owner's side shows it.
- Suggestion: have the machines plugin's check, which already reaches the machine over SSH for its `online` report, also read the machine's Landlock ABI and add `(signals not scoped: Landlock ABI <n>)` to its line, as a non-critical note. Out: refusing a spawn there, which waits on the plan's open question.
