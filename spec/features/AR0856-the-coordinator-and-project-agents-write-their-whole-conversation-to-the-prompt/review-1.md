# AR0856 - Review 1

- Job: 2026-12-23-review-9e0f3036
- Branch: arthur/2026-12-23-worker-2fbf5892
- Commit reviewed: 1b9e449a5a2cbda2049799eb68d69b53b4cd804e
- Verdict: FAIL

## Final message

The code meets the ticket and I found no functional defect. The branch fails on one review criterion: documentation, a code comment and the roadmap still describe behavior this branch changed. The fix is text only.

## Findings

1. **`packages/orchestration/src/silent.ts:147`: a code comment names a heading that no longer exists.** It says ``The context's `## Silent` section``. The branch makes it a `### Silent` part, quoted, inside the message. The worker updated this name in `silent.md`, `coordinator.md`, both roles and the tests, but not above the function that writes the text. The review criteria count this as a FAIL: "a code comment still says what the branch changed", in a file the Scope's Out does not name.

2. **Docs and a comment still say the context carries a part on every turn.** A part now reaches the agent only in the first message, after a compaction or restart, or when it changed. The worker removed this same phrase from `retro-due.md`, `manage.md` and `session.md`, but left it in:
   - `packages/orchestration/docs/commands/decision.md:62`: "every turn's context lists it (below)". The branch edits line 66 of this same file.
   - `packages/orchestration/docs/commands/silent.md:24`: "the context names it on every turn". The branch edits this file too.
   - `packages/projects/docs/commands/projects.md:63`: "On every turn the coordinator reads one block". This block almost never changes, so it is now normally sent once per conversation.
   - `packages/orchestration/src/silent-end.ts:62`: "the context names it each turn".

3. **`spec/roadmap.md` still describes the old formats.** The criteria name the roadmap explicitly.
   - Line 295: jobs are listed "each with its reason and for how long". It is now `since <time>`.
   - Line 322: "every turn's context lists the open ones (id, age, question)". It is now `open since <time>`, sent when changed.
   - Line 618: "gets a `## Silent` line". It is now a `### Silent` part.
   - Line 276: "on every turn the coordinator reads its role, ... the board digest, the local time". The board now comes as changes only.

## Notes

- (risk) packages/core/src/secret-names.ts:19: a raw secret can match across a JSON escape and break `--parts`. With the value `nabcdefgh`, a text holding a line break and then `abcdefgh` prints as `\ACME`, and `JSON.parse` fails. A value ending in `\` does the same before a quote. I reproduced both on `secretNames` alone. It needs a text holding almost the whole secret, and the agent would then get the "could not build your context" fallback.
- (minor) packages/orchestration/src/context-message.ts:27: a line inside a hand-edited ticket title that starts like another ticket's id (`DM0002 ...`) shares that ticket's key. The line is then resent on every turn. I reproduced it; no change is lost and the line stays quoted.
- (minor) test/structure.test.ts:16: the `core` raise from 7736 to 7740 is in the worker's final message, but not in the ticket's Decisions, which name only orchestration and `core/testing`. The owner should hear of all three.

## Checks

All ran on `1b9e449a`; the checkout is clean afterwards.

- **`npm run check && npm test`:** the type check passed. 2312 tests: 2246 passed, 0 failed, 66 skipped (no systemd user manager or Unix sockets in this sandbox).
- **`npm run mutate`:** four calls, resumed until no `not run (time)` was left. 100 mutants, 100 caught, 0 survived; 246 not run (`--max 100`).
- **Hand mutations:** 11 in `context-extension.ts` and `context-message.ts`, against `context.test.ts` (baseline 21 passed). Each made at least one test fail. They covered:
  - the run check, the compaction stop and the `/clear` stop
  - which sent state is the latest
  - the reset after a failed turn
  - the `context` handler's whole-message check and where it inserts
  - the subagent guard
  - quoting of the time line and of changed tickets
  - `none now` for parts that are gone
- **Not verified:** I did not repeat the real omp cache measurement. The worker's table (188 to 196 tokens per later turn, against about 24,700 to 24,900 on main) is its own claim. The installed omp binary does contain the entry names the extension relies on.

FAIL