# AR0783 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The daily token check does not watch the ads token

- Kind: feat
- Found by: 2026-12-15-worker-2047f6d2 (worker), 2026-12-15
- Where: `packages/marketing-meta/src/meta-token.ts:45`
- What: `dailyCheck` reads only each instance's Page token. A 60-day system user ads token (the doc page's ads setup allows one, and the AR0773 plan's Option 2 fallback renews the owner's own token "after a notice 14 days ahead") dies with no notice: only `arthur doctor` or a failing `arthur meta ads` command shows it. Roadmap 125's Delivers does not name a daily ads check, so it stayed out of this branch.
- Suggestion: have `dailyCheck` also read `debug_token` through `adsView` for each instance with an ads token, the notice naming `ADS_RENEWAL`; about 5 lines in `meta-token.ts` plus a test. Out: any new schedule entry.
- Budget: 0.5
- Status: deferred (client summary)

## F2. A very short token value shreds every output line into [token]

- Kind: ux
- Found by: 2026-12-15-worker-2047f6d2 (worker), 2026-12-15
- Where: `packages/marketing-meta/src/marketing-meta.ts:73`
- What: `instance.hide` masks every occurrence of each token string in printed and failing lines. With a 1-character token (seen in this ticket's CLI smoke run with `ARTHUR_MARKETING_META_ADS_TOKEN=y`), every `y` in the output becomes `[token]`: `currenc[token] PLN`. Pre-existing for the Page token too; real Meta tokens are long, so the owner only hits this with a mispasted value.
- Suggestion: refuse at load a token shorter than some floor (Meta tokens are far over 20 characters), in the same line that refuses a space; one test row. Out: any change to the masking itself.
- Budget: 0.5
- Status: deferred (client summary)
