# AR0838 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A Chatterbox run outlives its caller, with no time limit

- Kind: fix
- Found by: 2026-12-23-worker-be764015 (worker), 2026-12-23
- Where: `packages/speak/src/chatterbox.ts`, `chatterboxWav`; `packages/core/src/job-machine.ts`, `execute`
- What: `chatterbox.timeoutSeconds` is a timer in the process that calls `speak.say` (`execute`), and the scope's argv names no time limit of its own. When that process is killed (a shell's own timeout on `arthur reel voice`), the timer goes with it; [INFERENCE: not run] the python keeps running to its end, about 10 min a reel at 4 cores, and its WAV stays in `.arthur/speak/`.
- Suggestion: `-p RuntimeMaxSec=<timeoutSeconds>` on the scope (systemd.scope, 244 and later); AR0838's Done means fixes the argv, so it was left. Removing a WAV left so stays out.
- Budget: 1.5
- Status: deferred (client summary)

## F2. A mutation run can leave a file in the checkout, written by speak's fake piper

- Kind: test
- Found by: 2026-12-23-worker-be764015 (worker), 2026-12-23
- Where: `packages/speak/test/speak.test.ts:26`
- What: the fake `piper` writes to `args[args.indexOf("--output_file") + 1]`. A mutant of `say.ts` that loses `--output_file` makes that `args[0]`, so a file named `--model` is written in the worktree, untracked (seen after `npm run mutate -- --max 400`).
- Suggestion: resolve the path in the fake's own folder, as `chatterbox.test.ts` does; AR0838's Done means keeps the Piper tests unchanged, so it was left.
- Budget: 0.5
- Status: deferred (client summary)
