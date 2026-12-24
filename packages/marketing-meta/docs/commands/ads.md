# arthur ads

Usage: `arthur ads [<project>]`, on a channel `/ads [<project>]`.

Comes with the `marketing-meta` plugin (spec/roadmap.md, entry 129). Answered without the model.

The ads report of a project's started campaigns: each ad's verdict within its ad set and the proposed changes, each with its command. What it judges, proposes and refuses is `arthur meta --help`, "The report". It only reads: nothing changes on Meta until you say yes to a proposal's own decision.

- `/ads` in a project's chat reports that project; elsewhere the main one; `/ads <project>` the one named. A report longer than one message (4096 characters) is cut at a line, then `… cut; arthur meta ads report --project <p> prints it whole`; every campaign's proposals come before any verdict, so a cut takes verdicts first, and when proposed commands are cut too the line says how many (`… cut, 3 proposed commands with it; ...`). More than one word answers `usage: /ads [project]`; a refusal, `/ads failed: <line>`.
- `arthur ads [<project>]` from a shell is `arthur meta ads report` of that project, whole, under the same rule of who may run it.

A project with no started campaign says so, and nothing is asked of Meta.

## The daily report

With the plugin's option `ads: { reportAt: "09:00" }` (in `core.timeZone`), the plugin registers one schedule entry, `marketing-meta.ads-report`, which needs the `schedule` plugin and runs in `arthur run`. For each project with a `started` campaign still within its dates it sends one `coordinator-message` `{ project, text }`, which reaches the project's own agent (or the coordinator when it has none): the report, cut to fit one message as above, under the instruction to send it to the owner and ask each pause, budget and end it proposes as an `outside` decision. A project with no such campaign gets nothing; a report that fails is sent as one line saying why.
