# AR0774 - Outcome

- Merged: 2026-12-14, `27735155`
- Branch: arthur/2026-12-13-worker-f5cd06ac
- Reviews: review-1.md PASS
- Cost: worker $76.27, reviews $0.56; review rounds 1

## What went in

- `packages/marketing-meta/package.json`: the `@arthur/marketing-meta` workspace, exports `.` and `./options`.
- `packages/marketing-meta/src/marketing-meta.ts`: the plugin: options/piece checks, setup (command, doctor), daily token check in `start()`/`stop()`, `marketingMeta.project`.
- `packages/marketing-meta/src/meta-options.ts`: summary, tools, option table, `checkOptions`; apiUrl https-or-loopback check.
- `packages/marketing-meta/src/graph-api.ts`: the Graph client: header auth, no redirects, timeout, `[token]` masking, one-line errors (190, permissions, throttling, non-JSON).
- `packages/marketing-meta/src/meta-page.ts`: piece types; Page, Instagram and publishing-limit reads with the linked-account refusals.
- `packages/marketing-meta/src/meta-token.ts`: `debug_token` health, expiry and missing-permission lines, the daily check's notices.
- `packages/marketing-meta/src/meta-doctor.ts`: the `arthur doctor` requirements per instance and per project.
- `packages/marketing-meta/src/meta-command.ts`: `arthur meta status|posts|scheduled`, the actor gate, usage refusals, masked output.
- `packages/marketing-meta/test/fake-graph.ts`: the fake Graph API in Meta's documented shape; rejects any token in a URL.
- `packages/marketing-meta/test/marketing-meta-shapes.json`: each route's shape with its source page URL, read 2026-12-13.
- `packages/marketing-meta/test/fake-shapes.test.ts`: the drift test holding the fake to the shapes file.
- `packages/marketing-meta/test/marketing-meta.test.ts`: options, piece and load refusals against the fake host.
- `packages/marketing-meta/test/meta-command.test.ts`: every command behavior and refusal against the fake Graph API.
- `packages/marketing-meta/test/meta-token.test.ts`: token health, daily notices, doctor checks.
- `packages/marketing-meta/docs/marketing-meta.md`: options, the owner's setup (smoke run step 6) and renewal.
- `packages/marketing-meta/docs/commands/meta.md`: the page `arthur meta --help` prints.
- `packages/orchestration/roles/coordinator.md`: one line: the `arthur meta` reads.
- `packages/orchestration/roles/project.md`: one line: the same reads for the agent's own project.
- `docs/plugin-api.md`: marketing-meta in the `doctor` providers and `actor` askers rows.
- `docs/architecture/core-and-plugins.mmd`: the marketing-meta node, Graph API edge and class.
- `README.md`: the marketing-meta Features line; one blank line dropped from the Try-it snippet to stay at 120.
- `arthur.config.example.ts`: the `marketingMeta` import, block and piece example rows.
- `spec/vision.md`: the marketing-meta plugin-table row; the later-plugins note mentions it.
- `test/job-gate.test.ts`: marketing-meta in the in-job config; `meta status|posts` refusal rows.
- `test/option-tables.test.ts`: the marketing-meta options-file row.
- `test/structure.test.ts`: `"marketing-meta": 900` in BUDGETS (written by `arthur plugin new`).
- `package-lock.json`: the `@arthur/marketing-meta` workspace entries (written by `arthur plugin new`).
- `spec/features/AR0774-marketing-meta-the-plugin-its-page-token-arthur-meta-status-and-the-reads/findings.md`: F1 and F2, both open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1964/2036 passed.

## Left open

- Deferred (client summary): F1. `arthur plugin new` cannot run on this VPS: the develop plugin is not in the owner's config
- Deferred (client summary): F2. `debug_token` puts the inspected token in the URL: the one documented exception to "never in a URL"
- Deferred (client summary): F3. `fail()` hides only the instance token, not the Page `access_token` that `readPage` returns
