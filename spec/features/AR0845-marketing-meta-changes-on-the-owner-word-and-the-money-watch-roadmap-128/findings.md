# AR0845 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision still says roadmap 128 is to come

- Kind: docs
- Found by: 2026-12-23-worker-980e41f9 (worker), 2026-12-23
- Where: `spec/vision.md`, the marketing-meta row of the plugin table and the paragraph on the order of the later plugins
- What: both say "roadmap 122 to 126 built, 127 to 129 ... to come"; 127 is built and this branch builds 128. The vision is the owner's, so the branch leaves it. AR0858 carries only the words about 127.
- Suggestion: in AR0858 or after it, "122 to 128 built, 129 and 133 to 135 to come", and the changes and the money watch in the row's list of what `arthur meta` does.
- Budget: 0.5
- Status: deferred (client summary)

## F2. ads add lets two campaigns have an ad of the same name

- Kind: fix
- Found by: 2026-12-23-worker-980e41f9 (worker), 2026-12-23
- Where: `packages/marketing-meta/src/ads-add.ts`, the name check of `addAd`
- What: `add` refuses a name its own campaign has, not one another campaign of the project uses, so their sign-ups cannot be told apart (AR0843's F1). AR0858's Done means names `ads create` only.
- Suggestion: AR0858 applies its refusal to `ads add` too.
- Budget: 0.5
- Status: deferred (client summary)

## F3. An ad whose create Meta never answered is on Meta and in no record

- Kind: fix
- Found by: 2026-12-23-worker-980e41f9 (worker), 2026-12-23
- Where: `packages/marketing-meta/src/ads-add.ts`, the `POST /act_<id>/ads` of `addAd`
- What: an unanswered POST may have made the ad. It is `PAUSED`, so it never delivers on its own, but `ads resume` cannot name it, and on a campaign not started yet `ads start` refuses ("Meta holds other ad sets or ads than its record"), leaving `discard` and `create` again as the way out (from the code, not run).
- Suggestion: `ads add` reads the campaign's ads by name before creating, and takes up a `PAUSED` one the record lacks, or `ads discard` of that one ad.
- Budget: 2
- Status: deferred (client summary)

## F4. A failed ads read silences the spend notices

- Kind: fix
- Found by: 2026-12-23-review-511d7b8e (review), 2026-12-23
- Where: `packages/marketing-meta/src/ads-watch.ts:57`
- What: The ads are read before the spend is judged, so an error there drops the 80% and 100% notices though the spend is already known. With 600 of 600 PLN spent and the ads read refused, my probe got no notice and one log line. It repeats every hour while that read fails; Meta's own `spend_cap` still stops the campaign.
- Status: deferred (client summary)

## F5. Starting a campaign again turns on ads the owner had paused

- Kind: fix
- Found by: 2026-12-23-review-511d7b8e (review), 2026-12-23
- Where: `packages/marketing-meta/src/ads-commands.ts:29`
- What: `ads start` now accepts a `started` campaign that Meta shows paused, and sets every recorded ad `ACTIVE`. In my probe, `a2`, paused through `ads pause`, came back `ACTIVE` on the start's decision. The key's hash covers its paused status, but the ask line does not say the ad will run again.
- Status: deferred (client summary)

## F6. Raising `capPerCampaign` does not bring the notices back

- Kind: fix
- Found by: 2026-12-23-review-511d7b8e (review), 2026-12-23
- Where: `packages/marketing-meta/src/ads-watch.ts:67`
- What: `watch.json` keeps `near` and `reached` without the cap they were for. After both were told at 600, a cap of 1000 with 1000 spent gave nothing new.
- Status: deferred (client summary)
