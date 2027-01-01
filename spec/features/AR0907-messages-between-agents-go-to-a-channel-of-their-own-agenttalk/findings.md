# AR0907 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision's option table does not name agentTalk

- Kind: docs
- Found by: 2027-01-01-worker-63b718c8 (worker), 2027-01-01
- Where: `spec/vision.md:39`
- What: the table under "The coordinator and its options" lists what of orchestration is configurable and ends with `morningReport`. The option `agentTalk` of this ticket is missing there. The vision is the owner's text, so this branch leaves it.
- Suggestion: one row, `agentTalk`: "A channel of its own for what agents write to each other, which the owner can mute."
- Status: deferred (client summary)

## F2. With Telegram on beside Discord, each tell also lands whole in Telegram's main chat, in silent mode too

- Kind: ux
- Found by: 2027-01-01-worker-63b718c8 (worker), 2027-01-01
- Where: `packages/telegram/src/telegram.ts:66`
- What: a tell is a `notice`, and a channel plugin sends a notice whose `channel` is another plugin's to its own main place. The approved plan names this (AR0901, Risks: "Telegram still shows tells in its main chat, now uncut"). What it does not name: `coordinator.silent` is asked with the notice alone, not by which channel, so a tell that silent mode lets through for the agents' channel is let through for Telegram's main chat as well. Read in the code, not run; it matters only with both channels on. Both channel packages are out of this ticket's Scope.
- Suggestion: a channel plugin drops a notice that holds `agentTalk` when its `channel` is another plugin's, in `packages/telegram/src/telegram.ts` and `packages/discord/src/discord.ts`. Every other notice stays as it is.
- Status: deferred (client summary)

## F3. In the agents' channel a reply does not say whose it is when agents share one bot

- Kind: ux
- Found by: 2027-01-01-worker-63b718c8 (worker), 2027-01-01
- Where: `packages/orchestration/src/inbox.ts:182`
- What: a tell starts with `<from> to <to>:`, a reply is the agent's text alone, told apart only by the bot that posts it. With one bot per agent (T3 of the AR0901 plan) that is enough; with agents on one bot, the replies of all of them look the same there.
- Suggestion: start a reply in that channel with its session's name, as a tell does. Replies in the owner's channels stay as they are.
- Status: deferred (client summary)
