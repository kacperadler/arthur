<img src="docs/logo/arthur.png" alt="Arthur's logo: a conductor seen from behind, leading an orchestra of robots" width="200">

# Arthur

Arthur lets one human direct many coding agents through one coordinator: the human creates the work, says when it is done and keeps each project's vision; the coordinator, an agent that is always on, starts and follows the jobs. Each job runs the OMP agent in its own Git worktree, on its own branch. A small core runs the jobs and keeps a ticket board in plain files, and plugins switch on everything else from one TypeScript config, `arthur.config.ts`. Arthur exposes nothing to the internet.

## What Arthur is

- One human directs many agents through one coordinator, who does not read code. The human talks to it through a channel plugin (Telegram or Discord) or from the terminal (`arthur attach`).
- Work happens in isolated worktrees, on their own branches, on this machine or on another one reached over SSH on a private network.
- Plain files in Git and in the home folder `.arthur/` are the truth: tickets, the board, job records. No database.
- One config file, `arthur.config.ts`: the plugins, their options and every project. No secret in it: an option ending in `Env` names a variable, whose value stays in the shell or the env file.
- A small core with a line budget, and plugins that talk to each other only through it. It runs on a VPS as one process and needs Node and OMP, no runtime dependency.

## What Arthur is not

- A hosted service, accounts, or a marketplace of third-party plugins.
- Anything that listens on a public address: every plugin calls out or talks to a local process.
- A mode without a coordinator, or a project list outside the config.
- Another agent runtime (OMP only, not Claude Code or Codex), config in JSON or YAML, or a secret inside the config.

## Status

**Status: in use on its own repository.** Arthur takes its own tickets: it runs on its owner's VPS as a systemd service, talks to him through a chat channel plugin, and each ticket goes from its worker through a review and CI to its merge. [`docs/setup.md`](docs/setup.md) sets one up, each step with the command that checks it, such as `arthur config check`. Other projects follow. What is built and what comes next is [the roadmap page](https://kacperadler.github.io/arthur/roadmap/), drawn from the order of [`spec/roadmap.md`](spec/roadmap.md) and the board, [`spec/build.json`](spec/build.json).

## Features

One line per package; each links the pages with the detail. `arthur help` lists every command, and `arthur <command> --help` prints its page.

