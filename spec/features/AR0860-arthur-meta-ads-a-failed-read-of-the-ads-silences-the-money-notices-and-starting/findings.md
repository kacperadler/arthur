# AR0860 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A campaign Meta stops at its own spend_cap may get no money notice after capPerCampaign is raised

- Kind: fix
- Found by: 2026-12-24-worker-7e4bdf1b (worker), 2026-12-24
- Where: `packages/marketing-meta/src/ads-watch.ts`, `spending`
- What: the watch judges the spend against the piece's `capPerCampaign` alone, as AR0860 asks. A campaign created with `spend_cap` 600 PLN keeps it when `capPerCampaign` goes to 1000: Meta stops it at 600, which is 60% of the new cap, so no 80% or 100% notice is sent (the test `a raised capPerCampaign is told at 80% and 100% of the new cap` asserts no notice at 600).
- Suggestion: judge each campaign against the lower of `capPerCampaign` and the `spend_cap` Meta holds (`spendCap` in ads-changes.ts), naming which one; the owner decides, since AR0860 words the notices by the new cap.
- Status: deferred (client summary)

## F2. ads start of a campaign started before turns on an ad set the owner paused in Ads Manager

- Kind: fix
- Found by: 2026-12-24-worker-7e4bdf1b (worker), 2026-12-24
- Where: `packages/marketing-meta/src/ads-commands.ts`, `start`
- What: a start sets every recorded ad set `ACTIVE`. Arthur has no command that pauses an ad set, so only one paused by hand is affected; `ads show` prints each ad set's status before the key, but neither the ask line nor the start says it is turned on. AR0860 keeps paused ads paused, not ad sets.
- Suggestion: on a start of a campaign started before, leave an ad set Meta shows `PAUSED` as it is and say so beside the ads, or name it in the ask line's question.
- Status: deferred (client summary)

## F3. a restart between the two reads repeats a money notice

- Kind: fix
- Found by: 2026-12-24-review-1f86b508 (review), 2026-12-24
- Where: `packages/marketing-meta/src/ads-watch.ts:86`
- What: `watch.json` is written only after the ads read ends, which can take up to 30 s a page. My probe stopped there: the 80% notice had gone out, the file was absent, and the next watch sent it again. Nothing is lost; writing the file after each read would close it.
- Status: deferred (client summary)

## F4. the take-up depends on Meta returning the creative exactly as sent

- Kind: fix
- Found by: 2026-12-24-review-1f86b508 (review), 2026-12-24
- Where: `packages/marketing-meta/src/ads-add.ts:67`
- What: The worker's message says this is unverified, but `findings.md` does not. If Meta adds a button, rewrites the link or changes the image hash, `ads add` refuses the paused ad. The owner must then delete it by hand; no second ad is made.
- Status: deferred (client summary)
