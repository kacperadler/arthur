# AR0814 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. An omp the owner starts with --continue in Arthur's folder can take a session's conversation

- Kind: fix
- Found by: 2026-12-28-worker-eef6d94c (worker), 2026-12-28
- Where: `packages/orchestration/src/coordinator.ts:139`
- What: every session still writes its terminal's file in `~/.omp/agent/terminal-sessions/`, naming the folder `arthur run` runs in and its own conversation. An `omp --continue` without `--session-dir`, run in that folder on a terminal of the same number, goes on with that conversation while its session writes to it too. Seen with omp 18.18.7 in a temporary `PI_CODING_AGENT_DIR`: a terminal file naming a conversation in another folder, with the same cwd, won over the cwd's own conversation. Arthur's own starts are not affected: each passes `--session-dir` (the wrapper for jobs, the supervisor for every session).
- Suggestion: say in `docs/setup.md` to run `omp --continue` in Arthur's folder only with a `--session-dir` of one's own, or plain `omp`. Stays out: writing or removing omp's terminal files.
- Status: deferred (client summary)
