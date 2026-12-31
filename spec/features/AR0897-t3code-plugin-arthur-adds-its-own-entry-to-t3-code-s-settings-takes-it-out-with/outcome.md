# AR0897 - Outcome

- Merged: 2026-12-31, `427e9b71`
- Branch: arthur/2026-12-31-worker-a64c1c2b
- Reviews: review-1.md PASS
- Cost: worker $7.10, reviews $1.24; review rounds 1

## What went in

- README.md: says `arthur run` writes the t3code entry in T3 Code's settings
- arthur.config.example.ts: the `t3code()` comment names the entry and `arthur mcp remove`
- arthur.mmd: shows the settings entry between t3code and T3 Code
- docs/architecture/core-and-plugins.mmd: shows that t3code writes its entry
- docs/setup.md: says the entry is written at each start and how to take it out
- packages/core/docs/commands/doctor.md: lists `t3code settings` and `t3code entry`
- packages/t3code/docs/commands/mcp.md: documents `arthur mcp remove`, its answers and exit codes
- packages/t3code/docs/t3code.md: documents the entry, its cases, the doctor lines, the real-thread steps and turning it off
- packages/t3code/src/json-members.ts: adds or takes out one member of a JSON text in place
- packages/t3code/src/t3-settings.ts: writes, removes and checks the plugin's entry in T3 Code's settings
- packages/t3code/src/t3-thread.ts: exports `userdata`, T3 Code's own folder, used by both modules
- packages/t3code/src/t3code.ts: writes the entry at start, adds `mcp remove` and the doctor lines
- packages/t3code/test/json-members.test.ts: tests the JSON text edits on their own
- packages/t3code/test/t3-settings.test.ts: tests every file case of the plan, links, modes, simultaneous saves and the doctor lines
- packages/t3code/test/t3code.test.ts: tests the real `arthur run`, `doctor` and `mcp remove`, and the new usage line
- spec/features/AR0897-t3code-plugin-arthur-adds-its-own-entry-to-t3-code-s-settings-takes-it-out-with/findings.md: holds F1

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2648/2721 passed.

## Left open

- Deferred (client summary): F1. The t3code plugin's line budget of 800 is likely too small for its last three tickets
