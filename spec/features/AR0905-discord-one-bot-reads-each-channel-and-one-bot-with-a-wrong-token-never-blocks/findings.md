# AR0905 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. On Telegram one bot's waiting message still holds every bot's

- Kind: fix
- Found by: 2026-12-31-worker-7bfc6d4c (worker), 2026-12-31
- Where: `packages/telegram/src/outbox.ts:100`
- What: telegram's outbox is one queue for all its bots: a slice that waits (`return false`) stops the drain, so a bot whose sends keep failing (a 5xx, a long 429) holds the messages of every other bot. Read in the code, not run; discord's had the same shape before this ticket, whose Scope leaves telegram out.
- Suggestion: one queue per bot, as `packages/discord/src/outbox.ts` has since AR0905. It matters only once Telegram runs two bots or more.
- Status: deferred (client summary)

## F2. When the coordinator's own Discord bot has the wrong token, nothing on Discord says so

- Kind: ux
- Found by: 2026-12-31-worker-7bfc6d4c (worker), 2026-12-31
- Where: `packages/discord/src/discord.ts:99`
- What: the notice that names the refused token goes by the main bot, and so does the watchdog's `channel.alert`. When it is the main bot's token that Discord refuses, both wait or fail with it, though an agent's bot could still reach the owner: he sees it only on Telegram, on stderr or in `arthur doctor`. With one bot it was always so.
- Suggestion: send the notice of a bot that ended, and an alert the main bot could not send, by the first bot that still works. Leave every other notice as it is.
- Status: deferred (client summary)

## F3. a bot whose connection ended for good sends a project's messages to its main channel, with one bot too

- Kind: fix
- Found by: 2026-12-31-review-42cfb622 (review), 2026-12-31
- Where: `packages/discord/src/outbox.ts:73`
- What: `sees` turns `false` for every channel once the bot is `lost`.
- Status: deferred (client summary)

## F4. a stop can lose a message when its channel changes bots at that moment

- Kind: fix
- Found by: 2026-12-31-review-42cfb622 (review), 2026-12-31
- Where: `packages/discord/src/seen.ts:28`
- What: If one bot is still downloading message A and the other bot already heard a later message B there, the shared mark is past A. A stop before A is saved means the next start does not read it again, though `discord.md` says a stop during a download is read again. Read in the code, not run; the window is narrow.
- Status: deferred (client summary)
