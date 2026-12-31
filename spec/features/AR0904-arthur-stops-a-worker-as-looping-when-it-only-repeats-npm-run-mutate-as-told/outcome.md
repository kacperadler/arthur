# AR0904 - Outcome

- Merged: 2026-12-31, `930f7a09`
- Branch: arthur/2026-12-30-worker-625a82b9
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $2.85, reviews $1.34; review rounds 2

## What went in

- packages/core/docs/commands/spawn.md: says a failed call counts toward `limit: loop` only when its output repeats, and which of omp's own words are left out.
- packages/core/src/agent-stream.ts: a tool's end event also carries the text of its result, `output`.
- packages/core/src/run-record.ts: counts a failed call as repeated only when the call and its output, without omp's own varying words, equal the last one's.
- packages/core/test/limits.test.ts: a job whose same failed call prints something new each time ends `finished` with its final message.
- packages/core/test/run-record.test.ts: covers moving, repeated and alternating outputs, each omp wording left out, successful calls that print the same, and how the stream reads a result's text.
- spec/features/AR0904-arthur-stops-a-worker-as-looping-when-it-only-repeats-npm-run-mutate-as-told/findings.md: finding F1, open.
- spec/roadmap.md: entry 12 says the loop needs the same output, and what is left out of the comparison.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2559/2632 passed.

## Left open

- Deferred (client summary): F1. A failed command that prints its own timings is never a loop
