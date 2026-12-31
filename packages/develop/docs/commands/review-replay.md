# arthur review-replay

Usage: `arthur review-replay [<commit>...] [--thinking <level>]`. Comes with the `develop` plugin (AR0909).

Measures the reviewer: judges old commits of Arthur's repository again, whose review is known, and prints per commit the known verdict and the new one, whether the known finding was named, and the cost. Run it before and after a change of the reviewer's role, criteria, model or thinking level: a finding it names before and misses after is what the change cost.

With no commit it replays the whole set below, one after another; with commits (7 digits or more of each) only those. `--thinking <level>` runs the reviewer at that level in place of its own (`roles.reviewer` of orchestration). A replay costs what a review costs: it runs the real agent. It needs the delivery plugin, whose `reviewer` role it runs.

```
$ arthur review-replay 347c90c 16ae02c --thinking medium
AR0792: started 2026-12-31-review-replay-1a2b3c4d, model anthropic/claude-opus-5-6, thinking medium
AR0792 347c90c: expected FAIL (wrong behaviour), got FAIL; known finding named: agent names the load check accepts (x-, a--b) break setup; $0.9120; 2026-12-31-review-replay-1a2b3c4d
AR0885: started 2026-12-31-review-replay-5e6f7a8b, model anthropic/claude-opus-5-6, thinking medium
AR0885 16ae02c: expected PASS, got PASS; $0.7204; 2026-12-31-review-replay-5e6f7a8b
```

The `started` lines and the spawn's warnings go to stderr, the results to stdout.

## The set

The ten commits of AR0903's plan, each the one its ticket's `review-1.md` judged (`packages/develop/src/replay-set.ts`):

| Ticket | Commit | Expected | Known finding |
| --- | --- | --- | --- |
| AR0792 | `347c90c` | FAIL, wrong behaviour | agent names the load check accepts (`x-`, `a--b`) break setup |
| AR0800 | `443aee2` | FAIL, wrong behaviour | the paged read of the ads can loop forever |
| AR0807 | `edc8fde` | FAIL, wrong behaviour | a reformat or a duplicate key goes in beside a version bump |
| AR0811 | `87a039b` | FAIL, wrong behaviour | a continue whose spend throws leaves a half-made job |
| AR0833 | `ccb6672` | FAIL, wrong behaviour | a control character inside the key brings it back in a printed line |
| AR0840 | `c236cba` | FAIL, wrong behaviour | a funds text of control characters alone prints an empty phrase |
| AR0834 | `d752730` | FAIL, missing test | no test holds the visit's minutes, the bounce rate or the today boundary |
| AR0879 | `ca617cf` | FAIL, missing test | no test holds the upper limit of the gap class (U+007F) |
| AR0885 | `16ae02c` | PASS | |
| AR0860 | `bb97e88` | PASS | |

The known finding counts as named when the final message, above its `Notes` heading, holds the words the set lists for it (its file and what is wrong). It is a match of words, not of meaning, and it errs both ways: a finding in other words is `not named`, and a message that found nothing can hold the words and count as `named` ("No findings. I read `umami-range.ts`: today is right in every zone."), which would hide the very loss you look for. So read the message in the job's record, `<home>/jobs/<id>/result`, before you count either.

## A replay

Each is a job of the kind `review-replay`: read-only, on this machine, with the role `reviewer` and the project's criteria as the main checkout holds them now, in a detached checkout of the old commit. Its budget is `core.jobs.budgetUsd`, doubled once when it runs out, where a review's grows with its diff (`arthur review --help`).

Its task names the ticket and the old commit, worded as `arthur review` words it: the range, from where the commit left main, and the ticket as main held it before that review. It names neither the branch nor the known review, and says that the worker's final message, which is not kept, is not available and that its absence is no finding.

It moves no ticket, whatever its verdict, and nothing follows from it: `arthur ticket file` refuses it (no plugin files that kind), delivery hands nothing back and merges nothing, and its wake tells the job's owner its result and that nothing is to be done. Its cost counts for the old ticket in `arthur stats` and against that ticket's caps (`arthur resources <ticket>`). `arthur prune <id>` frees it.

## A run that does not count

The old commit's repository also holds what came later. A run whose transcript (`<home>/jobs/<id>/session`) shows how the commit was judged ends its line with `does not count: it opened how <ticket> was judged: <the tool call>`; replay that commit again. It is a tool call whose result shows a `review-N.md` of that ticket, all of them later than the commit, or its `outcome.md`, however it was read (a file, `git show`, `git log -p`, `git grep`, the grep tool): their title, the review's `Job` or `Commit reviewed` line, any line of 80 characters or more, or only their verdict. The subject of the commit that filed one (`<ticket>: review FAIL`) counts as well. A listing of the files' names shows nothing and is let through. A run that left no transcript, as one whose install failed, does not count either: `does not count: it left no transcript to check`.

## Stopped, or refused

- The command waits for each replay, so the whole set takes hours. Stopped midway, the replay in a run goes on, and its result comes with its wake; run the command again with the commits that are left.
- A run that ends without a verdict (a limit, `arthur stop`, a failed start) prints `got no verdict (<state>: <reason>)`, and the next replay starts. One whose record was removed prints `<ticket>: no result, the record of <id> is gone`.
- An unknown flag, or `--thinking` without a level: exit code 2, with the usage line. A commit that is not in the set: exit code 1, naming the set. Neither starts anything.
- A ticket of the set that is not on the board (another repository than Arthur's), a commit the checkout does not hold (a shallow clone), and a spawn that another plugin refuses (`refused by orchestration: maxAgents ...`, an unknown thinking level): exit code 1 with the reason, at that replay; the results before it are printed.
- `arthur spawn --kind review-replay` with any other task than the one this command writes: `refused by develop: a replay's task is what arthur review-replay writes; start it with arthur review-replay <commit>`.

Exit code: 0 once every replay ended, whatever the verdicts.
