# AR0871 - Review 1

- Job: 2026-12-25-review-eb6e6b0f
- Branch: arthur/2026-12-25-worker-a1314e9b
- Commit reviewed: 8ef9f9c8729ac1eadd2ec996e5a0901c33f2ed16
- Verdict: PASS

## Final message

No finding blocks the merge.

**Against the ticket**
- **Both orders:** the ticket's two values print `params: [hidden]` in either order, in the test rows and through the real CLI. With `packages/dokploy/src` from the base, the new test fails and both orders print `params: [hidden]Tail`.
- **Done means point 2:** marking every place a value stands, instead of sorting, is accepted by the Decision of 2026-12-25. It sits in `call`, so `env set`, `postgres.create` and `postgres.deploy` all get it.
- **API key:** on a write that hides values the key shows as `[hidden]`, as the same Decision says. Reads still show `[token]`.
- **Line budget:** not raised. `test/structure.test.ts` is not in the diff and passes, and no dokploy file is in yellow.
- **Files outside Scope "In":** the final message gives a reason for `dokploy-env.ts` and the command doc. The doc matches the behavior.
- **`findings.md`:** F1 (values quoted escaped or cut short) covers the one remaining gap I see in the matching.

## Notes

- (minor) packages/dokploy/src/dokploy-api.ts:53: spaces collapse in read errors too. `clean(told)` now runs without hidden values as well, so two spaces left around a dropped control character print as one. No information is lost.
- (minor) packages/dokploy/test/dokploy-setup.test.ts:253: the row `s3cr3t refused` also passes on the base. It guards the start-of-line limit and does not reproduce the bug; the worker said it was not run there.

## Checks

All on `8ef9f9c8`, unless a line says otherwise.

- **`npm run check && npm test`:** the type check passed. 2450 tests: 2384 pass, 0 fail, 66 skipped (no systemd user manager or Unix sockets in this sandbox).
- **`npm run mutate`:** 22 mutants, 18 caught, 4 survived, none `not run (time)`; it exits 1 because of the survivors. I read each one, and none changes what is hidden:
  - `dokploy-api.ts:30` reverted: only the form of the two `let` declarations.
  - `dokploy-env.ts:56` reverted: a sort and an empty filter that `call` no longer needs.
  - `at = -1`: `startsWith` clamps it to 0, and that `fill` covers nothing.
  - `at <= line.length`: no non-empty value starts at the end of the line.
- **Base source with the new test:** fails on the first six rows; the seventh passes.
- **Eight mutations by hand, with the dokploy package's tests:** all caught, each restored:
  - key never hidden
  - key always hidden
  - blank filter removed
  - values not cleaned
  - line not cleaned
  - one `[hidden]` per character
  - mark one character short
  - skip past a match
- **Fuzz of `call` against a local server:** 3000 random lines with overlapping values, spaces and control characters, compared with a separately written oracle: 0 mismatches.
- **Real CLI in a temporary folder with a local fake server:** both orders print `params: [hidden]`. A value inside the API key prints `params: [hidden] key [hidden]`. `arthur dokploy --help` exits 0 and prints the new sentence. A first try did not load the config, because it looked for the real env file, which the sandbox refuses; the rerun used its own `XDG_CONFIG_HOME`.
- **Checkout:** clean at the end, and the temporary folders are removed.

PASS