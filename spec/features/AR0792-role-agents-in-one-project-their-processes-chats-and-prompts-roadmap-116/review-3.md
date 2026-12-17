# AR0792 - Review 3

- Job: 2026-12-17-review-4406279f
- Branch: arthur/2026-12-14-worker-f9be5b60
- Commit reviewed: a767c3d61d517c8ef3c53659324a58fadce17eab
- Verdict: FAIL

## Final message

## Findings

1. **The branch does not merge cleanly into main.** I ran `git merge-tree --write-tree main HEAD` with main at ce97502b and the tip at a767c3d6. It exits 1 with three content conflicts. `arthur merge` aborts on any conflict (`packages/delivery/docs/commands/merge.md:63`: `arthur/<id> conflicts with main in <files>; merge aborted`), so the owner cannot merge this branch as it stands. Taking one side of each conflict is not enough; both sides have to be combined:
   - `test/structure.test.ts:48`: main has `orchestration: 3350` (raised by AR0786), the branch has `3456`. I took the branch's side in a scratch copy of the merged tree and its structure test passed (20 pass, 0 fail, `orchestration.ts` 202 lines yellow). Measured from main's 3350, though, the raise is now +106, not the "3336 -> 3456 (+120)" the ticket's Decisions record.
   - `docs/plugin-api.md:255-265`: main's `orchestration.sessions` row adds the consumer `marketing-meta (arthur meta, which projects have their own agent)`. The branch's row adds `agent?` and the new `coordinator.restart` / `coordinator.extension` / `orchestration.chats` wording. Taking the branch's side alone drops main's consumer from the table.
   - `arthur.config.example.ts:559-565`: main's `marketingMeta.project({ ..., ads: { ... } })` example line conflicts with the branch's line. Both main's `ads` and the branch's `agents: { marketing: ... }` need to stay.
   - I found no semantic clash: main's `packages/marketing-meta/src/meta-command.ts:73-76` already reads `agent:<p>/<name>` actors and matches `orchestration.sessions` by `project`, and the branch's role-agent entries keep `project` set.
   - Fix: merge main into the branch, resolve the three hunks by combining both sides, and record the orchestration budget against main's 3350.

The previous round's FAIL finding is fixed:
- **Risk 1 holds.**
  - `context.ts:101-105` adds `## Session` to every project-agent context: the lead's says `take shop`, a role agent's says `take shop/marketing`. The coordinator gets none, because of the `own !== undefined` guard.
  - `roles/project.md` points stop, attach and context at that line: line 11 (the `## Session` part and its forms), line 55 (`<your ## Session form>`, "never the other's"), line 59 ("use only your own") and line 83 (never stop anything but your own form; lead and role agent never stop each other).
  - I searched `roles/`, `orchestration/docs`, `session/docs`, `docs/` and `README.md` for lead-only `stop|attach|context <project>` wording. Every hit either names `<project>/<agent>` beside it or is a line this round did not touch.
- **Risk 2 holds.** The role-agents test reaches the block through the real `coordinator context shop/marketing` and `coordinator context shop` commands (`role-agents.test.ts:199-208`).

## Notes
- (minor) packages/orchestration/docs/commands/silent.md:50: still says "each project agent's (`arthur coordinator context <project>`)", with no `<project>/<agent>`. This line is outside the range; it reads as lead-only next to the new role-agent contexts.

## Checks (detached checkout at a767c3d6; single test files only, as the steer asked)
- `git merge-tree --write-tree main HEAD` (main ce97502b): exit 1, conflicts in `arthur.config.example.ts`, `docs/plugin-api.md`, `test/structure.test.ts`.
- Structure test on a scratch copy of the merged tree, conflicts set to the branch's side (`node --test test/structure.test.ts`): 20 pass, 0 fail. Copy deleted.
- `node --import @arthur/core/testing --test packages/orchestration/test/role-agents.test.ts packages/orchestration/test/context.test.ts` on the tip: 19 pass, 0 fail.
- Hand mutation A, the `## Session` block removed from `context.ts`: 17 pass, 2 fail (the project-agent context pin and the role-agent context test).
- Hand mutation B, the lead/role-agent choice inverted (`scope.agent !== undefined`): 17 pass, 2 fail.
- Both mutations restored with `git checkout -- packages/orchestration/src/context.ts`; `git status --short` is empty.
- I did not run `npm run check`, `npm test` or `npm run mutate`; the steer limited this round to single test files.

FAIL