# AR0817 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. `arthur plugin new` does not exist on this server: the develop plugin is not in arthur.config.ts

- Kind: build
- Found by: 2026-12-18-worker-60c80bd6 (worker), 2026-12-18
- Where: `arthur.config.ts` of the main checkout (its `plugins` list has no `develop()`); `packages/develop/src/plugin-new.ts:112`
- What: the plan and the ticket make the package with `cd <checkout> && node_modules/.bin/arthur plugin new reels-editor --budget 800 --root <worktree>`. Run so, the CLI answers `arthur: unknown command plugin` and lists the loaded commands, none of them `plugin`: the config loads no develop plugin. So the planner's and the worker's "## A new plugin" section, which develop gives, is missing from their prompts too. This worker ran the command's own code instead, `pluginCommand(host).run({ args: ["new", "reels-editor", "--budget", "800", "--root", <worktree>] })` from `packages/develop/src/plugin-new.ts`, with a host whose project list named the checkout; it printed the three lines `docs/commands/plugin.md` shows and wrote the package, the budget and the lockfile entry as the command does.
- Suggestion: the owner adds `develop()` to the plugins of `arthur.config.ts` (an owner's file), or a plan that makes a new plugin stops saying to run a command this server does not have.
- Status: deferred (client summary)
