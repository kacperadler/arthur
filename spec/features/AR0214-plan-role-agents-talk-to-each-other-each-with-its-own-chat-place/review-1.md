# AR0214 - Review 1

- Job: 2026-12-13-review-8ce47abd
- Branch: arthur/2026-12-13-worker-1d0b5788
- Commit reviewed: 7d8094f92946b53a30f495fa8a6521ebe4227cf0
- Verdict: PASS

## Final message

## Findings

No finding blocks the merge. The branch does what the AR0214 ticket and its approved `plan.md` (AR-D775) ask:
- **Entry placement:** entries 116–118 come right after 88, and 119–121 come before 79. Each number appears once. Each entry has Package, Delivers, Done means with edge cases, Line budget, Depends on, Size and Covers.
- **Entry 79:** it now says agents talk directly through 118–121, outside actions wait for the owner's recorded decision (96), and one Discord bot instance per server with group servers mapped to 120. It depends on 77, 78, 119–121 and AR0131.
- **Entries 85–87:** each has one `Extended (AR0214)` line. Entry 86's line says a job's end wakes the agent that owns the job.
- **Vision:** decision 22 is added, along with the orchestration row and the "Where the less obvious parts live" line.
- **Ticket edge cases:** all five are in `spec/roadmap.md`:
  - an agent asking itself: 118 and 119;
  - two agents in a loop: 118, the fifth hop is refused;
  - an agent down when asked: 118 and 119, and the deadline still runs;
  - a group with an agent removed: 120, refused at load, and queued messages go to the first member;
  - an answer that never comes: 119, it comes back to the asker once and a late answer is refused.
- **Plan's open questions:** the recommended answers are written in. The owning agent merges its ticket (116). Each tell is a notice in the receiving channel, held in silent mode (118). The fifth hop is refused (118).
- **Hygiene:** examples use only made-up names (`shop`, `landing`, `app`, `marketing`). The added lines have no em dash, and the diff changes no code.

## Notes
- (risk) spec/roadmap.md:1281: entry 79 drops the per-role manager. The removed text said "a role's manager approves its decisions" and had the edge case "a role with no manager is refused at load"; both are gone and the owner now approves every outside action. The plan's wording ("waits for the owner's recorded decision") covers this, but `spec/vision.md:99` still links 79 to "the core never assumes … that a single human approves everything". The AR0527 plan's read rule also names "a role's manager (79)". When 79 is planned, it needs to settle who approves for a role.
- (minor) spec/roadmap.md:1253,1263,1273: entries 119–121 give no number for their line-budget raise; they only say "its ticket measures the raise". The plan asks every entry that grows orchestration to state its raise, but it only gave estimates for 116–118.
- (minor) spec/roadmap.md:1274: entry 121 depends on 120. A daily cap on tells and questions does not need group places; the plan sets no order between them.
- (minor) spec/roadmap.md:1259: entry 120 adds one refusal the plan does not list: a group's place that is also a project's or an agent's place. It is consistent with 116's one-agent-per-place rule.

## Checks (on `7d8094f9`)
- **Types and tests:** `npm run check && npm test` (1800 s timeout). tsc reported no errors. Tests: 1999 run, 1934 passed, 0 failed, 0 cancelled, 65 skipped.
- **Mutations:** `npm run mutate` gave 0 mutants, 0 caught, 0 survived. This is expected because the branch changes only spec files.
- **Em dashes:** none in the added lines.
- **Worktree:** `git status --short` was clean.

PASS