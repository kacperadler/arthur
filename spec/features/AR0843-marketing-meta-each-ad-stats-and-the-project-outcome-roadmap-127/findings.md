# AR0843 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. Sign-ups of two campaigns with an ad of the same name cannot be told apart

- Kind: fix
- Found by: 2026-12-23-worker-ac0403ba (worker), 2026-12-23
- Where: `packages/marketing-meta/src/ads-outcomes.ts`, `packages/marketing-meta/src/ads-stats.ts`
- What: the outcomes command answers `{ "<utm_content>": <n> }` (roadmap 127, the AR0773 plan), and `utm_content` is the ad's name alone, which `ads create` lets two campaigns share. `ads stats` then shows each such ad the sign-ups of both over its own campaign's days. Entry 129 judges ads by cost per sign-up, so a shared name would skew the verdict. The doc page tells the owner to keep names apart.
- Suggestion: before entry 129, either `ads create` refuses an ad name another kept campaign of the project uses, or the command's contract gains the campaign (`--campaign <name>` added, the script filtering by `utm_campaign`). The second changes the plan's contract.
- Budget: 3
- Status: deferred (client summary)

## F2. ads create silently skips an ad or ad set named constructor

- Kind: fix
- Found by: 2026-12-23-worker-ac0403ba (worker), 2026-12-23
- Where: `packages/marketing-meta/src/ads-campaign.ts`, the `kept.ids.adSets[set.name] === undefined`, `creatives[ad.name]` and `ads[ad.name]` filters of `create`
- What: `constructor` passes the brief's name rule, and `ids.ads["constructor"]` on a plain object is `Object`'s own function, not `undefined`, so the object is taken as created already. A brief whose only ad is named `constructor` ends `paused` with no creative and no ad on Meta: seen on the fake Marketing API, where `ads stats` then answered `no ads on Meta`.
- Suggestion: `!Object.hasOwn(kept.ids.<kind>, name)` in the four filters of `create`, with a test of a brief using the name.
- Budget: 1.5
- Status: deferred (client summary)

## F3. The vision still says roadmap 127 is to come

- Kind: docs
- Found by: 2026-12-23-worker-ac0403ba (worker), 2026-12-23
- Where: `spec/vision.md`, the marketing-meta row of the plugin table and the paragraph on the order of the later plugins
- What: both say "roadmap 122 to 126 built, 127 to 129 ... to come"; this branch builds 127. The vision is the owner's, so the branch leaves it.
- Suggestion: once merged, "122 to 127 built, 128, 129 and 133 to 135 to come", and `arthur meta ads stats` in the row's list of what `arthur meta` does.
- Status: deferred (client summary)

## F4. The outcomes command runs a repository script outside the sandbox

- Kind: security
- Found by: 2026-12-23-worker-ac0403ba (worker), 2026-12-23
- Where: `packages/marketing-meta/src/ads-outcomes.ts`, `execFile` in `signups`
- What: as the AR0773 plan says, the command runs with `execFile` in the project's checkout with only `PATH` and `HOME`. It is not sandboxed, so a script a job changed and a merge let in runs as the user who ran `arthur meta ads stats` and can read that user's files, Arthur's env file included [inference: Unix file permissions, not tried]. Entry 129 runs it from `arthur run` once a day.
- Suggestion: before entry 129, decide whether the command runs under the job sandbox, or the piece's command must point outside the repository jobs write.
- Budget: 4
- Status: deferred (client summary)

## F5. a failing outcomes command can print a credential

- Kind: security
- Found by: 2026-12-23-review-00faadf3 (review), 2026-12-23
- Where: `packages/marketing-meta/src/ads-outcomes.ts:24`
- What: The first line of its stderr or stdout is shown as the plan asks, but only Meta's tokens are masked. A database URL with a password in an error line would reach the terminal or the agent.
- Status: deferred (client summary)

## F6. text from outside reaches the agent uncapped and unmarked

- Kind: fix
- Found by: 2026-12-23-review-00faadf3 (review), 2026-12-23
- Where: `packages/marketing-meta/src/ads-stats.ts:85`
- What: An unmatched `utm_content` can come from any visitor's URL, and it is printed at any length. `text()` does strip control characters and newlines, but no test catches removing it: changing `text(utm)` to `utm` survived.
- Status: deferred (client summary)

## F7. without a campaign name, one refusal by Meta hides every campaign

- Kind: fix
- Found by: 2026-12-23-review-00faadf3 (review), 2026-12-23
- Where: `packages/marketing-meta/src/ads-stats.ts:42`
- What: The lines are only printed after the loop, so an error on one campaign drops those already read. Only broken or unfinished records are isolated (from reading the code, not run).
- Status: deferred (client summary)

## F8. the 60 s limit kills only the command itself

- Kind: fix
- Found by: 2026-12-23-review-00faadf3 (review), 2026-12-23
- Where: `packages/marketing-meta/src/ads-outcomes.ts:35`
- What: With a wrapper such as `npm run signups`, the script it started can keep running. The test of a left-behind process has to kill that process itself.
- Status: deferred (client summary)
