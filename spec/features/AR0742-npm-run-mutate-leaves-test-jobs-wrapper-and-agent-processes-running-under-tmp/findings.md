# AR0742 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A mutant of any code that signals processes runs on the host and can kill every process of the user

- Kind: security
- Found by: 2026-12-17-worker-462b90f4 (worker), 2026-12-17
- Where: `test/mutate.ts:252` (`passes`: the test run is a plain child process of the user)
- What: on 2026-12-17 at 21:31 `npm run mutate` on this branch's first tip (67997ac8) wrote a mutant of the new `stopLeft` whose pid filter lost its second operand (`if (pid === process.pid) continue;`), and its test run SIGKILLed every pid in `/proc`, the user's systemd manager and every job included. This branch's `stopLeft` now holds the match and the kill on one line with no negation, so no single mutant widens it (checked by every mutant `lineMutants` makes of it, run with `process.kill` stubbed in `unshare -Upf`). But the same holds for every other branch: a mutant of any `process.kill`, `kill -9`, `rm -rf` or `systemctl stop` path, in mutate.ts or in a package, runs unconfined. `unshare -pfr --mount-proc` cannot run inside a job's sandbox (`cannot open /proc/self/uid_map: Permission denied`; `-m` gives `cannot change root filesystem propagation: Operation not permitted`), so mutate cannot simply put each test run in its own pid namespace there.
- Suggestion: run each mutant's test run in a pid namespace of its own with its own `/proc` where the host allows it (the job sandbox would have to allow the uid map and a proc mount for the test run), so a mutant that signals every pid reaches only the run's own processes; until then, a refusal in mutate of a mutant on a line that holds `process.kill(`/`kill(` with a pid that is not a test run's group, or a review rule that such a line's guard and kill share one line. Out: the line-level safety of `stopLeft` itself, which this branch holds.
- Status: deferred (client summary)

## F2. The sweep of a test run's TMPDIR misses a process forked between its `/proc` scan and its kills

- Kind: fix
- Found by: 2026-12-17-worker-462b90f4 (worker), 2026-12-17
- Where: `test/mutate.ts:297` (`stopLeft`)
- What: `stopLeft` reads `/proc` once, then SIGKILLs each process there that works in the TMPDIR or names it. A process one of them forks after the read (a test job's wrapper starting its agent at that moment) is not in the list and runs on. A repeat pass while the last one killed any closed it, but its removal survived `npm run mutate` (`survived: test/mutate.ts:303: if (killed) stopLeft(folder); => (deleted)`, on e6a4f81c) and no deterministic test opens the window, so this branch keeps one pass, as the kit's own exit sweep (`packages/core/src/testing.ts:34`) does. [INFERENCE] The window is the time one scan takes, a few milliseconds.
- Suggestion: SIGSTOP every matching process in one pass and SIGKILL them in a second, so a stopped process forks nothing in between; or, with F1's pid namespace, kill the namespace's init and let the kernel take the rest. A test for it needs a way to fork into the window on demand.
- Status: deferred (client summary)

## F3. adds to F1 (`stopLeft` is safe only against mutate's current mutation types)

- Kind: fix
- Found by: 2026-12-17-review-7389c798 (review), 2026-12-17
- Where: `test/mutate.ts:300`
- What: `lineMutants` never empties a string or template literal and never negates a condition. A single hand edit like `` `${folder}/` `` → `"/"`, or `if (!(…))`, would SIGKILL every process of the user. The outsider check would catch it only after the damage. If either mutation type is ever added to `lineMutants`, the 21:31 kill can happen again.
- Status: deferred (client summary)
