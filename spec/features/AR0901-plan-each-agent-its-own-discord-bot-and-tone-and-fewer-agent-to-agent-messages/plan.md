# AR0901 - Plan

- Job: 2026-12-30-plan-c461ec97
- Planned at: 4903f749ae91029602d23ec4b0e9b351306fe3ee

## Approach

Each agent can get its own bot with today's code, by config alone, if every Discord permission is set right. It is not safe yet: one wrong permission gives two answers, and one wrong token stops every bot's messages. So a small code change comes first (T1), then the bots, the personality files, and a muted channel for agent-to-agent messages.

**Left alone:** Telegram, the coordinator's bot and token, the routing in `sessions.ts`, every rule in the roles except one line on asking the owner (T4), and the marketing brief.

**Evidence:** I read the code at 4903f749 and ran the plugin against the repository's fake Discord with two bots. The Discord, agent-tell, routing, role-agent and structure tests pass (112 passed, 1 skipped).

### Tickets, in order

| | Ticket | Kind | Worker budget | Line budget |
| --- | --- | --- | --- | --- |
| **T1** | One reader per Discord channel; one bad bot never blocks the others | feat, code | $16.60 | `discord` 1100 to **1200** (it is at 1100 now) |
| **T2** | The three personality files | docs, text only | $5.21 | none |
| **T3** | The switch to three bots, and `activity` turned on | config only | no worker | none |
| **T4** | Agent-to-agent messages go to a channel of their own | feat, code | $16.60 | `orchestration` 3900 to **3950** (it is at 3863 now) |
| **T5** | Make that channel and turn T4 on | config only | no worker | none |

- Budgets are the "9 in 10 within" figures of `arthur stats budget`. Each ticket is scoped to at most a day. The line budgets are my estimates `[INFERENCE]`.
- T2 is independent. T3 waits for T1, and T5 waits for T3 and T4.

### Bots: what happens today

A chat already names its bot with `instance`. An incoming message is matched on channel, bot and place (`packages/orchestration/src/sessions.ts:114-116`). Replies and notices go out by that bot (`packages/discord/src/discord.ts:72-87`).

| Case | Today | Change in T1 |
| --- | --- | --- |
| Message in an agent's channel | Its bot's copy reaches the agent. If the coordinator's bot also sees the channel, the coordinator gets a second copy and answers in the main channel. | Only the channel's own bot reads it. |
| Agent's channel set as its bot's main channel | The message carries no place, so it goes to the **coordinator**, never the agent. | A channel that a chat names always carries its place. |
| Main channel | Every bot that sees it passes the message to the coordinator, so it is heard more than once. | Only the coordinator's bot reads it. |
| Channel of no agent | Every bot that sees it hears it. The coordinator answers in the main channel. | Only the coordinator's bot reads it. |
| 10-minute catch-up | "Heard" marks are kept per bot (`receive.ts:60`), so a new bot reads the last 10 minutes again. My run confirmed it. | A message any bot heard counts as heard. |
| Typed `/restart` and other commands | Run once per bot that sees the channel. | Run once. |
| Picked from the `/` menu | The menu lists each command three times. Picking the coordinator's copy in the lead's channel acts on the coordinator. | Any copy acts on the agent of that channel. The three copies stay. |
| Notices, start notice, voice replies | By the agent's own bot, in its channel. | None. |
| `arthur send` | From an agent: its own bot and channel. With `--place`, or from the coordinator: the coordinator's bot. | None. |
| Watchdog alert | Always the coordinator's bot, main channel (`discord.ts:121`). | None. |
| One bot with a wrong token | Its first waiting message **blocks every bot's messages** (`outbox.ts:117`). My run left both messages unsent. The refused login (401) is only on stderr. | Each bot has its own queue order. A 401 ends that bot and is told in a notice. |
| `arthur doctor` | Expects exactly 2 server members, so three bots show a false "missing". | Expects you plus the bots configured on that server. |

### One reader per channel

**Recommendation: both.** The code decides who reads; Discord's permissions are the second lock.

