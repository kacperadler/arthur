# AR0769 - Outcome

- Merged: 2026-12-12, `c9e05b2f`
- Branch: arthur/2026-12-12-worker-2251f8c2
- Reviews: none
- Cost: worker $1.12, reviews $0.00; review rounds 0

## What went in

- `packages/dokploy/src/dokploy.ts`: registers `dokploy` with `loggedWords: 3`; its comment says a value typed by mistake, in either typo shape, comes after the 3 logged words.
- `packages/dokploy/test/dokploy-setup.test.ts`: the CLI test also runs `env <app> set NAME=value` and `env set NAME value`, expects each `command-ran` to keep 3 words, Dokploy to get no request, and no secret in any line of `events.jsonl`.
- `packages/dokploy/docs/commands/dokploy.md`: says the logs keep three words, with examples of what each typo shape logs; the `env set` refusal says the logs keep `env <app> set`.
- `docs/plugin-api.md`: the AR0764 entry says dokploy sets 3 (4 until AR0769).
- `spec/roadmap.md`: the dokploy entry lists AR0769 and says `command-ran` keeps three words, so neither the variable's name nor a value in either typo shape is logged.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1925/1997 passed.

## Left open

- Findings: none; no findings.md on this ticket.
