# AR0929 - Outcome

- Merged: 2027-01-01, `45bbf9a2`
- Branch: arthur/2027-01-01-worker-fb386f01
- Reviews: review-1.md PASS
- Cost: worker $3.18, reviews $1.06; review rounds 1

## What went in

- README.md: the uptime line says the notice goes to the project's chat when it has one
- arthur.config.example.ts: the uptime comment says where both notices go, in silent mode too
- docs/plugin-api.md: the `notice` row names `site`, where uptime's notices go and what the silent mode lets through; `orchestration.sessions` lists uptime as a caller; an AR0929 entry in the list of changes
- packages/orchestration/docs/commands/silent.md: says a site down or back is let through, by `site`
- packages/orchestration/src/silent-end.ts: a notice with `site` is not held
- packages/orchestration/src/silent.ts: the `/silent` menu text names a site down, in 100 characters
- packages/orchestration/test/silent.test.ts: tests that a `site` notice passes, and the menu text and its length
- packages/telegram/docs/telegram.md: two lines on what the silent mode holds now point to `arthur silent --help`
- packages/uptime/docs/uptime.md: new section "Where the notices go"
- packages/uptime/src/uptime.ts: sends both notices to the chat of the project's lead, else to the main place, with `site` set
- packages/uptime/test/uptime.test.ts: tests a lead on a named bot, a lead on the main bot, a role agent's chat never used, and a project without an agent
- spec/features/AR0929-a-site-that-is-down-is-told-in-the-chat-of-its-project-also-while-the-silent/findings.md: findings F1 and F2
- spec/roadmap.md: entries 47 and 98 say where a site's notices go and that the silent mode lets them through
- test/site-down-silent.test.ts: tests the real orchestration and uptime plugins together, with silent mode on and at night

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2782/2855 passed.

## Left open

- Deferred (client summary): F1. The vision does not say that a site down is told in its project's chat and in silent mode
- Deferred (client summary): F2. With a second channel plugin on, a site's notice also lands in that channel's main place
