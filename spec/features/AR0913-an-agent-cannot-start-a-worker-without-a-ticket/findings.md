# AR0913 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. An agent can start a worker on no ticket through a schedule entry

- Kind: security
- Found by: 2027-01-01-worker-03ea2a74 (worker), 2027-01-01
- Where: `packages/schedule/src/schedule-command.ts:104`, `packages/schedule/src/sweep.ts:92`
- What: `arthur schedule add fix 2027-01-02T09:00 --task 'Fix the cart.'` run in an agent's session writes an entry whose kind is `worker` by default. `add` checks neither its kind nor its ticket, and the entry does not hold who added it. `arthur run`'s sweep then spawns it, in a process of no agent's session, so AR0913's refusal does not see it. Read in the code, not run.
- Suggestion: `arthur schedule add` refuses a job entry of kind `worker` on no ticket when the plugins answer `actor` with a session, in the words of orchestration's refusal. The config's entries and the owner's own terminal stay as they are. The file an agent edits by hand stays out: that is a way around, not a slip.
- Status: deferred (client summary)
