# AR0832 - Review 1

- Job: 2026-12-29-review-a0799b9a
- Branch: arthur/2026-12-29-worker-20f7246c
- Commit reviewed: 7e02aa6d82e8e5485da0df5297e1290bf28b3f8a
- Verdict: PASS

## Final message

No findings: the branch does what the ticket asks.

- **Role line:** `packages/orchestration/roles/project.md:72` no longer says a marketing plugin is to come. It covers each Done means point:
  - the plugin the project's file names, with `arthur meta` and its help for each verb;
  - the agent's own project alone;
  - every write only on the owner's recorded word;
  - drafts and tickets where the project names no Meta accounts.
- **Rest of the section:** no other rule changed.
- **The added bracket:** the ticket did not ask for it, but it matches `packages/marketing-meta/docs/commands/meta.md`. `ads create` and `ads add` make only paused objects without a decision, and `ads discard` deletes only a campaign that was never started. Without the bracket, the line would contradict the help it cites.
- **Roadmap edit outside Scope In:** `spec/roadmap.md:1288` stated the same old rule, so the project's criteria require the change, and the final message gives the reason. Removing the "routing by `job`" claim is also right. The plugin's four `coordinator-message` emits (`ads-send.ts:60`, `ads-watch.ts:74`, `instagram-slots.ts:43` and `:70`) carry `project` and no `job`.
- **F1 in `findings.md`:** it holds up in the code. `inbox.ts:84` passes `data.job` to `ownerOf`, which falls back to the project's session when no job is named.
- **Stale text:** the old rule is left only in this ticket and in the AR0214 plan, which are both records. No test or TypeScript file pins the role line.

## Notes

- (minor) spec/roadmap.md:1288: The roadmap line omits the paused exception. It says "each write on the owner's recorded word as `arthur meta --help` says", while the role line spells out that paused creation and discarding need no decision. The pointer to the help covers it.

## Checks

All ran on 7e02aa6d.

- **`npm run check && npm test`:** `tsc` printed no errors. 2568 tests: 2502 passed, 0 failed, 66 skipped. The skip reasons shown were no systemd user manager or no Unix sockets in this sandbox. The counts match the worker's.
- **`npm run mutate`:** `0 mutants, 0 caught, 0 survived`. The range changes only Markdown, so there was no condition to mutate by hand.
- **`npx arthur meta --help`:** not confirmed. It answered `unknown command meta` (exit 2), because this checkout has no `arthur.config.ts`. I checked the line against `meta.md` and the plugin's source instead.
- **Stale-text search:** `git grep -nF` over `*.md`, `*.ts` and `*.mmd` for `drafts and tickets`, `marketing plugin`, `marketing agent`, `arthur meta --help`, `Several agents in one project` and `until a marketing`. No current doc, role or comment still states the old rule.
- **Range and tree:** three files changed, as the worker listed, and the checkout is clean.

PASS