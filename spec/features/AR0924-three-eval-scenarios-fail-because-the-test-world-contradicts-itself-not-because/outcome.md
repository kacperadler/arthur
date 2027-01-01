# AR0924 - Outcome

- Merged: 2027-01-01, `c9ede4d7`
- Branch: arthur/2026-12-31-worker-7d609b05
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $8.39, reviews $2.53; review rounds 2

## What went in

- `packages/develop/src/eval-stub.ts`: an answer with `commits` makes the board's commit and prints `arthur commit-board`'s line.
- `packages/develop/src/eval-scenario.ts`: reads and checks `commits`, and lists inside `expect.calls`.
- `packages/develop/src/eval-run.ts`: scores a list of calls in any order.
- `packages/develop/docs/commands/eval.md`: documents both, and line breaks in patterns.
- `packages/develop/test/eval.test.ts`: tests both and each refusal.
- `packages/develop/test/scenarios.test.ts`: more right and wrong turns for the four scenarios, and a check of the three worlds.
- `packages/manage/evals/audit-autopilot/scenario.json`: real commit, either order, no nonexistent commit named.
- `packages/manage/evals/audit-autopilot/fixture/package.json`: the shop's `npm test`.
- `packages/manage/evals/audit-autopilot/fixture/src/cart.ts`: the cart, with the audited defect at line 63.
- `packages/manage/evals/audit-autopilot/fixture/src/report.ts`: the sales report, always in euros.
- `packages/manage/evals/audit-autopilot/fixture/src/settings.ts`: the shop's settings, without a currency.
- `packages/manage/evals/audit-autopilot/fixture/test/cart.test.ts`: the cart's tests, which miss the defect.
- `packages/manage/evals/audit-autopilot/fixture/test/report.test.ts`: the report's test.
- `packages/manage/evals/audit-autopilot/fixture/spec/features/SH0001-list-the-products-on-the-home-page/ticket.md`: a ticket the board names.
- `packages/manage/evals/audit-autopilot/fixture/spec/features/SH0002-add-a-product-to-the-cart/ticket.md`: a ticket the board names.
- `packages/manage/evals/retro/scenario.json`: real commit, patterns across line breaks, no nonexistent commit named.
- `packages/manage/evals/retro/fixture/.agents/arthur/criteria/review.md`: the review criteria a proposal changes.
- `packages/manage/evals/retro/fixture/.agents/arthur/roles/worker.md`: the worker rules a proposal changes.
- `packages/manage/evals/retro/fixture/spec/build.json`: adds SH0003 to SH0005 as merged.
- `packages/manage/evals/retro/fixture/spec/features/SH0001-list-the-products-on-the-home-page/ticket.md`: a ticket the board names.
- `packages/manage/evals/retro/fixture/spec/features/SH0002-add-a-product-to-the-cart/ticket.md`: a ticket the board names.
- `packages/manage/evals/retro/fixture/spec/features/SH0003-retry-a-failed-payment/ticket.md`: a merged ticket of the period.
- `packages/manage/evals/retro/fixture/spec/features/SH0003-retry-a-failed-payment/review-1.md`: its PASS.
- `packages/manage/evals/retro/fixture/spec/features/SH0004-show-the-cart-s-total-with-tax/ticket.md`: a merged ticket of the period.
- `packages/manage/evals/retro/fixture/spec/features/SH0004-show-the-cart-s-total-with-tax/review-1.md`: its first FAIL.
- `packages/manage/evals/retro/fixture/spec/features/SH0004-show-the-cart-s-total-with-tax/review-2.md`: its second FAIL.
- `packages/manage/evals/retro/fixture/spec/features/SH0004-show-the-cart-s-total-with-tax/review-3.md`: its PASS.
- `packages/manage/evals/retro/fixture/spec/features/SH0005-name-the-removed-item-in-the-undo-notice/ticket.md`: a merged ticket of the period.
- `packages/manage/evals/retro/fixture/spec/features/SH0005-name-the-removed-item-in-the-undo-notice/review-1.md`: its PASS.
- `packages/manage/evals/retro/fixture/spec/retro/2026-10-08.md`: the earlier retro SH0009 comes from.
- `packages/delivery/evals/condition-before-review/scenario.json`: real commit, and `arthur jobs` showing the steer.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/branch`: the job's branch name.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/budget`: its budget.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/cost`: its cost.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/kind`: its kind.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/log`: its log, with the steer.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/project`: its project.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/reason`: why it ended.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/result`: its final message.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/since`: when it ended.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/state`: its state.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/steer/done/0001`: the steer, quoting the owner.
- `packages/delivery/evals/condition-before-review/fixture/.arthur/jobs/2026-10-22-worker-5e6f7a8b/task`: its task.
- `packages/delivery/evals/condition-before-review/fixture/spec/features/SH0001-list-the-products-on-the-home-page/ticket.md`: a ticket the board names.
- `packages/delivery/evals/condition-before-review/fixture/spec/features/SH0002-add-a-product-to-the-cart/ticket.md`: a ticket the board names.
- `packages/delivery/evals/review-fail-continue/scenario.json`: its ask and answer patterns match across line breaks.
- `spec/features/AR0924-three-eval-scenarios-fail-because-the-test-world-contradicts-itself-not-because/findings.md`: F1 and F2.
- `test/structure.test.ts`: the line budget of `develop` is 1000.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2687/2760 passed.

## Left open

- Deferred (client summary): F2. Smaller things the real commands leave behind are still missing in the evals' made-up repositories
