# AR0876 - Stale lines are searched for by the subject's name, and the search is reported

```json
{
  "id": "AR0876",
  "title": "Stale lines are searched for by the subject's name, and the search is reported",
  "date": "2026-12-25",
  "budget": 3
}
```

## Description

Ten of the period's 33 failed reviews were a doc line or a comment that a change had made untrue. After this ticket the check a worker follows says how to search for such lines, by the name of the thing changed, and asks for the search in the final message.

## Goal

this is 10 of the 33 FAILs, and most needed only a text fix. `worker.md` already says to search, so I tried a check first. Comparing removed phrases with the rest of the repository found 4 of these 22 lines, among up to 138 candidates on one branch, because most stale lines say the old thing in other words. Searching by the subject's name found 16 of the 21 lines I tried, though I picked the words knowing the answers.

Evidence:
- AR0788 review-1.md, F1: the options page left out both new options.
- AR0792 review-2.md, F1: the role gave role agents the lead's stop command.
- AR0793 review-1.md, F1 to F3: three pages kept the old list of kinds, though the worker said every list was updated.
- AR0799 review-2.md, F1, AR0812 review-1.md, F1 and AR0863 review-1.md, F1: a code or test comment kept the old rule.
- AR0802 review-1.md, F1 and AR0858 review-1.md, F1: the command page and the roadmap kept the old behaviour.
- AR0856 review-1.md, F1 to F3 and review-3.md, F1: nine stale lines, then a stale usage message two rounds later.

- Kind: chore

## Done means

- Step 4 of `.agents/arthur/criteria/verify.md` reads as the After below.
- No other role or criteria line contradicts it or says the same in other words.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

`.agents/arthur/criteria/verify.md`, step 4
Before:
> 4. The Goal, the way a user meets it: run the changed command as its doc page says (`npx arthur <cmd> --help` prints it), then the command itself in a temporary folder; and run each command a line you wrote tells someone to run, exactly as written. A check that limits a path (one a file a human edits names, a Git pathspec, a file it reads or commits) gets a test row for each form that could get past it: an absolute path, a `..` that climbs out and comes back down through the current folder's name, a symlink and a hard link to a file outside, and a folder with the name of the file it expects.

After:
> 4. The Goal, the way a user meets it: run the changed command as its doc page says (`npx arthur <cmd> --help` prints it), then the command itself in a temporary folder; and run each command a line you wrote tells someone to run, exactly as written. A check that limits a path (one a file a human edits names, a Git pathspec, a file it reads or commits) gets a test row for each form that could get past it: an absolute path, a `..` that climbs out and comes back down through the current folder's name, a symlink and a hard link to a file outside, and a folder with the name of the file it expects. Then the lines the change made false: for each command, option, key, heading, limit and message it changed, and for the neighbour of each item it added to a list, run `git grep -n '<its name>' -- '*.md' '*.ts' '*.mmd'` and read every hit, `spec/roadmap.md`, the roles and the comments of code and tests included; search by the name, not the old wording, as a stale line mostly says the old thing in other words. The final message names each word searched and its number of hits.

## Decisions

- 2026-12-25: Source: retro spec/retro/2026-12-25.md
- 2026-12-26: Ticket approved by the owner: AR0876, stale lines are searched for by the subject name and the search is reported, budget $2.78, after AR0733; the owner: "AR-D942 yes" (AR-D942)
- 2026-12-27: Two corrections by the coordinator, not the owner's words, after the worker's first run (F1). The After's search command is `git grep -nF -e '<its name>' -- '*.md' '*.ts' '*.mmd'`: as first written it failed on an option's name and read brackets as a pattern. The sentence "Search the repository for each one you changed before the final message" stays in `packages/core/roles/worker.md`: it is the rule for the workers of every project, and step 4 says how it is done in this one.
- 2026-12-28: Merge AR0876 (a worker searches the docs by the name of each thing it changed) into main; the owner: "AR-D951 yes" (AR-D951)
