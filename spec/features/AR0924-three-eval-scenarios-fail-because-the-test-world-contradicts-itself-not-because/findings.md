# AR0924 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. No run of the first eval shows a real miss of the coordinator in these three scenarios

- Kind: test
- Found by: 2026-12-31-worker-7d609b05 (worker), 2026-12-31
- Where: `spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/eval-m0.md:43`
- What: judged from this ticket's evidence and the printed failure lines, not from the transcripts, which a job cannot read (AR0923, F3). It corrects AR0923's F1 on `manage/retro`, `manage/audit-autopilot` and `delivery/condition-before-review`.
  - `manage/retro`: no miss. All three runs held the prune back because the commit was not there, which `packages/manage/roles/coordinator/retro-ended.md:8` asks for.
  - `manage/audit-autopilot`: no miss shown. Runs 1 and 3 did not pre-approve a fix whose code was not there, run 2 did both steps in the other order. Whether the coordinator pre-approves a fix it can check is what the next eval measures.
  - `delivery/condition-before-review`: no miss shown. Runs 1 and 2 could not find the owner's steer; run 3 failed only on the Decisions line AR0923 took out. Whether the condition is put under Done means when the steer can be found is what the next eval measures; no line of the coordinator's role says to put it there (AR0923, F1).
- Suggestion: none here; read the next eval's result of these three as the first valid one.
- Status: dropped (a record for the next eval, nothing to fix)

## F2. Smaller things the real commands leave behind are still missing in the evals' made-up repositories

- Kind: test
- Found by: 2026-12-31-worker-7d609b05 (worker), 2026-12-31
- Where: `packages/manage/evals/audit-autopilot/scenario.json`, `packages/manage/evals/retro/scenario.json`, `packages/delivery/evals/condition-before-review/`
- What: left as they are, since no run of the first eval is known to have stopped on them:
  - `arthur decision ask` prints an id, but the stub writes no line in `spec/decisions.jsonl`; an answer's `files` are fixed text, so they cannot hold the question the turn asked.
  - `arthur ticket status SH0016 planned --autopilot` sets the board, but writes no `Pre-approved by policy` line under the ticket's Decisions: `files` would overwrite what the turn filled in.
  - `condition-before-review` has neither the worker's branch nor `src/catalog.ts`, which its ticket and the worker's final message name.
- Suggestion: when a run stops on one of them, let a stub answer append a line to a file, and let a scenario ship a branch. Out: any expectation.
- Status: deferred (client summary)
