# AR0850 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision still calls role agents planned

- Kind: docs
- Found by: 2026-12-25-worker-7fb97695 (worker), 2026-12-25
- Where: `spec/vision.md:66`
- What: the orchestration row of the plugins table says "Planned: role agents beside a project's agent, each in its own chat, each waking on the jobs it started, talking to each other directly with a hop limit, ...". Role agents with their own chats (roadmap 116) and waking on the jobs they started (117) are built; talking to each other (118) and what follows are not. The vision is the owner's, so the worker did not change it.
- Suggestion: move "role agents beside a project's agent, each in its own chat, each waking on the jobs it started (roadmap 116, 117)" from "Planned" to "built"; 118 to 121 stay planned.
- Status: deferred (client summary)

## F2. The vision's blocked-job paragraph speaks of the coordinator's wake alone

- Kind: docs
- Found by: 2026-12-25-worker-7fb97695 (worker), 2026-12-25
- Where: `spec/vision.md:135`
- What: "The coordinator's context lists the jobs that have not ended by state, its wake says the state a run ended in". Since roadmap 117 the wake goes to the session that owns the job, which may be a project's agent or a role agent. The vision is the owner's, so the worker did not change it.
- Suggestion: "the wake of the job's owner says the state a run ended in".
- Status: deferred (client summary)

## F3. A schedule job that did not start is told to the coordinator, not the project's lead

- Kind: fix
- Found by: 2026-12-25-worker-7fb97695 (worker), 2026-12-25
- Where: `packages/schedule/src/sweep.ts:93`
- What: roadmap 117 says every other message about a project goes to its lead, naming schedule among them. The `coordinator-message` for a job that did not start names the project in its text only (`{ text }`, no `project` field), so it goes to the coordinator. Not changed by this ticket, whose package is orchestration and delivery.
- Suggestion: emit `project` when the entry names one, with a test in `packages/schedule/test/`.
- Status: deferred (client summary)

## F4. "wakes you with what it printed" can be untrue

- Kind: fix
- Found by: 2026-12-26-review-d26e89d8 (review), 2026-12-26
- Where: `packages/delivery/src/review-wake.ts:36`
- What: The merge's output goes to the worker job's owner, but this line goes to the review's owner, who may be another session (a lead who runs `arthur review` on a role agent's job). That lead is told to wait for a wake that never comes. `review-needed.ts:54` has the same wording. Reviews delivery starts itself normally inherit the worker's owner, so the usual flow is right.
- Status: deferred (client summary)
