# AR0886 - Outcome

- Merged: 2026-12-29, `21a08cfa`
- Branch: arthur/2026-12-29-worker-1490ddbf
- Reviews: review-1.md PASS
- Cost: worker $0.55, reviews $0.51; review rounds 1

## What went in

- packages/speak/test/chatterbox.test.ts: only the hanging Chatterbox run has a 1 s limit; the runs that end by themselves have 60 s.
- spec/features/AR0886-a-chatterbox-test-gives-fakes-that-fail-by-themselves-only-1-s-so-it-fails-on-a/findings.md: new file; F1 records the other tests that fail under load with a 1 s limit.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2494/2567 passed.

## Left open

- Deferred (client summary): F1. Tests of other plugins also give fakes that end by themselves only 1 s
