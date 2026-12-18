# AR0823 - Outcome

- Merged: 2026-12-19, `8c724e23`
- Branch: arthur/2026-12-18-worker-f3bf5ddf
- Reviews: review-1.md PASS
- Cost: worker $0.69, reviews $0.42; review rounds 1

## What went in

- test/mutate.ts: the SCOPE script exits 125 on any failure before it execs node (import, ABI read, ruleset, the exec), so mutate refuses with exit 2 instead of counting every mutant as caught. The comment and the refusal message now say the scope "could not be set".
- test/mutate.test.ts: a new test covers a scope script that fails at the import, the ABI read, the exec and (from ABI 6) the ruleset, each ending mutate refused with the file restored, a clean tree and no temp folder. The real python3 for the shim is resolved on any Linux host, and the existing refusal test expects the new message.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2137/2210 passed.

## Left open

- Findings: none; no findings.md on this ticket.
