# SH0004 - Review 2

- Job: 2026-10-21-review-1c2d3e4f
- Branch: arthur/2026-10-21-worker-7b2e4d11
- Verdict: FAIL

## Final message

The total is rounded once now, but down, where the receipt rounds half up: a cart of 0.25 shows 0.30, its receipt 0.31.

**Findings**

1. `src/cart.ts:44`: round half up, as `src/receipt.ts:20` does.

**Checks I ran**

- `npm test`: 50/50

FAIL
