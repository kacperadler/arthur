# AR0833 - Outcome

- Merged: 2026-12-21, `06cbaf1d`
- Branch: arthur/2026-12-20-worker-f578bbcf
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $7.15, reviews $1.77; review rounds 2

## What went in

- package-lock.json: links the new `@arthur/umami` workspace package.
- test/structure.test.ts: gives the umami package its first line budget, `umami: 650`.
- test/option-tables.test.ts: checks umami's options file and plugin with every other plugin's.
- docs/plugin-api.md: lists umami as a provider of `doctor` and a user of `actor` (`arthur umami`, who may run it).
- packages/umami/package.json: the package, exporting `./src/umami.ts` and `./options` → `./src/umami-options.ts`, with no dependencies.
- packages/umami/src/umami.ts: the plugin. It checks the piece, builds instances, registers `arthur umami` and provides its doctor lines; also the `umami.project(...)` helper.
- packages/umami/src/umami-options.ts: the option table, `checkOptions`, the url check copied from dokploy, and `TIMEOUT_SECONDS` (30).
- packages/umami/src/umami-api.ts: the GET-only client with one-line errors; the key check at load; `UUID`; `field`; and `text(value, token)`, which cleans, then hides the key, then cuts.
- packages/umami/src/umami-doctor.ts: the `umami (<label>)` and `umami site (<project>)` lines, none critical, the key hidden.
- packages/umami/src/umami-command.ts: `arthur umami sites` (own and team websites without duplicates, a 100 cap with `and N more`, refused for agents, the key hidden) and the usage line.
- packages/umami/docs/umami.md: the plugin page: setup with a view-only user, options, and refusals at load.
- packages/umami/docs/commands/umami.md: what `arthur umami --help` prints: who runs it, `sites`, how Umami's text is cleaned and the key hidden, Umami's errors and the doctor lines.
- packages/umami/test/fake-umami.ts: the fake Umami v3.4.1 server (`node:http`, a port the OS picks) with scripted failures.
- packages/umami/test/umami-shapes.json: the recorded answer shapes, each with its docs.umami.is or v3.4.1 source.
- packages/umami/test/fake-shapes.test.ts: the drift test that holds the fake to the recorded shapes.
- packages/umami/test/umami.test.ts: tests for the options, the key and piece refusals at load, every client failure (a key split by a control or direction character, and one across the cut, included), and the doctor lines.
- packages/umami/test/umami-command.test.ts: tests for `sites`: no duplicates, the 100 cap, no websites, a team id that is not a UUID, several instances, agents refused, usage, and the key written `[token]` in every form.
- spec/features/AR0833-umami-t1-the-umami-plugin-its-options-a-get-only-client-its-doctor-lines-and/findings.md: F1, open: dokploy and marketing-meta hide the token before cleaning, so a server's text can rebuild it.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2197/2270 passed.

## Left open

- Deferred (client summary): F1. dokploy and marketing-meta hide the token before they drop control characters, so a server's text can rebuild it
