# AR0759 - Review 2

- Job: 2026-12-05-review-83351df1
- Branch: arthur/2026-12-05-worker-1762c024
- Commit reviewed: 3d16dcf197080c2078c71d4b07f9beafffac3b2b
- Verdict: PASS

## Final message

PASS

No findings. Review-1's one finding is fixed, and nothing else on the branch changed since the tip it reviewed.

- **Roadmap line (`spec/roadmap.md:755`):** a word diff of `ca6da2dc..3d16dcf1` shows exactly three changes:
  - `env <app> names|set <NAME> <value>` became `names|set <NAME>`.
  - Text was added after "the value never printed": "AR0759: the value comes on standard input, never as a word, which the event and activity logs keep (one given as a word, a terminal and no input at all are refused before any request)". So the line now gives the stdin form and all three refusals.
  - Line 754 adds `AR0759` to the Tickets list.
- **No regression:** `ca6da2dc..3d16dcf1` touches only `spec/roadmap.md` and the ticket's `findings.md`, where F2 was added. No code, test or other doc changed since review-1.
- **Budget raise for outcome.md:** `test/structure.test.ts:28` raises the dokploy line budget from 887 to 899 (+12). The merge's `outcome.md` has to name it. The changed source files are well inside green: `dokploy-env.ts` has 60 lines and `dokploy-args.ts` has 48.
- **F2 is a finding, not a FAIL.** Each Done means point holds: a value given as a word is refused before any request, the value is read from stdin, and the log holds only `env <app> set <NAME>`.
  - The endless wait happens only when the caller forgets the pipe and stdin is a pipe that never closes. No secret is logged, no work is lost, and nothing is sent to Dokploy.
  - Adding a time limit would be a new behavior with its own limit, outside the ticket's Scope.
  - A trailing `\r` that is kept is minor.
  - F2 is correctly logged as open in `findings.md`.

## Notes
None beyond the entries F1 and F2 in `findings.md`.

## Checks (all on 3d16dcf1)
- **Baseline:** `node --import @arthur/core/testing --test packages/dokploy/test/dokploy-setup.test.ts packages/dokploy/test/dokploy.test.ts test/structure.test.ts` gave 46 tests, 46 pass, 0 fail.
  - My first try of this run gave 2 failures, because I had started it at the same moment as mutation 1 on the same files. I reran it alone once the file was restored and `git status` was clean, and got the result above.
- **Mutation 1, a value given as a word let through:** I changed `if (word !== undefined) throw …` in `dokploy-env.ts` to `if (false)`. 2 of the 10 tests in `dokploy-setup.test.ts` failed: the refusal test, and the real-CLI test of `command-ran` and `events.jsonl`. Restored.
- **Mutation 2, the value taken from the word and so logged:** I changed `piped(name, word)` to `word ?? (await piped(name, word))`. The same 2 tests failed. Restored.
- **Mutation 3, the piped value pushed into the args the core logs as `command-ran` (the activity text is built from those args):** this changed `dokploy-env.ts` and `dokploy-command.ts:47`. 1 test failed, the real-CLI test, on its deep-equal of `command-ran` args. Restored.
- After restoring, `git status --short` was clean.
- As you asked, I did not run the full suite or `npm run mutate`.

PASS