# arthur plugin

Usage: `arthur plugin new <name> --budget <lines> [--project <name> | --root <job's worktree>]`. Comes with the `develop` plugin (roadmap entry 66). Answered without the model.

Makes a new plugin package in Arthur's repository: the checkout of the main project, or of the one `--project` names, the project Arthur develops itself in (`projects({ folders: ["projects/arthur"] })`, its `projects/arthur/project.config.ts` holding `projects.project({ prefix: "AR", path: "../.." })`). It writes into that checkout as it is, on its current branch, and commits nothing.

```
$ arthur plugin new acme-bot --budget 120
created packages/acme-bot: package.json, src/acme-bot.ts, test/acme-bot.test.ts, docs/acme-bot.md
added "acme-bot": 120 to BUDGETS in test/structure.test.ts, and @arthur/acme-bot to package-lock.json
next: write what it does, and list acmeBot() in the plugins of arthur.config.ts to load it
```

In a job (`arthur help --help`, its record in the home of the arthur.config.ts the CLI reads) it writes only into the job's own worktree, the one its record names, given as `--root`, so the new package goes in on the job's branch and through its review; `--project` then picks no folder. The CLI reads `arthur.config.ts` from the folder it runs in, which a worktree lacks, so a worker on a new plugin's ticket runs it from the project's checkout (the first line of `git worktree list`), which the worktree guard lets through. It runs the CLI by its path there, `node_modules/.bin/arthur` as `npm ci` links it: a job gets the `PATH` of `arthur run`, and the systemd service's of `docs/setup.md` has no `node_modules/.bin`:

```
$ cd ~/arthur && node_modules/.bin/arthur plugin new acme-bot --budget 120 --root ~/.arthur-worktrees/2026-10-21-worker-0a1b2c3d
```

In Arthur's repository (its checkout holds `packages/core`) the plugin puts this line, under `## A new plugin`, into the prompt of the planner, who makes it the first step of a new plugin's plan, and of the worker, with its own worktree as `--root`; `<checkout>`, `<name>` and `<lines>` are left for them to fill. Other projects' jobs and other roles get no such section.

A new plugin's ticket runs on the local machine. On another machine the project's repository is bare (`arthur remote-job --help`), the first line of `git worktree list` there, and holds no `arthur.config.ts`, so the CLI there has no `plugin` command (`arthur: unknown command plugin`, exit 2). So the coordinator, the author of tickets, gets a line in its context while a project is Arthur's repository: `A ticket that makes a new plugin package in <projects> gets "machine": "local" in its JSON block before its first spawn: ...`. The machines plugin places every job of a ticket whose JSON block names a machine on it, with a plan or without one (`arthur machines --help`, "Placing a job"). The planner's section says so too: the plan says that its worker runs on the local machine, and the coordinator spawns it with `--machine local` (orchestration's `roles/coordinator/plan-ended.md`). A worker placed on another machine all the same gets, in place of the line, that `arthur plugin new` cannot run there and that the package is made on the local machine, never by hand: it changes nothing and ends, saying that its ticket's JSON block needs `"machine": "local"` and its worker spawned again with its task.

What it writes:

- `packages/<name>/package.json`: `@arthur/<name>`, the root `package.json`'s `version` (the one release every package holds), private, Apache-2.0, no dependency; its `.` and `./options` both the plugin file.
- `packages/<name>/src/<name>.ts`: the plugin file, its options file too (docs/plugin-api.md, "Option tables and `./options`"): `summary`, `tools` and an empty `table`, a `checkOptions` that refuses every option but `enabled`, and the plugin's function, `<name>` in camelCase (`acme-bot`: `acmeBot`), with its `name`, `module` and an empty `setup`.
- `packages/<name>/test/<name>.test.ts`: the plugin set up on the fake host of `@arthur/core/testing`, and its refusal of an unknown option.
- `packages/<name>/docs/<name>.md`: its doc page, with the line for `arthur.config.ts`.
- `<name>: <lines>,` added to `BUDGETS` in `test/structure.test.ts` in name order: before the first budget whose name sorts after it, else last. `BUDGETS` holds one budget per line, a blank line after each, sorted by name (the structure test refuses it out of order), so Git merges raises to two neighbours without a conflict, and two branches that each add a plugin too when an existing budget's name sorts between their two names; when none does (`delta` and `denim` both go between `delivery` and `develop`), both land at the same place and Git conflicts there. The name is quoted when it has a dash; the number is the line budget the plugin's ticket decides and records in its Decisions, and the structure test holds it up to the next 50.
- The package in `package-lock.json` as `npm install` writes a workspace, with the same `version`, so `npm ci` installs the checkout as it is, and `node_modules/@arthur/<name>` linked when `node_modules/@arthur` exists, so `@arthur/<name>` resolves before the next install.

As created, the package passes `npm run check`, `npm test` and the structure test with no hand edit. The package folder appears whole: it is written under a hidden name in `packages/` and renamed; the lockfile and the structure test are each written to a temporary name and renamed.

Refused, exit 1, with `refused: <why>; nothing was written` on stderr, before any file is written:

- a name that is not lowercase letters, digits and dashes, a letter first and a dash only between two of the others (`uptime`, `commit-rules`), as the host takes a plugin's name;
- a name whose function would be a JavaScript reserved word (`new`, `delete`, `class`, ...) or a name the new files declare or import (`assert`, `test`, `fakeHost`, `checkOptions`, `summary`, `tools`, `table`);
- `--budget` missing, not a positive whole number (`0`, `1.5`, `01`, `=-1`), or below the lines the new package's `src/` holds as created (25);
- a name taken: `packages/<name>` exists, the core's included, or `BUDGETS` has a budget of that name;
- in a job, no `--root` (`a job writes only in its own worktree: add --root <worktree>`), or one that is not, through its links, the worktree the job's record names (`--root <path> is not this job's worktree <worktree>`);
- outside a job, any `--root` (`--root is a job's own worktree; outside a job the package goes into the project's checkout`).

Anything but `new <name>` and its flags, an unknown flag, or `--budget` with no value prints the usage and exits 2. An unknown `--project` exits 1 with `unknown project <name>; projects: ...`.
