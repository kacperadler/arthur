# AR0811 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A continue whose spend throws leaves its job `working` with no wrapper

- Kind: fix
- Found by: 2026-12-18-worker-b949669b (worker), 2026-12-18
- Where: `packages/core/src/job-control.ts:138`
- What: since AR0811 a continue runs the checks' returned functions right after `moveJob(... ["working", ""])`. One that throws (orchestration's spend when `used/<id>` appeared after its check, another process having taken the decision meanwhile) rejects the continue after the record's `budget`, caps, `continue` and `mcp` were written and its state moved to `working`; no wrapper starts, `continuing` is released, and the job stays `working` until two sweeps end it `failed: process gone` (`job-records.ts:99-107`). Before AR0811 such a throw refused the continue with the record untouched. A spawn handles the same throw by removing its worktree and record (`jobs.ts:159-163`). Seen with a throwaway test on the core's runner: a check returning `() => { throw new Error("used already") }` for a continue gave `plugin orchestration: beforeSpawn failed: used already` and left `state` `working`.
- Suggestion: on a throw from `spend` in `continueJob`, move the job back to the state and reason it had (`now`) and restore what the continue wrote, or end it `failed: <message>` with `job-ended` as a launch that fails does; pin it with a continue test whose returned function throws. Several spends where a later one throws stay AR0786 F1.
- Status: fixed in b4059180