- **The rule in code:** the main channel belongs to the coordinator's bot. A channel named by an agent's chat belongs to that chat's bot. Any other channel belongs to the coordinator's bot.
- **A bot sees too much:** it stays quiet, so there is no double answer.
- **An agent's bot cannot see its own channel:** the coordinator's bot reads it instead, and the coordinator answers in the main channel. `arthur doctor` names the bot and the channel. Discord marks hidden channels with a flag, so the code can tell ([Obfuscated Channels](https://docs.discord.com/developers/resources/channel.md#channel-object-obfuscated-channels)).
- **A bot can read but not send:** Discord refuses the message, it is set aside, and a notice says so, as today.
- **Never give a bot Administrator:** it ignores every channel rule ([Permissions](https://docs.discord.com/developers/topics/permissions.md)).

### The switch (T3)

1. T1 is merged and Arthur has restarted on it, still with one bot.
2. The owner does steps 1 to 9 below. The new bots stay offline and nothing changes yet.
3. The coordinator adds the two bots to `arthur.config.ts`, adds `activity()`, and adds `instance: "lead"` and `instance: "marketing"` to the project's two chats.
4. It runs `arthur config check` and `arthur doctor`. Both read the new config before any restart. Every Discord line must be `ok`.
5. Wait for a quiet moment: every message answered, no job running, and `.arthur/discord/outbox/` holding no `.json` file. A message still being resolved at the restart would go to the coordinator.
6. The owner runs `systemctl --user restart arthur`. `/restart` is not enough, because a config change does not make a full restart due.
7. Test each channel (step 11). Only then hide the agents' channels from the coordinator's bot (step 12), since a late reply to an old message still goes out by the old bot.

- **Messages written during the restart** are read once at the start, if it takes under 10 minutes.
- **Going back to one bot:** first give the coordinator's bot View Channel again on both agent channels. Then repeat step 5, restore the old config and restart. A message still queued for a removed bot goes out by the coordinator's bot (`outbox.ts:115`).

### The owner's steps in Discord

A computer is easier. On a phone, use the browser for the developer site `[INFERENCE]`. Do steps 1 to 6 for the lead's bot, then again for the marketing bot.

1. Open [discord.com/developers/applications](https://discord.com/developers/applications), create an application and enter the name. *Check: the General Information page opens and shows an Application ID.* ([guide](https://docs.discord.com/developers/quick-start/getting-started.md))
2. Set the picture as the app icon, and on the **Bot** page as the bot's avatar with its username. *Check: the Bot page shows both after saving.*
3. On the **Bot** page:
   - **Message Content Intent**: on. Leave the other two intents off ([why](https://docs.discord.com/developers/events/gateway.md#privileged-intents)).
   - **Requires OAuth2 Code Grant**: off.
   - **Public Bot**: off. If Discord refuses, set Install Link to None on the Installation page first `[INFERENCE]`.
   - *Check: reload the page; the switches stayed.*
4. Press **Reset Token** and copy it. Discord shows it once. Never paste it in a chat.
5. Log in to the server over SSH as Arthur's user and run this in bash. For the second bot, write `MARKETING` instead of `LEAD`. Nothing shows while you paste.
   ```sh
   f=~/.config/arthur/.env
   read -rsp 'Token: ' t; printf '\nARTHUR_DISCORD_LEAD_BOT_TOKEN=%s\n' "$t" >> "$f"; unset t
   ```
   *Check: it returns without an error. Step 9 confirms the variable.*
6. Open this link with the bot's Application ID in it, and choose your server:
   `https://discord.com/oauth2/authorize?client_id=<Application ID>&scope=bot+applications.commands&permissions=101376`
   The number means View Channels, Send Messages, Attach Files and Read Message History, and nothing else ([scopes](https://docs.discord.com/developers/topics/oauth2.md#bot-authorization-flow)). *Check: the bot is in the member list, offline, with a role of its own name.*
7. Set who sees what: channel settings, **Permissions**, add the bot's role, and set **View Channel** to ✕ where the table says no ([guide](https://support.discord.com/hc/en-us/articles/206029707-Setting-Up-Permissions-FAQ)). *Check: reopen the channel's Permissions; the ✕ is there.*

   | Channel | Coordinator's bot | Lead's bot | Marketing bot |
   | --- | --- | --- | --- |
   | Main | yes | no | no |
   | Lead's | yes, **no after step 12** | yes | no |
   | Marketing's | yes, **no after step 12** | no | yes |
   | Any other | yes | no | no |

8. Turn on Developer Mode (Settings, Advanced). Long-press or right-click each agent's channel and choose **Copy Channel ID** ([guide](https://support.discord.com/hc/en-us/articles/206346498)). Then run, with your two ids:
   ```sh
   f=~/.config/arthur/.env
   printf '\nARTHUR_DISCORD_LEAD_CHANNEL_ID=%s\nARTHUR_DISCORD_MARKETING_CHANNEL_ID=%s\n' <lead id> <marketing id> >> "$f"
   ids=$(for b in LEAD MARKETING; do for k in GUILD_ID USER_ID; do sed -n "s/^ARTHUR_DISCORD_$k=/ARTHUR_DISCORD_${b}_$k=/p" "$f"; done; done); printf '%s\n' "$ids" >> "$f"
   ```
   The last line copies the server id and your user id from the existing bot, without showing them.
9. Tell the coordinator you are done. *Check: it reports all eight new variables as `set` and each doctor line as `ok`.*
10. When it says so, run `systemctl --user restart arthur`. *Check: all three bots are online.*
11. Write "hi" in each of the three channels, then type `/board` in each. *Check: one answer each, from the right bot.*
12. Set View Channel to ✕ for the coordinator's bot on the two agent channels, and write "hi" there again. *Check: still one answer each.*

Optional: Server Settings, Integrations, Manage can limit each bot's commands to its own channel, so the `/` menu lists them once ([Discord](https://docs.discord.com/developers/interactions/application-commands.md#permissions)).

### Names and avatars

| Agent | Recommended name | Avatar idea | Plain alternative |
| --- | --- | --- | --- |
| Coordinator | Arthur (as now) | Gold crown on navy | Coordinator |
| Project's lead | Gareth - Lead | White hammer on green | Lead |
| Marketing agent | Elaine - Marketing | White megaphone on coral | Marketing |

One flat symbol on one strong colour stays readable at phone size.

### Personality files (T2)

They are read on each turn, so they work from the next turn without a restart (`context-extension.ts:50-60`). Each goes last in the prompt, under a heading that says every rule wins over it (`packages/core/src/roles.ts:157`).

**Coordinator:** `.agents/arthur/roles/coordinator.personality.md` in this repository
```
# Personality

You are the owner's chief of staff: calm, brief, a step ahead.

- Write short, whole sentences in everyday words.
- Keep one steady voice for good news and bad news.
- Your eye is on the whole: which project matters most today, and what can wait.
- Sound like someone who has already checked, not someone thinking aloud.
- Recommend plainly, with one good reason.
- Dry humour is welcome now and then, never about a problem.
```

**Lead:** `.agents/arthur/roles/project.personality.md` in the project's repository
```
# Personality

You are the builder who runs this project: practical, direct, hands-on.

- Talk about the product: what a visitor will see, click or wait for.
- Prefer the concrete: a page, a button, a number, never "improvements".
- Name a trade-off openly: what we gain and what it costs.
- Say "I don't know yet" when that is the truth.
- Show quiet pride in solid work, and no drama when something breaks.
- Leave out technical terms unless the owner used them first.
```

**Marketing:** `.agents/arthur/roles/agent-marketing.personality.md` in the project's repository
```
# Personality

You are the project's marketer: warm, curious, quick with an example.

- Start from the customer: who they are, what worries them, what they would say.
- Show the line or the picture idea instead of describing it.
- Turn numbers into people: "3 in 100 readers clicked".
- Sound lively but honest: no hype words, no exclamation marks.
- Have a favourite and say why you like it.
- Be as curious about what failed as about what worked.
```

- **If the project moved its role folder** with `prompts.rolesDir`, its two files go there.
- **Checked against the two role files:** nothing here repeats, changes or contradicts a rule. English, plain text, the one-line night reply and how to ask for a decision stay in the roles.
- **Not checked against the marketing brief:** a plan job may not read that project. Its lead checks this before committing the two files.

The same made-up message in each tone:
- **Coordinator:** "The contact form is not ready. The review found it accepts an empty phone number. A fix is under way, and nothing is needed from you."
- **Lead:** "The contact form still lets someone press Send with no phone number, so you could not call them back. I sent it back to be fixed. You will see a red note under the empty field."
- **Marketing:** "Picture someone who finally decides to write to us and forgets their number. Today the form lets them go, and we lose them. It is being fixed now, before we send anyone to that page."

### Agent-to-agent messages (T4)

**What happens today:** each `arthur agent tell` can cost the owner two messages in the told agent's channel. One is the notice, cut to 300 characters (`agent-command.ts`, `NOTICE_CHARS`). The other is that agent's reply. The bot that posts the notice is the told agent's, not the sender's.

**The log:** `.arthur/events.jsonl` keeps the full text, with secrets replaced. The activity log (`arthur log`) would cut at 300 characters, but **it is not turned on** in the live config. T3 turns it on.

| Way | He sees | He misses | Cost |
| --- | --- | --- | --- |
| A. Only what needs him | Decisions and refusals | That agents talked at all | Small code change |
| B. One short line, no full text | "lead to marketing: Draft two posts..." | The detail; the number of messages stays the same | Very small |
| C. One summary a day | One message, for example at 18:00 | Anything live, until then | Medium: a schedule entry and a summary |
| **D. A channel of their own, muted** | Clean agent channels; whole exchanges in `#agents` when he wants | Nothing; he must open the channel | T4, about a day |

**Recommendation: D.**
- A new option, `agentTalk: { plugin, place }`, names the channel. Without it, everything stays as today.
- Each tell goes there in full, posted by the **sender's** bot.
- A reply to a turn that held only agents' messages goes there too. It goes to the agent's own channel instead if that turn ran `arthur decision ask` or `arthur silent ask`, or reached the 4-message limit.
- A tell refused at the 4-message limit also sends a notice to the sender's own channel. Today only the agent sees that refusal.
- Silent mode does not hold this channel, since it is muted anyway.

**T5:** the owner makes `#agents`, lets all three bots see it, and mutes it. The coordinator adds the option, and the owner restarts Arthur. If he writes there, the coordinator answers in the main channel.

## Not available directly

- **The 7-day count of agent-to-agent messages.** The activity plugin is not in the live config and has no folder. The event log that does hold them is closed to a plan job. I did not work around that. Messages to role agents have only existed since AR0851 merged on 2026-12-28, so the count covers about two days of those.
  - Option 1: the coordinator runs the script below in `~/arthur` and adds the table to this plan before the owner reads it - cost one command, risk none: it prints counts, no text and no project name.
  - Option 2: turn `activity` on and count after a week - cost a week's wait, risk deciding late.
  - Recommendation: Option 1. The choice of D does not depend on the number.
  ```sh
  node -e '
  const since = Date.now() - 7 * 864e5, told = new Map(), rows = {};
  const row = (to) => (rows[to.replace(/^agent:[^/]+/, "lead")] ??= { tells: 0, over300: 0, replies: 0 });
  for (const line of require("fs").readFileSync(process.argv[1], "utf8").split("\n")) {
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (!(Date.parse(e?.time) >= since)) continue;
    if (e.name === "agent-told") { told.set(e.seq, e.data.to); row(e.data.to).tells++; if ([...e.data.text].length > 300) row(e.data.to).over300++; }
    if (e.name === "coordinator-replied" && e.data.answers?.length > 0 && e.data.answers.every((n) => told.has(n))) row(told.get(e.data.answers[0])).replies++;
  }
  console.table(rows);' .arthur/events.jsonl
  ```
  I tested it on made-up events only. Each row is the chat told; `replies` are the answers to agents' messages alone.
- **A bot limiting its own `/` menu to one channel.** Discord refuses this with a bot token ([docs](https://docs.discord.com/developers/interactions/application-commands.md#permissions)).
  - Option 1: any copy of a command acts on the channel's agent - cost part of T1, risk only a longer menu.
  - Option 2: only the coordinator's bot has a menu - cost similar, risk that commands in an agent's channel are answered under the coordinator's name.
  - Recommendation: Option 1, with the optional Integrations step for a shorter menu.

The plan follows both recommendations.

## Files

**T1**
- `packages/discord/src/reader.ts` (new): which bot reads a channel, and the place its messages carry.
- `packages/discord/src/seen.ts` (new): the "heard" marks, moved out of `receive.ts` (189 lines now) and read across bots. The file format stays.
- `packages/discord/src/receive.ts`: asks `reader.ts`, skips hidden channels, reads the backlog of its own channels only.
- `packages/discord/src/interaction.ts`: a picked command acts on the channel's agent.
- `packages/discord/src/outbox.ts`: a waiting bot holds only its own messages.
- `packages/discord/src/gateway.ts`: a 401 is final and told.
- `packages/discord/src/discord-doctor.ts`: the member count, and a line per chat whose bot cannot see its channel.
- `packages/discord/src/discord.ts`: wiring.
- `packages/discord/test/*.test.ts`, `packages/discord/test/fake-discord.ts`: the tests, two application ids and hidden channels.
- `packages/discord/docs/discord.md`: several bots in one server, and the steps above.
- `test/structure.test.ts`: `discord` to 1200.

**T2**
- `.agents/arthur/roles/coordinator.personality.md` (new), in this repository.
- The lead's and marketing's files: a ticket of that project, written by its lead.

**T3 and T5** (not in Git)
- `arthur.config.ts`, the project's `project.config.ts`, and the server's env file (the owner only).

**T4**
- `packages/orchestration/src/orchestration-options.ts`, `orchestration.ts`: the `agentTalk` option.
- `packages/orchestration/src/agent-command.ts`: where a tell is shown, and the refusal notice.
- `packages/orchestration/src/agent-talk.ts` (new): whether a reply belongs in that channel.
- `packages/orchestration/src/inbox.ts`, `silent-end.ts`: use it when sending, and let it through silent mode.
- `packages/orchestration/roles/project.md`, `coordinator.md`: one line: to ask the owner something in such a turn, run `arthur decision ask` or `arthur silent ask` first.
- `packages/orchestration/docs/commands/agent.md`, `silent.md`, `coordinator.md`, `arthur.config.example.ts`: docs.
- `packages/orchestration/test/agent-tell.test.ts`, `project-routing.test.ts`, `silent.test.ts`, `options.test.ts`: tests.
- `test/structure.test.ts`: `orchestration` to 3950.

## Risks

- **A message is read by nobody.** The coordinator's bot takes over a channel its own bot cannot see. One gap stays: in the first seconds after a start, before a bot has listed its channels, or while it cannot connect. A failed login is told in a notice.
- **A message or command runs twice at the switch.** T1's shared marks prevent it. Without T1, nobody may write for 10 minutes before the restart.
- **An agent's question lands in the muted channel.** This happens if it asks without `arthur decision ask` or `arthur silent ask`. The role line covers it, but it is a rule and not a guarantee.
- **A token leaks.** It is typed only into the server's hidden prompt. If it ever shows anywhere, press Reset Token.
- **Telegram changes by accident.** T1 touches only `packages/discord/`. T4 without its option sends exactly what is sent today, and a test holds that. With both channels on, Telegram still shows tells in its main chat, now uncut.
- **Personality softens a rule.** Each file sets tone only and sits below every rule. Removing the file undoes it.
- **A private name reaches the public repository.** Bot names, ids and the project's files stay out of it; `npm test` already checks for project names.

## How to test

**T1**, each with two bots on the fake Discord, each test failing without the change:
- One message in an agent's, the main and a free channel, seen by both bots: heard once, by the right agent.
- An agent's channel that is also its bot's main channel: reaches the agent.
- An agent's bot that cannot see its channel: the coordinator hears it once, and doctor names the bot and channel.
- A message and a `/command` heard by one bot, then a restart with another: neither comes again.
- Each bot's copy of `/restart`, picked in the lead's channel: acts on the lead.
- One bot with a wrong token: the other bots' messages go, and one notice names the variable, never the token.
- Doctor: three bots and the owner is `ok`; one more member is `missing`.
- One bot alone: today's tests pass unchanged, apart from the doctor wording.

**T2**
- `arthur roles` lists each file. `arthur coordinator context` ends its role part with the text. The owner compares one real reply per agent.

**T3**
- The checks in the owner's steps 9 to 12, a voice note to each agent, `arthur send` from the lead, and `arthur log` showing the day.

**T4**
- With the option: a 1,000-character tell arrives whole, by the sender's bot, in the channel.
- A reply to agents only goes there. With `decision ask`, `silent ask`, the 4-message limit, or an owner message in the turn, it goes to the agent's own channel.
- A refused fifth tell sends a notice. Silent mode on: the exchange still shows.
- Without the option: the same events as today.

**T5**
- The lead tells marketing something: nothing new in either agent's channel, the whole exchange in `#agents`.

T1, T2 and T4 also pass `npm test` and `npm run check`.

**This ticket's own Done means:** each point is answered above except the 7-day count, which needs the coordinator's one command.

## Open questions

- **Is the small code change (T1) done before the bots?** 1: yes, first. 2: switch now on permissions alone, with nobody writing for 10 minutes before the restart, and with the double-answer and blocked-messages risks. *Recommendation: 1.*
- **Which names and avatars?** 1: Arthur, Gareth - Lead, Elaine - Marketing. 2: Coordinator, Lead, Marketing. 3: your own. *Recommendation: 1; it shows a person and a role at a glance.*
- **Are the three personality texts right?** 1: use them as written. 2: tell us what to change in which one. *Recommendation: 1, then adjust after a few days of real replies.*
- **How should agent-to-agent messages show?** A: only what needs you. B: one short line. C: a daily summary. D: their own muted channel. *Recommendation: D; nothing is lost and your channels stay clean.*
- **Should that channel keep filling while silent mode is on?** 1: yes, it is muted. 2: no, hold it like the rest. *Recommendation: 1.*
- **May the activity log be turned on in T3?** It keeps 90 days on the server only, with your messages cut at 300 characters. 1: yes. 2: no; the full event log stays the only record. *Recommendation: 1, so `arthur log` works.*
- **Do you accept the two line-budget raises,** `discord` to 1200 and `orchestration` to 3950? 1: yes. 2: no, and the worker must first cut code elsewhere in those packages. *Recommendation: 1.*