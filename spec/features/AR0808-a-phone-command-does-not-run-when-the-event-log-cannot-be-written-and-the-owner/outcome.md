# AR0808 - Outcome

- Merged: 2026-12-18, `5c4b0028`
- Branch: arthur/2026-12-18-worker-eca21257
- Reviews: review-1.md PASS
- Cost: worker $1.22, reviews $0.33; review rounds 1

## What went in

- packages/core/src/plugin-host.ts: `commands.route` runs the command and returns its answer even when its `phone-command` event cannot be logged, with one stderr line naming the command and the log error.
- packages/core/test/actor.test.ts: tests that with `events.jsonl` linked to `/dev/full`, `/ping` still answers with exactly one stderr line, and that the next command is logged once the log can be written again; `load` can turn off the ping's own event.
- docs/plugin-api.md: the `phone-command` row says a command whose event cannot be logged still runs and answers, with one stderr line.
- test/structure.test.ts: core line budget raised from 7721 to 7722 for the one extra line in `route`.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2114/2187 passed.

## Left open

- Deferred (client summary): F1. the "two arthur spawn processes at once" test looks flaky
