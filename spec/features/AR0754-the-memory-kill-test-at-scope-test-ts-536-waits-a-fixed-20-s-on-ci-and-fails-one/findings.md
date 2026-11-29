# AR0754 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. Real npm can die of the SIGTERM the fake-npm test sends, its script never signalled

- Kind: test
- Found by: 2026-11-29-worker-1850edc1 (worker), 2026-11-29
- Where: `packages/delivery/test/fake-npm.test.ts:48`
- What: a cause apart from the memory-kill test's: no memory cap is involved. With one `yes` busy loop on core 0, `taskset -c 0 node --import @arthur/core/testing --test packages/delivery/test/fake-npm.test.ts` failed on its 2nd run (npm 11.19.0, node v24.21.0): the real npm ended `signal: 'SIGTERM', status: null` after 10.6 s, its output `ready\n` without `caught\n`. So npm itself died of the SIGTERM the test sends once the script printed `ready`, and the script, never signalled, ran its full 10 s loop. Without the load, under `taskset -c 0` alone, 1 run in 70 failed a test of the file (which one was not kept).
- Suggestion: the test waits for a state that shows real npm forwards signals before it sends SIGTERM, or holds only the fake to that behaviour and the real npm to what it does once its handler is set; the fake npm and the merge code stay as they are.
- Status: deferred (client summary)

## F2. A second out-of-memory kill in a capless job's scope while it stops makes systemd SIGKILL the wrapper

- Kind: fix
- Found by: 2026-11-29-worker-1850edc1 (worker), 2026-11-29
- Where: `packages/core/src/job-scope.ts:130`
- What: a scope without `OOMPolicy=continue` (a job with no memory cap of its own or of its ticket) is stopped by systemd at its first `oom_kill`: SIGTERM to each process, which the wrapper takes as the kill (AR0740). systemd v255's `src/core/scope.c:628-630` (`scope_notify_cgroup_oom_event`) turns a further `oom_kill` while the scope is in `stop-sigterm` into `SCOPE_STOP_SIGKILL`: the wrapper is killed with the rest, writes no `state`, and the job never ends. Whether this is what failed AR0754's CI runs is not shown: the test that would show it needs a user manager, which a job cannot reach.
- Suggestion: `OOMPolicy=continue` on every job's scope from systemd 253 on, caps or not: the wrapper's own sample of the scope's `memory.events`, every second, already ends the job `limit: memory` at a kill; systemd before 253 keeps the SIGTERM path.
- Status: deferred (client summary)

## F3. the test still fails on CI if F2 is the cause

- Kind: fix
- Found by: 2026-11-29-review-e5704b90 (review), 2026-11-29
- Where: `packages/core/test/scope.test.ts:555-557`
- What: The waits now total up to 60 s instead of 20 s and the failure names what held, but systemd SIGKILLing the wrapper would still end in "waited 20 s for <id>'s end". This ticket's change gives a diagnosis, not the fix the ticket asks for ("CI on main fails only for a real fault"). The ticket's "cause named, with evidence" point is unmet; the worker says so and leaves it to F2.
- Status: deferred (client summary)
