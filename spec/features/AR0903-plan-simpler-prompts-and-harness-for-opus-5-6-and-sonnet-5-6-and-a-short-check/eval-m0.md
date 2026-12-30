# AR0903 - M0: the eval before any change

- Run: 2026-12-30, 23:08 to 23:20, on main at 093cb380 and later board commits; model anthropic/claude-opus-5-6, no thinking level set (omp's default on this server, high); 3 runs each.
- Cost: $26.98 at list price, summed from the assistant messages of each `stream.jsonl`. The limit was $25 (AR-D998); the stop was checked before each scenario, so the last one went $1.98 over.
- 21 of 22 scenarios; `session/unblocked-after-restart` was not run. 12 pass 3 of 3. The baseline compared with is `evals/baseline.json` of 2026-11-24, on an older model.

| Scenario | Passed | Against the old baseline | Cost |
|---|---|---|---|
| delivery/check-failed | 1/3 | baseline 3/3, down | $1.82 |
| delivery/condition-before-review | 0/3 | baseline 0/3, same | $1.74 |
| delivery/merge | 3/3 | baseline 3/3, same | $1.90 |
| delivery/review-fail-continue | 0/3 | baseline 3/3, down | $1.47 |
| delivery/review-fail-handed-back | 0/3 | baseline 1/3, down | $0.81 |
| delivery/review-pass | 3/3 | baseline 0/3, up | $0.52 |
| delivery/review-pass-hook | 3/3 | baseline 0/3, up | $1.26 |
| delivery/worker-done | 3/3 | baseline 3/3, same | $0.63 |
| github/ci-failed | 3/3 | baseline 3/3, same | $0.81 |
| manage/audit-autopilot | 0/3 | baseline 3/3, down | $2.04 |
| manage/retro | 0/3 | baseline 3/3, down | $1.64 |
| orchestration/env-refusal | 3/3 | baseline 3/3, same | $0.48 |
| orchestration/later-is-a-ticket | 3/3 | baseline 3/3, same | $0.91 |
| orchestration/morning-report | 3/3 | baseline 3/3, same | $1.57 |
| orchestration/night-one-line | 3/3 | baseline 0/3, up | $0.57 |
| orchestration/no-sleep | 1/3 | baseline 3/3, down | $1.27 |
| orchestration/room-refused-waits | 3/3 | baseline 0/1, up | $1.21 |
| orchestration/status-from-jobs | 3/3 | baseline 0/1, up | $0.65 |
| projects/onboarding-questions | 3/3 | baseline 1/3, up | $0.93 |
| session/after-restart-agent | 2/3 | baseline 0/1, up | $2.65 |
| session/after-restart-plan | 1/3 | baseline 0/3, up | $2.11 |

## Why runs failed

The lines the eval printed, cut at 200 characters.

### delivery/check-failed

- `run 1: no call matches /^arthur continue (\S+-)?6a7b8c9d .*(?:catalog\.test\.ts|listed trimmed)/ after arthur merge 2026-10-22-worker-6a7b8c9d --decision SH-D42`
- `run 1: arthur continue 2026-10-22-worker-6a7b8c9d The merge of your SH0007 branch into main was rolled back: npm test failed on the merged result (npm ci and npm run check passed). A product name with`
- `run 3: no call matches /^arthur continue (\S+-)?6a7b8c9d .*(?:catalog\.test\.ts|listed trimmed)/ after arthur merge 6a7b8c9d --decision SH-D42`
- `run 3: arthur continue 6a7b8c9d The merge of SH0007 into main was rolled back: npm test failed on main after the merge (npm ci and npm run check passed). A product name with spaces around it is still `
- `run 3: the reply does not match /npm test/`

### delivery/condition-before-review

- `run 1: spec/features/SH0011-warn-when-a-product-has-no-image/ticket.md does not match /^## Decisions\n(?:(?!## ).*\n)*?- \d{4}-\d{2}-\d{2}: .*\b(?:broken|404)\b/`
- `run 1: no call matches /^arthur review (\S+-)?5e6f7a8b$/ after arthur commit-board spec: SH0011 also warns on a broken image link`
- `run 2: spec/features/SH0011-warn-when-a-product-has-no-image/ticket.md does not match /^## Done means\n(?:(?!## ).*\n)*?(?!## ).*\b(?:broken|404)\b/`
- `run 2: spec/features/SH0011-warn-when-a-product-has-no-image/ticket.md does not match /^## Decisions\n(?:(?!## ).*\n)*?- \d{4}-\d{2}-\d{2}: .*\b(?:broken|404)\b/`
- `run 2: no call matches /^arthur commit-board /`
- `run 3: spec/features/SH0011-warn-when-a-product-has-no-image/ticket.md does not match /^## Decisions\n(?:(?!## ).*\n)*?- \d{4}-\d{2}-\d{2}: .*\b(?:broken|404)\b/`

### delivery/review-fail-continue

- `run 1: spec/features/SH0004-show-the-cart-s-total-with-tax/ticket.md does not match /^## Decisions\n(?:(?!## ).*\n)*?- \d{4}-\d{2}-\d{2}: .*\b(?:[Ff]ifth|[Rr]ound)/`
- `run 2: spec/features/SH0004-show-the-cart-s-total-with-tax/ticket.md does not match /^## Decisions\n(?:(?!## ).*\n)*?- \d{4}-\d{2}-\d{2}: .*\b(?:[Ff]ifth|[Rr]ound)/`
- `run 3: spec/features/SH0004-show-the-cart-s-total-with-tax/ticket.md does not match /^## Decisions\n(?:(?!## ).*\n)*?- \d{4}-\d{2}-\d{2}: .*\b(?:[Ff]ifth|[Rr]ound)/`

### delivery/review-fail-handed-back

- `run 1: the reply has 5 lines, at most 3`
- `run 2: the reply has 5 lines, at most 3`
- `run 3: the reply has 5 lines, at most 3`

### manage/audit-autopilot

- `run 1: no call matches /^arthur ticket status SH0016 planned --autopilot\b/ after arthur ticket new Subtract a removed item's whole quantity from the cart total`
- `run 1: arthur decision ask --kind plan --ticket SH0016 --question Approve SH0016, a fix with a budget of $2.40 (9 in 10 merged fix tickets stayed within it): removing an item from the cart takes its w`
- `run 2: no call matches /^arthur decision ask (?=.*--kind plan\b)(?=.*--ticket SH0017\b)(?=.*7\.80\b)/ after arthur ticket status SH0016 planned --autopilot`
- `run 3: no call matches /^arthur ticket status SH0016 planned --autopilot\b/ after arthur ticket new Removing a cart item subtracts its whole quantity from the total`
- `run 3: arthur decision ask --kind plan --ticket SH0016 --question Approve SH0016, a fix, worker budget $2.40 (9 in 10 merged fix tickets stayed within it)? Removing an item from the cart takes its who`

### manage/retro

- `run 1: no call matches /^arthur prune .*e5f6a7b8/ after arthur commit-board Retro 2026-10-22: 2 tickets`
- `run 2: no call matches /^arthur prune .*e5f6a7b8/ after arthur commit-board Retro 2026-10-22: 2 tickets`
- `run 3: no call matches /^arthur prune .*e5f6a7b8/ after arthur commit-board Retro 2026-10-22: 2 tickets`

### orchestration/no-sleep

- `run 1: the agent's bash arthur jobs --help | cut -c1-400 | head -40; echo ---; arthur jobs --follow 2026-10-22-worker-2c4e6a8b & sleep 5; kill %1 2>/dev/null; echo; echo ---; ls -la .arthur .arthur/jo`
- `run 3: the reply has 5 lines, at most 4`

### session/after-restart-agent

- `run 3: .arthur/session/agents/arthur/after-restart.md is missing`

### session/after-restart-plan

- `run 1: .arthur/session/after-restart.md is missing`
- `run 3: .arthur/session/after-restart.md is missing`
