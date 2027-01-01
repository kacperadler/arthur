# AR0899 - Outcome

- Merged: 2027-01-01, `5f033158`
- Branch: arthur/2027-01-01-worker-2b4250ed
- Reviews: review-1.md PASS
- Cost: worker $5.90, reviews $1.56; review rounds 1

## What went in

- .agents/arthur/criteria/autopilot.md: its list of autopilot's checks names the `Source: written by ...` rule
- README.md: the t3code line says a thread can hand over a new ticket that waits for the owner
- arthur.config.example.ts: the t3code comment says the same
- arthur.mmd: the t3code box names the ticket hand-over
- docs/architecture/core-and-plugins.mmd: the t3code box names the ticket hand-over
- docs/plugin-api.md: t3code is listed among the plugins that send `coordinator-message`
- docs/setup.md: the T3 Code paragraph names the ticket hand-over
- packages/orchestration/criteria/autopilot.md: its list of autopilot's checks names the new rule
- packages/orchestration/docs/commands/coordinator.md: the Autopilot rules hold the new one with its refusal text
- packages/orchestration/src/autopilot.ts: refuses to pre-approve a ticket whose Decisions say `Source: written by ...`, and reads the kind through `goalKind`
- packages/orchestration/test/autopilot.test.ts: tests that refusal, alone and beside a finding, and that an ordinary ticket still passes
- packages/t3code/docs/commands/mcp.md: documents `ticket_new`, its answer, message and refusals, an `Effort:` item in `goal` among them
- packages/t3code/docs/t3code.md: says what is built so far and adds `ticket_new` to the real-thread check
- packages/t3code/src/hand-over.ts: new, the `ticket_new` tool with its checks, the ticket's text and the message; refuses a `Kind:`, `Plan:` or `Effort:` list item in `goal`
- packages/t3code/src/mcp-server.ts: a tool can say it writes, which the tool list shows; `secretForms` is shared
- packages/t3code/src/read-tools.ts: the choice of a thread's project is exported as `threadProject`
- packages/t3code/src/t3code.ts: serves `ticket_new` beside the read tools; its summary names it
- packages/t3code/test/client.ts: the test client's type knows a tool's annotations
- packages/t3code/test/hand-over.test.ts: new, tests `ticket_new`, each refusal and each limit, the `Effort:` spellings included
- packages/t3code/test/mcp-server.test.ts: tests the hints of a tool that writes and of one that reads
- packages/t3code/test/t3code.test.ts: the exact tool list, the summary, and a hand-over through the real CLI with its log
- spec/features/AR0899-t3code-plugin-ticket-new-hands-arthur-a-new-ticket-from-a-t3-code-thread-always/findings.md: new, holds F1 and F2
- test/t3-thread.test.ts: tests with the real plugins that a handed-over ticket is not pre-approved

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2711/2784 passed.

## Left open

- Deferred (client summary): F1. A comment in a handed-over text is hidden from an owner who reads the ticket rendered
- Deferred (client summary): F2. A goal can still hold a wording of Effort that refuses the ticket's worker
