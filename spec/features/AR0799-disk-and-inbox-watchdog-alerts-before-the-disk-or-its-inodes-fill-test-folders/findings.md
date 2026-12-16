# AR0799 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A phone command does not run while the event log cannot be written, and the owner is not told

- Kind: fix
- Found by: 2026-12-16-worker-98853571 (worker), 2026-12-16
- Where: `packages/core/src/plugin-host.ts:110`
- What: `host.commands.route` emits `phone-command` before it runs the command, and that emit throws when the log cannot be appended (ENOSPC on `events.jsonl`). The command never runs, and the only trace is a stderr line, `discord bot <name>: message <id> is not read: ENOSPC: no space left on device, write`; since discord marks a command heard before it runs, it is not read again either. On 2026-12-16 the log could still be appended (only inodes were full), so `/restart` and `/silent` ran; with a disk full by bytes, the owner's phone commands, his way to look without SSH, would all fail with no answer. Reproduced with a throwaway test on the discord fake host: `/jobs` sent while `events.jsonl` is a symlink to `/dev/full` ran 0 times, Discord took 0 messages, and that stderr line was the only output.
- Suggestion: in `route`, a `phone-command` that cannot be logged is one stderr line and the command still runs (its reply then goes over the channel's own fallback, as discord's does since T1); or the channel tells the owner that the command did not run. Telegram's same path stays as the plan leaves Telegram.
- Status: open
