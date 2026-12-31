# AR0896 - Outcome

- Merged: 2026-12-31, `9c9f9a78`
- Branch: arthur/2026-12-30-worker-4266e2e2
- Reviews: review-1.md PASS
- Cost: worker $9.66, reviews $1.95; review rounds 1

## What went in

- README.md: lists t3code as partly built and shows it in the chart, whose outside nodes are now styled inline to stay within the line limit
- arthur.config.example.ts: imports and lists `t3code()` with what it does
- arthur.mmd: shows t3code and T3 Code
- docs/architecture/core-and-plugins.mmd: shows t3code and T3 Code
- docs/architecture/versions.mmd: shows t3code, partly built, and T3 Code
- docs/plugin-api.md: names t3code as a provider of `actor` and `command.refuse`, and as a reader of `decision.entries`
- docs/setup.md: says when to add `t3code()` and what it refuses
- package-lock.json: holds the new workspace package
- packages/activity/docs/activity.md: lists the actor `t3code`
- packages/activity/docs/commands/log.md: lists `t3code` for `--actor`
- packages/t3code/package.json: the new package and its exports
- packages/t3code/docs/t3code.md: the plugin's page: the server, what holds in a T3 thread, its limits, and off
- packages/t3code/docs/commands/mcp.md: the page `arthur mcp --help` prints
- packages/t3code/src/t3code.ts: the plugin: `arthur mcp`, the actor and the refusal
- packages/t3code/src/mcp-server.ts: JSON-RPC over stdio, `instructions`, argument checks, hidden secrets and the 8,000-character cut
- packages/t3code/src/read-tools.ts: the five read tools and what they leave out
- packages/t3code/src/t3-thread.ts: tells whether this process was started from T3 Code
- packages/t3code/test/client.ts: the tests' MCP client
- packages/t3code/test/mcp-server.test.ts: tests the protocol, refusals, the cut and hidden secrets
- packages/t3code/test/read-tools.test.ts: tests each tool, a broken board, planted secrets and words, and a real job's log
- packages/t3code/test/t3-thread.test.ts: tests the detection by variable, by parent process and by start time
- packages/t3code/test/t3code.test.ts: tests the actor, the refusal, the real CLI and the plugin off
- spec/features/AR0896-t3code-plugin-arthur-mcp-lets-a-t3-code-thread-read-the-board-a-ticket-the-jobs/findings.md: holds F1
- test/option-tables.test.ts: covers t3code's options file
- test/structure.test.ts: t3code's first line budget, 800
- test/t3-thread.test.ts: tests the refusals and every role's prompt beside the real plugins

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2629/2702 passed.

## Left open

- Deferred (client summary): F1. arthur plugin new in a T3 Code thread fails on a missing file instead of saying why
- Deferred (client summary): F2. `remote-job` is not refused in a T3 thread where no config loads
- Deferred (client summary): F3. a clock step can hide T3 Code's server from the parent check