- **core**, built: the config and the env file, the plugin host and its event log, `arthur run`, jobs in worktrees with time, money, CPU and memory limits, here or over SSH, the ticket board, the env guard, worktree guard and sandbox of every job, `arthur doctor` and `arthur setup` ([commands](packages/core/docs/commands/), [plugin API](docs/plugin-api.md), [threat model](docs/deploy.md#threat-model)).
- **orchestration**, built: the coordinator, `arthur attach`, `/board`, `/task`, planning, autopilot, the decision log, silent mode and the morning report, and a project agent per project with a chat, supervised beside the coordinator, which gets that chat's messages and the ends of the project's jobs it owns, and its own project's context; role agents beside a project's lead, each in its own chat, a job's end waking the agent that started it; and `arthur agent tell` from any of them to another, with a hop limit that stops a loop ([commands](packages/orchestration/docs/commands/)).
- **projects**, built: the project list, each worktree's install, `arthur init` and onboarding ([projects](packages/projects/docs/commands/projects.md), [init](packages/projects/docs/commands/init.md)).
- **session**, built: compaction, a fresh start at night, `/restart` and the restart guard, for the coordinator and each agent (a project's lead, a role agent) in its own chat ([session](packages/session/docs/session.md)).
- **schedule**, built: messages and jobs at set times, and entries other plugins register ([schedule](packages/schedule/docs/commands/schedule.md)).
- **machines**, built: other machines for jobs, their labels and checks, and each job placed by labels ([machines](packages/machines/docs/commands/machines.md)).
- **resources**, built: caps per job and per feature, and room for a job by free CPU, memory and disk ([resources](packages/resources/docs/resources.md)).
- **models**, built: model providers on the private network, a fallback list per role, `arthur usage` ([models](packages/models/docs/models.md)).
- **nvm**, built: each project's Node version from its `.nvmrc` ([nvm](packages/nvm/docs/nvm.md)).
- **commit-rules**, built: a commit-message hook, words or a file per project ([commit-rules](packages/commit-rules/docs/commit-rules.md)).
- **findings**, built: the `findings.md` format, and what a merge makes of open findings ([findings](packages/findings/docs/findings.md)).
- **uptime**, built: each project's sites checked over HTTP, a notice, in its project's chat when it has one, when one goes down and when it is back, and the coordinator woken with a runbook of checks and steps, the project's own or the boilerplate ([uptime](packages/uptime/docs/uptime.md)).
- **telegram**, built: text, media and the phone menu ([telegram](packages/telegram/docs/telegram.md)).
- **discord**, built: text, media and the phone commands through the gateway, on one private server, a channel per project ([discord](packages/discord/docs/discord.md)).
- **delivery**, built: review, `review-needed`, merge with the checks on main, `take-main`, `commit-board`, the hand-back after a FAIL, the changelog, auto-merge ([commands](packages/delivery/docs/commands/)).
- **github**, built: CI runs, reruns, pushes, pull request reviews and `arthur github`, which reads, creates, comments on and closes pull requests and issues, labels issues, and lists and deletes branches on origin ([github](packages/github/docs/github.md)).
- **youtrack**, built: issues, articles, comments and attachments, and the rules for a job on an issue ([youtrack](packages/youtrack/docs/commands/youtrack.md)).
- **dokploy**, built: `arthur dokploy` reads the projects, applications and deployments of your Dokploy servers, uploads a file or folder to an app or starts its deploy, creates an app and sets its build type, domain, volume and environment, connects an app to its GitHub repository so a push deploys it, makes a Postgres beside an app with its URL in the app's env, and schedules its backups to an S3 destination, each write of an agent only on your recorded decision, each server's API key in a variable, for the coordinator only ([dokploy](packages/dokploy/docs/dokploy.md)).
- **marketing-meta**, partly built: `arthur meta` reads a project's Facebook Page and the Instagram account linked to it - the Page token's health, checked daily with a notice when it dies, the published posts and the scheduled ones - keeps drafts, and publishes, schedules, unschedules and deletes on Facebook and Instagram, each write only on your recorded decision, `arthur run` publishing an Instagram slot when due; it also keeps a short vertical video as a draft and puts it on the Page as a Facebook Reel, on your decision over the exact video and text; each Page token in a variable; it reads the ad account, the targeting search and each post's stats with the system user's ads token, creates a campaign from a brief, paused, shows it, and starts it only on your recorded decision or discards it, shows each ad's stats per day and since its start beside your project's own sign-ups, pauses, resumes, re-budgets and ends a running campaign only on your recorded decision, adds a paused ad, `arthur run` tells you when the spend nears the campaign's cap, and it says which ads work and what to change, on `/ads` and in a daily report; Instagram Reels and Stories with 134 and 135 ([marketing-meta](packages/marketing-meta/docs/marketing-meta.md)).
- **umami**, built: `arthur umami` reads your self-hosted Umami analytics and never writes to it: each project's visitors, visits and pageviews with their change, its top pages, referrers and events, and a weekly report that marks a drop, which the morning report shows on Mondays; each server's API key in a variable ([umami](packages/umami/docs/umami.md)).
- **manage**, built: health, the audit, the retro and the daily prune ([manage](packages/manage/docs/manage.md)).
- **develop**, built: `arthur plugin new`, `arthur eval` with its scenarios, and `arthur review-replay`, old commits whose review is known reviewed again ([develop](packages/develop/docs/develop.md)).
- **stats**, built: the tokens, cost at list price and time of every job run and coordinator turn, kept in its own folder; `arthur stats`, `/stats` and the morning report's Spend show them by role, project, model, thinking level, day and ticket, `arthur stats tickets` how a project's merged tickets went, `arthur stats budget` what their workers cost per kind of ticket, and `arthur stats windows` each Claude usage window beside what each role spent in its span, an estimate marked `≈` ([stats](packages/stats/docs/stats.md)).
- **listen**, built: voice notes and audio files transcribed on this server by whisper.cpp, and `arthur transcribe` ([listen](packages/listen/docs/listen.md)).
- **speak**, built: the coordinator's reply to a voice note also sent as a voice note, spoken on this server by Piper, `arthur say`, and Chatterbox as a second engine a plugin may ask for ([speak](packages/speak/docs/speak.md)).
- **video**, built: videos cut on this server by ffmpeg into frames and a sound track the listen plugin transcribes ([video](packages/video/docs/video.md)).
- **reels-editor**, built: short vertical videos (1080x1920 reels) made on this server from a script with ffmpeg: the voice by the speak plugin or your recording, its words timed by the listen plugin, karaoke captions, a key-frame sheet you see first, and `arthur reel render` making the MP4 only for that sheet; for the coordinator only ([reels-editor](packages/reels-editor/docs/reels-editor.md)).
- **activity**, built: one file per day of who did what, each logged event with its actor and the messages it acted on, kept 90 days; `arthur log` and `/log` read it by day, user, actor, ticket or job ([activity](packages/activity/docs/activity.md)).
- **docker**, partly built: what a job creates with Docker labelled with its id, its own compose project, all of it removed with its worktree, Docker's data root counted for the disk floor, and a daily sweep of leftovers with `arthur docker`; a project's own Docker service (`docker.project({ service })`) is held out ([docker](packages/docker/docs/docker.md)).
- **herdr**, built: each job a tab in [herdr](https://herdr.dev) on the server, streaming its run with `arthur jobs --follow`, its state in herdr's sidebar, and a tab for `arthur attach` ([herdr](packages/herdr/docs/herdr.md)).
- **t3code**, built: `arthur mcp`, an MCP server over stdio that lets a [T3 Code](https://github.com/pingdotgg/t3code) thread on this server read the board, a ticket, the jobs, a job's last lines and the open decisions, and hand over a new ticket, or its finished branch as one, that waits for the owner, its entry in T3 Code's settings written by `arthur run`; a command that changes Arthur's state is refused in a process started from T3 Code ([t3code](packages/t3code/docs/t3code.md)).
- Planned: signal, slack, whatsapp, a server, a web panel and mobile app over Tailscale, a knowledge base and a company edition ([roadmap](spec/roadmap.md)).

What Arthur is built from: green is built, light green partly built, grey planned. The full picture is [the diagram](https://kacperadler.github.io/arthur/diagram/), drawn from [`arthur.mmd`](arthur.mmd).

```mermaid
flowchart TD
  owner([Owner]):::outside -->|channel, terminal| core
  subgraph CORE[Arthur core]
    core[config, plugin host, events, ticket board<br/>jobs, guards and sandbox, cleanup hooks]
  end
  subgraph FIRST[First-version plugins: each talks only to the core]
    chan[channels<br/>telegram, discord]
    media[media: claim a channel's parts, speak the replies<br/>listen, video, speak]
    coord[coordinator<br/>orchestration, session, schedule, project agents]
    proj[projects<br/>projects, nvm, commit-rules, findings]
    res[machines and resources<br/>machines, resources, models, uptime; docker partly built]
    deliv[delivery and trackers<br/>delivery, github, youtrack, dokploy]
    self[Arthur itself<br/>manage, develop, stats]
  end
  core <-->|events, commands| FIRST & market[marketing plugins<br/>reels-editor, umami; marketing-meta partly built] & t3code[t3code<br/>arthur mcp for T3 Code threads]
  core <-.->|events, commands| later[later plugins<br/>signal, slack, whatsapp<br/>server, own apps, knowledge base, company edition]:::planned
  core -->|a worktree and an omp agent per job| repos[(project repositories)]:::outside
  market -->|marketing-meta| fb[(Meta)]:::outside
  market -->|umami| um[(Umami)]:::outside
  classDef built fill:#d8f5d8,stroke:#2d7a2d,stroke-width:2px,color:#000;
  classDef partial fill:#f0f9e0,stroke:#2d7a2d,stroke-width:2px,color:#000;
  classDef planned fill:#eee,stroke:#888,stroke-dasharray:5 4,color:#555;
  classDef outside fill:#e3edfa,stroke:#4a6fa5,color:#000;
  class coord,proj,self,media,chan,deliv,t3code built;
  class core,res,market partial;
```

## Try it

Development needs Node 24: `npm ci`, then `npm run check` and `npm test`. On a branch with its work committed, `npm run mutate` names each mutant of the branch's change that no test catches (at most 100, the review gate's minimum; `npm run mutate -- --max <n>` sets the cap; in a review job it takes the next that many after the first, or the last where fewer are left, so the worker's survivors are read from its final message). It exits 2 with the failing files named, and no count, when the tests that would catch a mutant fail without it.

To run Arthur in a clone after `npm ci`, with `node_modules/.bin` on your `PATH`, write an `arthur.config.ts` with the two plugins that need nothing else, and the project's file (Git ignores both):

```ts
// arthur.config.ts
import { defineConfig } from "@arthur/core";
import { orchestration } from "@arthur/orchestration";
import { projects } from "@arthur/projects";
export default defineConfig({ plugins: [orchestration({}), projects({ folders: ["projects/arthur"] })] });
// projects/arthur/project.config.ts
import { projects } from "@arthur/projects";
export default [projects.project({ prefix: "AR", path: "../.." })];
```

Then `arthur config check`, `arthur projects` and `arthur board` answer at once. `arthur run` starts the coordinator, which needs tmux and OMP, and `arthur attach` opens it. [`docs/setup.md`](docs/setup.md) sets Arthur up on a VPS as a systemd service, step by step.

## Read more

- What Arthur is and is not, in full: [`spec/vision.md`](spec/vision.md); the order of the work: [`spec/roadmap.md`](spec/roadmap.md); the board: [`spec/build.json`](spec/build.json).
- Setting it up on a VPS, each step with its check: [`docs/setup.md`](docs/setup.md); other machines for jobs, the threat model, daily use and updating: [`docs/deploy.md`](docs/deploy.md).
- Writing a plugin, and what it may use of the core: [`docs/plugin-api.md`](docs/plugin-api.md); an example config with every plugin, planned ones included: [`arthur.config.example.ts`](arthur.config.example.ts); contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md); diagrams (Mermaid): [what Arthur is built from](arthur.mmd), [core and plugins](docs/architecture/core-and-plugins.mmd), [from config to a running plugin](docs/architecture/config-flow.mmd), [versions](docs/architecture/versions.mmd).

## Licence

[Apache-2.0](LICENSE). Arthur is open source: you may use, change, fork and sell it under the Apache License 2.0. The name "Arthur" and the Arthur logo are not licensed with it; they stay Kacper Adler's (see [`NOTICE`](NOTICE)). Contributions are welcome under the same licence, each commit signed off under the Developer Certificate of Origin (see [`CONTRIBUTING.md`](CONTRIBUTING.md)).
