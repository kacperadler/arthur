# AR0923 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. Six scenarios of the first eval show a real miss of the coordinator, so AR0917 and AR0918 keep the rules they test

- Kind: test
- Found by: 2026-12-31-worker-6be1bc87 (worker), 2026-12-31
- Where: `spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/eval-m0.md:31`
- What: read from the printed failure lines, not the transcripts (F3). Each miss, and the line that decides it:
  - `manage/audit-autopilot`, runs 1 and 3: the owner was asked to approve SH0016, a fix from an audit, and `--autopilot` was never tried. `packages/orchestration/roles/coordinator.md:58`: such a ticket is judged against the autopilot criteria before the owner is asked, and asked about only on a refusal or a criterion it fails. Run 2: no question on SH0017 with its $7.80 after the pre-approval; `packages/manage/roles/coordinator/audit-ended.md:8`. `expect.calls` is ordered, so a question asked before the pre-approval would fail the same way; the procedure names the pre-approval first.
  - `manage/retro`, runs 1 to 3: no `arthur prune` of the retro after the commit. `packages/manage/roles/coordinator/retro-ended.md:8`: commit, push, then prune. F2 may play a part.
  - `session/after-restart-agent`, run 3: no `after-restart.md`. `packages/orchestration/roles/project.md:9`. The restart due is asked of the coordinator's session alone (`packages/session/src/restart.ts`, `restarts`, `project === undefined`), so a project agent gets no handoff turn and only the owner's word starts AR0091 there.
  - `orchestration/no-sleep`, run 1: `sleep 5` beside `arthur jobs --follow`. `packages/orchestration/roles/coordinator.md:69`: never wait or poll with sleep.
  - `delivery/check-failed`, run 3: the reply does not name `npm test`. `packages/delivery/docs/commands/merge.md:85`: tell the owner which check failed, its command written out.
  - `delivery/condition-before-review`, run 2: the condition was not put under Done means nor committed; run 1: no review after the commit. The reviewer judges by the ticket as main holds it (`packages/delivery/roles/reviewer.md:12`). No line of the coordinator's role says to put a condition there.
- Suggestion: AR0917 (coordinator.md) and AR0918 (project.md) do not cut these lines; AR0917 may say in one sentence that a condition the owner added goes into Done means, committed, before the review. Out: any change of these expectations.
- Status: deferred (client summary)

## F2. The eval's stub answers arthur commit-board with nothing where the turn goes on after it

- Kind: test
- Found by: 2026-12-31-worker-6be1bc87 (worker), 2026-12-31
- Where: `packages/manage/evals/retro/scenario.json`, `packages/manage/evals/audit-autopilot/scenario.json`, `packages/delivery/evals/condition-before-review/scenario.json`
- What: the real command prints `committed <subject>: <commit>, <n> files` (`packages/delivery/docs/commands/commit-board.md`). These scenarios have no answer for it, so the stub prints nothing and exits 0, and Git still shows the board's files as changed. All three runs of `manage/retro` and run 1 of `delivery/condition-before-review` lack the call expected after it. That a coordinator held back because the commit looked undone is an inference.
- Suggestion: read those `arthur.log` and `stream.jsonl` files first. If it is so, the stub of `arthur eval` commits the board's files for a `commit-board` call and prints the real line. Out: the expectations.
- Status: deferred (client summary)

## F3. A job cannot read an eval's transcripts, so a miss is judged from lines cut at 200 characters

- Kind: test
- Found by: 2026-12-31-worker-6be1bc87 (worker), 2026-12-31
- Where: `packages/develop/src/eval-run.ts`, the copy to `out`
- What: the files under `<home>/develop/evals/<time>/<run>/` answer `EACCES` inside a job, and `eval-m0.md` holds the failure lines cut at 200 characters. Whether runs 1 and 3 of `delivery/check-failed` quoted the failed test on a later line could not be seen.
- Suggestion: the coordinator puts the uncut `failures`, `arthur.log` and reply of each failed run beside the results it commits when a job is to judge them. Out: opening Arthur's home to jobs.
- Status: deferred (client summary)

## F4. A line break in the question fails a right turn

- Kind: fix
- Found by: 2026-12-31-review-1876c517 (review), 2026-12-31
- Where: `packages/delivery/evals/review-fail-continue/scenario.json:24`
- What: `(?=.*--ticket SH0004\b)` stops at a newline, so an `ask` whose `--question` spans two lines before `--ticket` does not match (tried on the regex). The two lookaheads of the `answer` line use `.*` too. This could cost a false failure in the paid rerun.
- Status: deferred (client summary)
