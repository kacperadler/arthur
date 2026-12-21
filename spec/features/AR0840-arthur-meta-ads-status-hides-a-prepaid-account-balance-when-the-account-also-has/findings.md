# AR0840 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The prepaid funds read is unproven on a live account: its task and its text

- Kind: fix
- Found by: 2026-12-21-worker-d2ac6533 (worker), 2026-12-21
- Where: `packages/marketing-meta/src/meta-ads.ts:51-62`, `packages/marketing-meta/docs/marketing-meta.md:63`
- What: Meta's ad account reference (read 2026-12-21) documents no amount field for a prepaid account's funds: `balance` is the "Bill amount due", and `funding_source_details` carries only DISPLAY_STRING ("How the payment method is shown") and TYPE (20 = STORED_BALANCE). AR0840 prints that DISPLAY_STRING; that it holds the funds left on a prepaid account is not in the reference, only in the field's purpose. The same reference asks for the MANAGE task on the ad account to read `funding_source_details`, while setup step 4 assigns the system user the ad account with "manage campaigns"; whether that grants MANAGE is not checked here. If it does not, `arthur meta ads status` prints `prepaid funds unreadable: ...` (the rest of the line and the start check stay as they were, as the field is read in a request of its own).
- Suggestion: the owner runs `arthur meta ads status` on the prepaid account once; if the line says `unreadable`, step 4 of the ads setup names the ad account task that grants MANAGE; if the text Meta shows holds no amount, a ticket picks another source. Nothing else changes.
- Status: deferred (client summary)

## F2. The doctor says ok while a prepaid account's funds cannot be read

- Kind: ux
- Found by: 2026-12-21-review-3fce25ce (review), 2026-12-21
- Where: `packages/marketing-meta/src/meta-ads.ts:143`
- What: a prepaid account whose `funding_source_details` Meta refuses gets `ok (PLN, prepaid funds unreadable: <the refusal>, spent ..., payment method on file)` from `arthur doctor`: an ok line holding a refusal. AR-D803 counts the account as limited by its funds either way, so delivery is bounded; only the view of the funds is lost.
- Suggestion: the owner decides whether unreadable funds are a doctor `missing:` (the line then names the MANAGE task), or stay ok as now. Nothing else changes.
- Status: deferred (client summary)

## F3. the refusal's next step is wrong for this read (adds to F1)

- Kind: fix
- Found by: 2026-12-21-review-ef58c63f (review), 2026-12-21
- Where: `packages/marketing-meta/src/graph-api.ts:110`
- What: The funds refusal prints `the token lacks the MANAGE task on the ad account; generate the system user's token anew ... with it`. MANAGE is a task given to the system user on the ad account in Business Settings, not a token permission, so making a new token alone may not fix it.
- Status: deferred (client summary)
