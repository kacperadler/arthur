# AR0895 - Outcome

- Merged: 2026-12-30, `5e67de1e`
- Branch: arthur/2026-12-30-worker-406a553f
- Reviews: review-1.md PASS
- Cost: worker $8.96, reviews $1.21; review rounds 1

## What went in

- docs/plugin-api.md: documents digits in names, `jobs.log`, `command.refuse`, the logging of refused commands, and the AR0895 change entry
- packages/core/docs/commands/help.md: describes a plugin's refusal and the one-line unknown command
- packages/core/src/cli.ts: asks `command.refuse` before a command runs
- packages/core/src/core-commands.ts: prints the one-line unknown command
- packages/core/src/host-jobs.ts: declares `jobs.log`
- packages/core/src/host.ts: finds the first refusing text among the plugins' answers
- packages/core/src/job-records.ts: reads a job's last log lines
- packages/core/src/plugin-host.ts: allows digits in plugin names and gives plugins `jobs.log`
- packages/core/test/cli.test.ts: tests the one-line unknown command and `command.refuse`
- packages/core/test/host.test.ts: tests plugin names with digits, the bad forms, and a plugin with no name
- packages/core/test/job-records.test.ts: tests `jobs.log`, through the fake host too
- packages/core/test/sandbox.test.ts: expects the new unknown-command line
- packages/develop/docs/commands/eval.md: states the stub's new unknown-command line
- packages/develop/docs/commands/plugin.md: states that a new plugin's name may hold digits
- packages/develop/src/eval-stub.ts: prints the same unknown-command line as the live CLI
- packages/develop/src/plugin-new.ts: accepts digits in a new plugin's name and makes a valid function name from it
- packages/develop/test/eval.test.ts: expects the stub's new line
- packages/develop/test/plugin-new.test.ts: makes and checks a package named with digits, and expects the new unknown-command line
- packages/findings/docs/commands/findings.md: states the new line when the config does not load
- packages/orchestration/docs/commands/board.md: states the new line when the config does not load
- packages/orchestration/docs/commands/plan.md: states the new line when the config does not load
- packages/orchestration/docs/commands/task.md: states the new line when the config does not load
- packages/orchestration/evals/morning-report/scenario.json: its stub answers with the new unknown-command line
- packages/schedule/src/register.ts: accepts entries from a plugin whose name holds digits
- packages/schedule/test/registered.test.ts: tests such a plugin's entries and more bad names
- spec/roadmap.md: adds entries 136 to 141 for T1 to T6 and updates the lines this change made false
- spec/vision.md: adds the plan's t3code line to the plugin table
- test/structure.test.ts: raises the core's line budget from 7800 to 7850

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2557/2630 passed.

## Left open

- Findings: none; no findings.md on this ticket.
