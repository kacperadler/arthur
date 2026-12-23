# AR0841 - Review 1

- Job: 2026-12-23-review-07102cc9
- Branch: arthur/2026-12-23-worker-28709be4
- Commit reviewed: 11c3ad77911c90465f1a8378b87fd1b70cf5f74f
- Verdict: PASS

## Final message

No blocking findings. The branch does what each Done means point asks:

- **Refused funds:** the doctor's account line is `missing: prepaid funds unreadable: <refusal>; in Business Settings assign the system user the ad account with the task that grants MANAGE`. The advice to make a new token is gone from it.
- **Unknown funds:** the line is `missing: prepaid funds unknown: ...`, with its own test rows.
- **Unchanged lines:** a prepaid account with readable funds stays `ok (...)`, and a non-prepaid account's line and the `arthur meta ads status` text are as before.
- **Docs:** `marketing-meta.md` and `meta.md` describe the new behavior. I found no stale statement elsewhere.
- **`graph-api.ts` (outside Scope In):** the final message gives the reason. The refusal text is identical, and the new `cause: "denied"` changes nothing for the other readers of `cause` (`instagram-post.ts`, `instagram-slots.ts`, `meta-post.ts`, `meta-writes.ts`).
- **Line budget:** 2048 is exact, and `meta-ads.ts` stays green. The ticket's Decisions on main do not record the raise yet, as the worker's message says.

**Not confirmed:** I could not reproduce the worker's run "through the real CLI". `packages/core/src/cli.ts:34` refuses `arthur doctor` inside a job, and mine was refused. `arthur meta` is documented as refused there too. The message does not say how the worker's run got past that. The doctor text it quotes matches what I got from the same check on the fake host.

## Notes

- (minor) packages/marketing-meta/src/meta-ads.ts:64: a cut inside the separator leaves a fragment. When Meta's message is about 232 to 247 characters (for a project named `shop`), the 300-character limit falls inside `; the token lacks`, so the line reads `...; the toke; in Business Settings assign ...`. The right step is still named and no new-token advice appears.
- (minor) packages/marketing-meta/src/meta-ads.ts:43: the comment describing `money()` now sits above `type Money`, not above the function.

## Checks

All on 11c3ad77911c90465f1a8378b87fd1b70cf5f74f:

- **`npm run check && npm test`:** `tsc` printed no errors; 2272 tests, 2206 pass, 0 fail, 66 skipped. The skip reasons shown are no systemd user manager and refused Unix sockets.
- **`npm run mutate`:** `45 mutants, 45 caught, 0 survived`.
- **Changes by hand, each against `meta-ads.test.ts`:** all five gave 13 pass, 1 fail (the AR0841 test), and each was restored:
  - the base's `meta-ads.ts` put back
  - any `cause` naming the MANAGE step
  - the new-token advice kept
  - unknown funds left `ok`
  - the `denied` cause removed
- **Budget set to 2047:** the structure test fails with `has 2048 source lines, over its line budget of 2047`; restored.
- **Throwaway probe of the doctor's check on the fake host and fake Graph API:** refusals with messages of many lengths, one containing the separator and one echoing the ads token. Every line named the MANAGE step, and the token printed as `[token]`. The probe is removed.
- **`arthur doctor` in a temporary folder:** refused inside a job, so not exercised. `arthur meta ads status` did not run there either, because my temporary config did not load.
- **`git status --short` at the end:** empty.

PASS