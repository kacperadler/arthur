# AR0756 - Examples, docs, roles and commit-board still keep the schedule file in the public spec/schedule.json (AR-D741)

```json
{
  "id": "AR0756",
  "title": "Examples, docs, roles and commit-board still keep the schedule file in the public spec/schedule.json (AR-D741)",
  "date": "2026-12-01"
}
```

## Description

AR-D741 moved the schedule file out of the public repository into the git-ignored `.arthur/schedule.json`, but the example config, the schedule docs, a refusal's text, `arthur commit-board` and both agent roles still name `spec/schedule.json`. This ticket points all of them at `.arthur/schedule.json` and takes `spec/schedule.json` out of what commit-board commits, so a new setup or a coordinator following its role does not put scheduled wakes back on GitHub.

## Goal

The vision says "What reaches GitHub is about Arthur alone". Every example, error and role still tells the owner and the coordinator to keep scheduled wakes in a committed file, which is the leak AR-D741 closed. A new setup copied from the example, or a coordinator following its role, puts that file back on GitHub.

Evidence (audit 2026-12-01, proposal 1):

- `spec/decisions.jsonl:1492` (AR-D741): "The schedule file moves to the git-ignored .arthur/schedule.json; spec/schedule.json leaves the repository". Commit 8fa277dd deleted the file, which had 141 lines of coordinator wake messages about the owner's other work.
- The owner's own `arthur.config.ts:34` uses `schedule({ file: ".arthur/schedule.json" })`; `git check-ignore -v .arthur/schedule.json` matches the `.arthur/` rule in `.gitignore`.
- `arthur.config.example.ts:247` still says `file: "spec/schedule.json"`. So do `packages/schedule/docs/schedule.md:7`, `packages/schedule/docs/commands/schedule.md:16,60,62,64,101,102` and the refusal in `packages/schedule/src/schedule-command.ts:106`: `set it in arthur.config.ts, such as file: "spec/schedule.json"`.
- `packages/delivery/src/commit-board.ts:21` still lists `"spec/schedule.json"` among the paths it commits; so do `packages/delivery/docs/commands/commit-board.md:11,16`, `packages/orchestration/roles/coordinator.md:27` and `packages/orchestration/roles/project.md:26`.

- Kind: docs

## Done means

- No file in the repository names `spec/schedule.json` as the schedule file: `git grep -n 'spec/schedule.json'` finds it only in `spec/decisions.jsonl`, the changelog and past tickets or reports.
- The example config, `packages/schedule/docs/schedule.md`, `packages/schedule/docs/commands/schedule.md` and the refusal in `schedule-command.ts` name `.arthur/schedule.json`; the schedule plugin's test that checks this refusal's text expects the new path.
- `arthur commit-board` no longer commits `spec/schedule.json`: a test in `commit-board.test.ts` shows a changed `spec/schedule.json` is left uncommitted, and fails on main today. Its doc page and the two role lines list the paths it commits without it.
- `npm run check` and `npm test` pass.

## Scope

In:
- `arthur.config.example.ts`: the schedule file option's example path.
- `packages/schedule/docs/schedule.md`, `packages/schedule/docs/commands/schedule.md`: the path.
- `packages/schedule/src/schedule-command.ts`: the refusal's example path, and its test.
- `packages/delivery/src/commit-board.ts`: `spec/schedule.json` out of the committed paths; `packages/delivery/test/commit-board.test.ts`: fixtures and the test above.
- `packages/delivery/docs/commands/commit-board.md`: the list of paths.
- `packages/orchestration/roles/coordinator.md`, `packages/orchestration/roles/project.md`: the line naming what commit-board commits.

Out:
- The schedule plugin's `file` option and how it reads the file stay as they are.

## Decisions

- 2026-12-01: Source: audit spec/quality/2026-12-01.md
- 2026-12-29: Ticket approved by the owner: AR0756, the schedule file is named at its private place and commit-board leaves the public one out, budget $5.21; the owner: "AR-D960 AR-D961 AR-D962 AR-D963 AR-D964 AR-D965 AR-D966 AR-D967 AR-D968 AR-D969 AR-D970 AR-D971 AR-D972 yes" (AR-D966)
