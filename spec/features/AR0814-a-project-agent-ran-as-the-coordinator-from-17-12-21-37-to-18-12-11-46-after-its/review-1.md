# AR0814 - Review 1

- Job: 2026-12-28-review-13c24c9b
- Branch: arthur/2026-12-28-worker-eef6d94c
- Commit reviewed: 751b171519ab946753c616c74a6ec6a3f753d493
- Verdict: PASS

## Final message

No findings block the merge. The code change is one line in `packages/orchestration/src/coordinator.ts:139`: the condition is gone, so every session gets `--session-dir <its folder>/sessions`. The Done means are met and the diff stays in Scope. The worker's test counts and mutation result reproduce, and so do the four of its omp cases I repeated.

- **Goal:** with the real omp, a terminal file naming another session's conversation wins without `--session-dir` and loses with it. The ticket's `--resume` fallback is therefore not needed.
- **First start after the update:** the docs claim holds in the code. A restart that is due asks for the handoff first, then ends `arthur run` with SIGTERM (`packages/session/src/restart.ts:112-122`). The old supervisor stops restarting on that signal, so the old code does not use up the handoff. The new conversation then reads it as unread (`packages/session/src/handoff-extension.ts:139-141`).
- **Stale text:** I found no doc, role, roadmap entry or comment that still describes the old start command.

## Notes

- (minor) packages/orchestration/test/coordinator.test.ts:243: the only check of `--session-dir` on a fresh start is skipped in the job sandbox. Passing the flag only when the start is not fresh survives the three orchestration test files I ran here (`coordinator`, `project-agents`, `role-agents`). The same test catches it when run against the repo's fake tmux, so it should also fail where a real tmux runs. A `--session-dir` check on the fresh start at `project-agents.test.ts:242` would cover it in the sandbox too.
- (minor) packages/orchestration/test/coordinator.test.ts:77,243,435: no real tmux has run the three changed assertions, neither the worker's nor mine. Run this file outside the sandbox before the merge, as the worker asks.

## Checks

All on `751b171519ab946753c616c74a6ec6a3f753d493`:

- **`npm run check && npm test`**, clean tree: exit 0. `tsc` was clean; 2546 tests, 2480 passed, 0 failed, 66 skipped (no Unix socket or systemd user manager here). An earlier full run showed 1 failure, which was my own throwaway test file in the tree. I removed it and ran everything again.
- **`npm run mutate`**: 2 mutants, 2 caught, 0 survived.
- **`coordinator.test.ts` and `project-agents.test.ts`**: 42 tests, 28 passed, 0 failed, 14 skipped.
- **The three skipped tests with changed assertions**, in a throwaway copy against the repo's fake tmux:
  - The fresh-start test passed.
  - The start test passed its changed argument assertion, then failed at a later `show-environment` check the fake does not answer.
  - The `;`-model test failed only because the fake does not unescape `\;`; `--session-dir` was in the expected place.
- **Mutation by hand**, `--session-dir` only when not fresh: caught by the fresh-start test on the fake tmux. The shipped tests in this sandbox gave 36 passed, 0 failed, 15 skipped, so it survives here (first note). Restored.
- **Real omp 18.18.7**, temporary folder and `PI_CODING_AGENT_DIR`, a pty whose terminal file names another session's conversation:

| `--session-dir` | Own conversations | Opened |
|---|---|---|
| no | 1 | the other session's |
| yes | 1 | its own |
| yes | 2 | the newest own |
| yes | 0 | a new one in its own folder |

I did not repeat the worker's other three omp cases (a different folder path, a conversation not yet written, a renamed project folder). The throwaway files are removed and the checkout is clean.

PASS