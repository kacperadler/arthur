# AR0866 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A JSON answer that is not Meta's error is read as Meta refusing the creation

- Kind: fix
- Found by: 2026-12-25-worker-5c3ee6f9 (worker), 2026-12-25
- Where: `packages/marketing-meta/src/graph-api.ts`, `request`
- What: from the code, not reproduced: a non-2xx answer whose JSON has no `error.code` (a gateway's own 502 or 504 body) is thrown without the cause `unanswered`, so `ads create` clears the record's `asked` and the next run posts the object again. Inference: Meta's transient errors 1 and 2 may likewise follow a creation that went through; AR0866 treats every error Meta answers as a refusal, as its Done means says.
- Suggestion: in `request`, mark a 5xx without Meta's error object `unanswered`; the other writes then record `unknown` on it too.
- Budget: 1.5
- Status: deferred (client summary)

## F2. Two ads create of one brief at once can post an object twice

- Kind: fix
- Found by: 2026-12-25-worker-5c3ee6f9 (worker), 2026-12-25
- Where: `packages/marketing-meta/src/ads-campaign.ts`, `create`
- What: from the code, not reproduced: nothing locks a campaign's record, so two runs that both read it before either wrote `asked` both post, and the one that finishes last overwrites the other's ids and `asked`.
- Suggestion: hold `@arthur/core/lock` on the campaign's folder for the whole of `create`, as `drafts.ts` locks a draft.
- Budget: 1.5
- Status: deferred (client summary)

## F3. ads-campaign.ts holds the campaign record and the creation

- Kind: refactor
- Found by: 2026-12-25-worker-5c3ee6f9 (worker), 2026-12-25
- Where: `packages/marketing-meta/src/ads-campaign.ts`, 219 lines, yellow
- What: the record (`Kept`, `whereCampaign`, `writeKept`, `readKept`, `setState`, `lost`) has its own callers in seven other files and is a job apart from `create`.
- Suggestion: move the record into `ads-record.ts`; no behavior changes.
- Budget: 1
- Status: deferred (client summary)
