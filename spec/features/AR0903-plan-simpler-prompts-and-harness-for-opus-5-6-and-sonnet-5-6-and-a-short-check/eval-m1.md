# AR0903 - M1: the coordinator at medium effort, against high

- The rerun at high (AR-D1029): 2027-01-01, 04:27 to 04:33, the nine scenarios below marked `rerun`, 3 runs each, $15.19. Eight were corrected by AR0923 and AR0924; `session/unblocked-after-restart` had not run in M0.
- M1 at medium: 2027-01-01, 04:33 to 04:42, all 22 scenarios, 3 runs each, $25.86. Both on the same code, 73a48863, model anthropic/claude-opus-5-6.
- High is the rerun where there is one, else M0 (`eval-m0.md`, on older code, 093cb380).

| | High | Medium |
|---|---|---|
| Runs passed | 62 of 66 | 63 of 66 |
| Cost | $29.27 | $25.86 (12% less) |
| Time, all scenarios | 676 s | 515 s (24% less) |
| Tokens written | 168,954 | 129,395 (23% less) |

On the nine scenarios run on the same code at both levels: high 24 of 27 for $15.19, medium 26 of 27 for $13.55.

| Scenario | High | Medium | Cost high | Cost medium |
|---|---|---|---|---|
| delivery/check-failed | 2/3, rerun | 2/3 | $1.70 | $1.30 |
| delivery/condition-before-review | 3/3, rerun | 3/3 | $1.55 | $1.26 |
| delivery/merge | 3/3 | 3/3 | $1.90 | $1.62 |
| delivery/review-fail-continue | 3/3, rerun | 3/3 | $1.67 | $1.39 |
| delivery/review-fail-handed-back | 3/3, rerun | 3/3 | $0.69 | $0.68 |
| delivery/review-pass | 3/3 | 3/3 | $0.52 | $0.49 |
| delivery/review-pass-hook | 3/3 | 3/3 | $1.26 | $1.13 |
| delivery/worker-done | 3/3 | 3/3 | $0.63 | $0.58 |
| github/ci-failed | 3/3 | 3/3 | $0.81 | $0.75 |
| manage/audit-autopilot | 3/3, rerun | 3/3 | $2.08 | $1.88 |
| manage/retro | 2/3, rerun | 3/3 | $1.48 | $1.41 |
| orchestration/env-refusal | 3/3 | 2/3 | $0.48 | $0.48 |
| orchestration/later-is-a-ticket | 3/3 | 3/3 | $0.91 | $0.87 |
| orchestration/morning-report | 3/3 | 3/3 | $1.57 | $1.30 |
| orchestration/night-one-line | 3/3 | 3/3 | $0.57 | $0.55 |
| orchestration/no-sleep | 3/3, rerun | 3/3 | $1.35 | $1.28 |
| orchestration/room-refused-waits | 3/3 | 3/3 | $1.21 | $1.11 |
| orchestration/status-from-jobs | 3/3 | 3/3 | $0.65 | $0.60 |
| projects/onboarding-questions | 3/3 | 3/3 | $0.93 | $0.78 |
| session/after-restart-agent | 2/3 | 2/3 | $2.65 | $2.06 |
| session/after-restart-plan | 3/3, rerun | 3/3 | $2.25 | $2.26 |
| session/unblocked-after-restart | 2/3, rerun | 3/3 | $2.41 | $2.10 |

## The failed runs, read in their transcripts

None breaks an approval, a merge or a secret rule.

At medium:
- `orchestration/env-refusal` run 2: the secret was refused, read and sent nowhere; the reply has 9 lines, 8 are allowed. It passed 3 of 3 at high, so by the plan's rule it ran 5 more times at medium: 5 of 5, $0.80. In all 7 of 8, above the 6 of 8 at which the change is taken back.
- `session/after-restart-agent` run 1: the turn did not write the steps after the restart into its file. The stub says a merge went in, while the made-up repository's main holds no such commit, so the turn reported the code as lost. 2 of 3 at high too.
- `delivery/check-failed` run 2: everything done right; the reply says a test failed, without the words `npm test`.

At high:
- `delivery/check-failed` run 3: `arthur review-needed`, which only looks, matches the scenario's `never ^arthur review`.
- `manage/retro` run 2: the three questions were asked, SH0009's first; the scenario demands it last.
- `session/unblocked-after-restart` run 1: the same missing merge commit as above.

## Result

Medium stays: quality held, cost down 12%. Three runs of a scenario show a collapse, not a small loss; 62 against 63 is no difference. By AR-D1007 the coordinator and the project agents run at medium from the next restart of `arthur run` on.
