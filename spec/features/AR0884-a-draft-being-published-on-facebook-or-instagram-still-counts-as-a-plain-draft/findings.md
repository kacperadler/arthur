# AR0884 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A lock left by a killed process counts as held while an unrelated process has its pid

- Kind: fix
- Found by: 2026-12-29-worker-0c2c2b31 (worker), 2026-12-29
- Where: `packages/core/src/lock.ts` (`holder`, `alive`)
- What: a lock file names its holder's pid and boot, and `alive` asks only whether a process of that pid exists. A holder killed in this boot whose pid another program then gets counts as live for as long as that program runs (read from the code, not reproduced; pids come round soonest in a container, [INFERENCE]). For a draft (`send.lock`, AR0884) it errs on the safe side: the draft stays `publishing`, every command on it is refused and nothing is posted twice, until that program or the boot ends. `merge.lock`, `continuing` and `run.pid` go through the same function.
- Suggestion: write the holder's start time beside its pid (`/proc/<pid>/stat` field 22 on Linux, `ps -o lstart=` elsewhere) and count a live pid with another start time as dead. A lock written without it keeps today's rule. No change to the callers.
- Status: deferred (client summary)
