# AR0901 - Plan: each agent its own Discord bot and tone, and fewer agent-to-agent messages in the owner channels

```json
{
  "id": "AR0901",
  "title": "Plan: each agent its own Discord bot and tone, and fewer agent-to-agent messages in the owner channels",
  "date": "2026-12-30"
}
```

## Description

The owner talks on Discord with three agents: the coordinator, a project's lead and that project's marketing role agent. All three answer through one bot, with one name, one avatar and one tone, so they look like one to him. This ticket is the plan only: no code and no config changes.

## Goal

The owner sees at a glance which agent writes to him, by its bot's name and avatar and by its tone, gets one answer per message, and reads fewer messages the agents send each other, while the log keeps every one.

- Kind: feat
- Plan: yes

What he asked for (2026-12-30):

1. A separate Discord bot, with its own name and avatar, for each agent. Each message reaches only the agent of that channel, with no double replies. The exact steps he has to do in Discord are listed.
2. A short personality file for each agent, so that their tone and focus differ.
3. The project's lead updates its marketing agent's brief, whose lines "nobody can send you a message" and on job ends are out of date. The coordinator passed this on to the lead on 2026-12-30; it is that project's own ticket and not part of this plan.
4. A proposal for showing fewer agent-to-agent messages in his channels, while all of them stay in the log.

What exists today, to check and build on, not to build again:

- The discord plugin takes several bots (`bots`, each with its own token, server, user and main channel variables), and a project's chat, the lead's and each role agent's, names its bot with `instance` (`packages/discord/docs/discord.md`, "Options", "Receiving", "Sending").
- Each bot hears every text channel of its server that it can see, so two bots in one channel may hear one message twice. A bot's own main channel gives a message no `place`.
- Personality files: `criteria/personality.md`, or `roles/<role>.personality.md` for one agent, `agent-<name>.personality.md` for a role agent (`arthur roles --help`, `arthur coordinator --help`, "Role agents"; AR0609). They set tone only: every rule wins over them. None is written yet.
- `arthur agent tell` emits a `notice` into the chat of the session told, for each message (AR0851), and the activity log keeps `agent-told` (`arthur log`).

## Done means

`plan.md` in this folder, which the owner approves, holds:

- **Bots.** Whether today's code already gives each agent its own bot by config alone, shown by the code paths, with file and line. For each of these, what happens today and what must change, if anything: a message in each agent's channel, in the main channel and in a channel of no agent; two bots that can see the same channel; the 10-minute catch-up after a restart; phone commands and the `/` menu with several bots in one server; notices, `arthur send`, the watchdog's alert, the start notice and voice replies, each with the bot it goes out by.
- **One reader per channel.** What guarantees that a message reaches one agent once: Discord's channel permissions, a check in the code, or both, with a recommendation, and what happens when the owner sets a permission wrongly.
- **The switch.** The order of the steps so that no message is lost or answered twice while the bots change, what happens to messages waiting in the outbox and to what each bot has already heard, what needs a restart, and how to go back to one bot.
- **The owner's steps in Discord**, as a numbered list he can follow on a phone or a computer: per bot, creating the application, its name and avatar, the switches on the Bot page, the invite with exactly the permissions and scopes it needs, its role and what it may see per channel, which ids and tokens go into which variable names, and how he checks each step. The token goes only into the server's environment, never into a chat; the plan says how he puts it there. Checked against Discord's current documentation, with links.
- **Names and avatars.** A proposed name and avatar idea for each bot, for him to choose.
- **Personality files.** The full proposed text for each of the three, short (at most about 15 lines), in plain English, each with its own tone and focus, and the path it goes to. The plan checks them against each agent's role and brief: tone and focus only, no rule repeated, changed or contradicted, still short and clear enough for a phone. For each agent, the same sample message written in its tone.
- **Agent-to-agent messages.** How many went out in the last 7 days and to which chats, from the activity log. At least three ways to show fewer (for example only what needs him, one short line in place of the full text, one summary at a set time, a channel of their own), each with what he would see and miss, its cost and a recommendation. In each, the log keeps the full text or the plan says what is cut today, and he can still read a whole exchange when he wants; a failure or a refused message never goes silent.
- The work split into tickets of at most a day each, with what is config or text only kept apart from code, each with its Done means, its tests, its files and a worker budget (`arthur stats budget`), and any raise of a line budget named.
- The questions that are his to answer, each with options and a recommendation.

## Scope

In:
- The plan. It reads `packages/discord/`, `packages/orchestration/` (sessions, inbox, `agent tell`, notices, roles), `packages/activity/`, `docs/plugin-api.md`, `docs/setup.md`, the role and personality loading of the core, and Discord's documentation.

Out:
- Any code, config, personality file or Discord change: the plan only proposes them.
- The marketing agent's brief: its project's lead changes it.
- Telegram, unless a change to shared code would touch it: then the plan says how it stays as it is.
- Names of the owner's projects or clients: this repository is public, so the plan says "the coordinator", "the project's lead" and "the project's marketing agent", and leaves out ids of channels and users.

## Decisions

- 2026-12-30: Source: asked by the owner on Discord. He asked for a plan ticket with no code or config changes yet.
- 2026-12-30: Plan approved by the owner: plan.md at 4760ebf9; the owner: "AR-D1000 1, AR-D1001 1, AR-D995 1, AR-D996 2, AR-D997 1" (AR-D995)
- 2026-12-30: The new bots are named "Bruno - Lead" and "Daisy - Marketing", in place of the two names in plan.md; nothing else in the plan changes; the owner: "the names of the two new bots are "Bruno - Lead" and "Daisy - Marketing". Use them in the Discord steps you send me. Nothing else in the plan changes." (AR-D1026)
