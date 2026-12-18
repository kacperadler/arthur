# AR0799 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. `disk.reclaim` runs before the alert with no time limit

- Kind: fix
- Found by: 2026-12-17-review-d55abc14 (review), 2026-12-17
- Where: `packages/resources/src/disk-watch.ts:116`
- What: A reclaim of a million file slots, which the code's own comment says takes minutes, holds the alert back for that long. The plan sets this order and the earlier review left it as a note; it is noted again because the ticket has no `findings.md`.
- Status: deferred (client summary)

## F2. A phone command does not run while the event log cannot be written, and the owner is not told

- Kind: fix
- Found by: 2026-12-16-worker-98853571 (worker), 2026-12-16
- Where: `packages/core/src/plugin-host.ts:110`
- What: `host.commands.route` emits `phone-command` before it runs the command, and that emit throws when the log cannot be appended (ENOSPC on `events.jsonl`). The command never runs, and the only trace is a stderr line, `discord bot <name>: message <id> is not read: ENOSPC: no space left on device, write`; since discord marks a command heard before it runs, it is not read again either. On 2026-12-16 the log could still be appended (only inodes were full), so `/restart` and `/silent` ran; with a disk full by bytes, the owner's phone commands, his way to look without SSH, would all fail with no answer. Reproduced with a throwaway test on the discord fake host: `/jobs` sent while `events.jsonl` is a symlink to `/dev/full` ran 0 times, Discord took 0 messages, and that stderr line was the only output.
- Suggestion: in `route`, a `phone-command` that cannot be logged is one stderr line and the command still runs (its reply then goes over the channel's own fallback, as discord's does since T1); or the channel tells the owner that the command did not run. Telegram's same path stays as the plan leaves Telegram.
- Status: ticket AR0808

## F3. A handler that throws a value with no prototype makes `emit` throw and skips the handlers after it

- Kind: fix
- Found by: 2026-12-16-worker-98853571 (worker), 2026-12-16
- Where: `packages/core/src/events.ts:141`
- What: `deliver`'s failure line turns the thrown value into text with `String(error)`, which throws `TypeError: Cannot convert object to primitive value` for `Object.create(null)`. That throw leaves `drain`: the subscribers after that handler never get the event, and the emitter gets the TypeError. Since T1, `drain`'s try/finally still lets the next emit deliver (`packages/core/test/events.test.ts`, "whatever stops a delivery, the next emit delivers again", throws exactly that value). A rejected promise with such a value throws in its `.catch`, an unhandled rejection.
- Suggestion: a failure line that cannot fail (`util.inspect(error)` in place of `String(error)`). That test then needs another way to stop a delivery, or the try/finally stays as an equivalent mutant.
- Status: open
