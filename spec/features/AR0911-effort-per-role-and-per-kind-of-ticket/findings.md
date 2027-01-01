# AR0911 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision names neither the worker's level by ticket kind nor the spend by thinking level

- Kind: docs
- Found by: 2026-12-31-worker-e1b52add (worker), 2026-12-31
- Where: `spec/vision.md:36`, `spec/vision.md:90`
- What: line 36 says `roles` holds the model and thinking level of each role; since AR0911 a worker's level also depends on its ticket (`thinkingByKind`, `security`, `- Plan: yes`, `- Effort: high`). Line 90 says stats shows the spend per role, ticket, project, model and day; it now shows it by thinking level too. Both lines are still true, only incomplete, and the vision is the owner's.
- Suggestion: the owner adds "a worker's also by its ticket" to line 36 and "thinking level" to line 90; nothing else changes.
- Status: deferred (client summary)

## F2. The coordinator's and the project agent's roles do not say when a ticket gets `- Effort: high`

- Kind: docs
- Found by: 2026-12-31-worker-e1b52add (worker), 2026-12-31
- Where: `packages/orchestration/roles/coordinator.md:57`, `packages/orchestration/roles/project.md:42`
- What: AR-D1010 wants high for a ticket that touches money, data isolation between customers, or messages sent to customers. The code reads the line `- Effort: high`, and only the guidance comment of the ticket template (`packages/core/templates/ticket.md`) tells whoever fills a new ticket to write it. Tickets made before it, and those whose Goal was already filled, get no reminder. This branch leaves both roles alone: AR0903's plan measures each change of them with the eval before the next one merges (T11, T12).
- Suggestion: one line beside the `- Kind: content` one in both roles, within T11 and T12, and a check of the open tickets for the three subjects before the split starts; no code.
- Status: deferred (client summary)

## F3. a misspelled security Kind line runs below high

- Kind: fix
- Found by: 2027-01-01-review-ef65ca6b (review), 2027-01-01
- Where: `packages/orchestration/src/plans.ts:145`
- What: `* Kind: security`, `- kind: security` and `- **Kind**: security` read as no kind, and `notPlanned` lets them through, so the worker silently gets `roles.worker.thinking`. The docs do say a ticket without the line gets that level, but `Effort` and `Plan` misspellings are refused and these are not.
- Status: deferred (client summary)
