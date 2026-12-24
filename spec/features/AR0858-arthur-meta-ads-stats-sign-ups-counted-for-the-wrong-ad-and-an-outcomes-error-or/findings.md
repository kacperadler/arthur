# AR0858 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The 60 s limit of the outcomes command cannot end every process without a cgroup

- Kind: fix
- Found by: 2026-12-24-worker-f961334e (worker), 2026-12-24
- Where: `packages/marketing-meta/src/ads-outcomes.ts`, `endAll`
- What: the processes are found in `/proc`, by a mark in their environment and by their parent. Two get past it: any child on macOS, which has no `/proc` (the command alone is killed), and on Linux one given an environment of its own whose parent has left (a login shell that resets `PATH` and daemonizes, `env -i setsid`). The second is the escaped process of the test "a process neither found nor ended does not hold the answer past 60 s".
- Suggestion: run the command in a `systemd-run --user --scope` unit and stop the unit at the limit, as `packages/delivery/src/merge-checks.ts` does for merge checks, with today's sweep where there is no user manager. AR0859 (the sandbox of this command) may carry it.
- Budget: 3
- Status: deferred (client summary)

## F2. An ad made in Ads Manager can share sign-ups without any line saying so

- Kind: fix
- Found by: 2026-12-24-worker-f961334e (worker), 2026-12-24
- Where: `packages/marketing-meta/src/ads-names.ts`, `alsoCounted`
- What: names are compared between Arthur's records and the ads Meta lists for the one campaign read. An ad made in Ads Manager in campaign X under the name of campaign Y's ad is flagged on X's line, not on Y's, since Y's read never lists X's ads. A copy made in Ads Manager under another name keeps the original's `utm_content` [inference: Meta copies `url_tags` with the creative; not tried], so its sign-ups count for the original and the copy shows none.
- Suggestion: read each listed ad's creative `url_tags` and match by its `utm_content`, not by name; costs one read per ad.
- Budget: 4
- Status: deferred (client summary)
