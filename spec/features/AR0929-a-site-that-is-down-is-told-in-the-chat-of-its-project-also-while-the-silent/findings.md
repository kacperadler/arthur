# AR0929 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision does not say that a site down is told in its project's chat and in silent mode

- Kind: docs
- Found by: 2027-01-01-worker-fb386f01 (worker), 2027-01-01
- Where: `spec/vision.md:80`, `spec/vision.md:86`, `spec/vision.md:181`
- What: lines 80 and 181 list what the owner hears while the silent mode is on (the end of the work, its stop condition met, a decision, the answer to his message); since this ticket he also hears that a site is down or back. Line 86, the uptime row, does not say where its notices go. The vision is the owner's text, so this branch leaves it.
- Suggestion: add "a site of a project down or back" to the lists of lines 80 and 181, and "in the chat of the project's own agent when it has one" to line 86.
- Status: deferred (client summary)

## F2. With a second channel plugin on, a site's notice also lands in that channel's main place

- Kind: ux
- Found by: 2027-01-01-worker-fb386f01 (worker), 2027-01-01
- Where: `packages/telegram/src/telegram.ts:66`, `packages/discord/src/discord.ts:96`
- What: a channel plugin sends a notice whose `channel` is another plugin's to its own main place, as it does with every notice of a project agent's chat (`docs/plugin-api.md`, the `notice` row; F2 of AR0907 is the same for a tell). So with Telegram and Discord both on, a site's notice for a Discord chat is also sent to Telegram's main chat. Read in the code, not run; with one channel on it goes to the project's chat alone. Both channel packages are out of this ticket's Scope.
- Suggestion: the owner decides whether a notice that names a channel is sent by that channel alone; then the two lines above skip a notice whose `channel` is another plugin's that is loaded. What stays out: a notice that names no channel.
- Status: deferred (client summary)
