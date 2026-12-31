# The discord plugin

Roadmap entries 89 and 90: the owner talks to the coordinator from a private Discord server. Each bot keeps one outbound connection to Discord's gateway, so nothing listens on the internet; the owner's text, photos, videos, voice messages and files in the server's text channels reach the coordinator, `/name text` typed or picked from Discord's `/` menu runs a phone command, and the coordinator's replies and Arthur's notices come back through an outbox that survives Discord being away and a restart; `arthur send` sends files. It has no command of its own.

```ts
plugins: [orchestration({}), discord({ bots: [{ tokenEnv: "ARTHUR_DISCORD_BOT_TOKEN", guildIdEnv: "ARTHUR_DISCORD_GUILD_ID", userIdEnv: "ARTHUR_DISCORD_USER_ID", channelIdEnv: "ARTHUR_DISCORD_CHANNEL_ID" }] })],
```

## Options

In `discord({ ... })` in `arthur.config.ts`, checked at load; any other option or key is refused, naming its path:

- `bots`: at least one bot, each `{ name?, tokenEnv, guildIdEnv, userIdEnv, channelIdEnv }`, every one a variable's name: the bot's token, the id of the one server it answers, the owner's user id (the one user it answers) and the id of its main channel, where it sends what names no other: the coordinator's, or for an agent's own bot that agent's channel ("Several bots in one server"). At most one bot has no name; a name is lowercase letters, digits and single dashes, from a letter, and no two bots share one. A named bot's variables are `ARTHUR_DISCORD_<NAME>_...`, as for every named instance (`arthur config --help`).
- `apiUrl`: the REST API's address, default `https://discord.com/api/v10`; a test points it at its fake. `http` is refused unless the host is loopback (`localhost`, 127.0.0.0/8, `::1`).

At setup, a token that is not three parts of letters, digits, `_` and `-` joined by dots refuses the load with `bots[<i>].tokenEnv: <variable> does not hold a bot token as Discord's developer portal gives it: ...`, and an id that is not a positive whole number below 2^64 with `bots[<i>].<key>: <variable> does not hold a server id` (a user id, a channel id) `: a positive whole number below 2^64, as Copy ID gives it`; neither prints the value. A variable left unset is refused the same way.

Only `arthur run` starts the plugin, so only it connects and sends; a command such as `arthur stop` loads it and neither connects nor writes the outbox. What reaches it before its start, the replay of the event log among it, is queued at the start, in order.

## The connection

Each bot asks `GET /gateway/bot` with `Authorization: Bot <token>` and Discord's `User-Agent: DiscordBot (...)`, then opens Node's own `WebSocket` to the address it answers, with `?v=10&encoding=json`. The token goes only in that header and in the Identify payload, never in a URL, and only over `wss:`: any other gateway address (`ws:` is let through on loopback, for the tests) ends the connection with `discord bot <name>: the gateway address "<url>" is not wss:, and the token goes only over an encrypted connection`.

- Hello gives the heartbeat interval: the first heartbeat goes after a random part of it, then one every interval, each with the last sequence number; one Discord asks for (op 1) goes at once. Identify asks for the intents GUILDS, GUILD_MESSAGES and MESSAGE_CONTENT (33281) and no other.
- A heartbeat Discord did not acknowledge (op 11) before the next one closes the connection with 4000, which keeps the session, and the bot resumes (op 6) through READY's `resume_gateway_url`, with its `session_id` and the last sequence. So do op 7 (reconnect), op 9 with `d: true`, and any close Discord makes but those below.
- op 9 with `d: false`, and the closes 4007 and 4009, start a new session: op 9 after 1 to 5 s. A connection that never got to READY or RESUMED waits before the next try, 1 s doubling to 60 s; a failed `GET /gateway/bot` too, or the seconds its 429 gives, with one line on stderr said once: `discord bot <name>: GET /gateway/bot: <status>: <message>; the gateway connects again in <seconds> s`.
- A new session never identifies while `GET /gateway/bot` gives fewer than 50 session starts left: Discord resets the token after 1000 in a day. The bot says `discord bot <name>: only <n> of Discord's daily session starts are left, ...; the bot connects again once they reset, in <seconds> s` once and waits for `reset_after`, so a crash loop of restarts cannot burn the token.
- The closes Discord says not to retry end the bot's connection until the next start, said once on stderr and in a `notice` (which the coordinator's bot, Telegram or the terminal shows): 4004, `Discord refused the token in <tokenEnv> (4004 Authentication failed): reset it on the Bot page of the application at discord.com/developers/applications, put the new one in <tokenEnv> and restart Arthur`; 4014, `Discord refused the MESSAGE_CONTENT intent (4014 Disallowed intents): switch on Message Content Intent on the Bot page ...`; 4010 to 4013, each named. So does a 401 to `GET /gateway/bot`, which is how Discord answers a wrong token first: the line of 4004, with `(401 Unauthorized)`. None prints the token.
- A stop closes with 1000, so the bot shows offline. A close Discord does not answer within 5 s, as over a dead network path, counts as lost (1006): a stop ends, and a heartbeat's close resumes.

## Receiving

GUILD_CREATE gives the server's text channels (type 0), and CHANNEL_CREATE, CHANNEL_UPDATE and CHANNEL_DELETE keep that set, each with whether the bot sees it: Discord marks one it may not view with the channel flag CHANNEL_OBFUSCATED (`1 << 17`). When several bots share a server, one of them reads each channel ("Several bots in one server"); the others drop its messages unanswered. A `MESSAGE_CREATE` counts only when it is of the bot's server (`guild_id`), by the owner (`author.id`), has no `webhook_id` and is a plain message or a reply (type 0 or 19); anything else is dropped unanswered: another user, the bot itself, another server, a webhook, a system message. A direct message never arrives, since no DIRECT_MESSAGES intent is asked. An edit (`MESSAGE_UPDATE`) is no new message, so it is never heard.

- In the main channel the message becomes `message-received` `{ channel: "discord", parts }`; in another text channel of the server, and in a main channel an agent's chat names, it adds `place`, that channel's id; a message to a named bot adds `instance`, the bot's name. A message in a channel a project's `orchestration.project({ chat: { plugin: "discord", instance?, place } })` names reaches that project's agent, and its reply comes back there by that bot (`arthur coordinator --help`, "Project agents"); any other reaches the coordinator, whose reply goes to the main channel. For a chat that names no bot, the plugin answers `channel.main` with the main bot's name (none for the unnamed bot), so its messages, which carry that name as `instance` when every bot has a name, reach the agent too.
- The parts: the message's files first, in order, then its text, trimmed, as a `text` part. Each attachment is downloaded at once, since Discord's CDN links expire, from its signed `url`, which asks no token, so none goes with it, and saved whole as `.arthur/discord/media/<attachment id>-<file name>` (the name's last segment, without control characters or leading dots, so it stays in the folder; `<attachment id>` alone for a file without a name). A voice message (the message flag IS_VOICE_MESSAGE, 8192) is `voice`, with Discord's `duration_secs` as `seconds`; any other file goes by its `content_type`: `image/*` a `photo`, `video/*` a `video`, `audio/*` an `audio`, anything else, or none, a `file` (`application/octet-stream` when Discord gives no type). The plugin reads nothing of it.
- A file Discord does not hand over is a `text` part in its place saying why, `[<kind> <file name> not saved: <why>]`: `Discord's CDN answered <status>`, `Discord gave no url`, or the download's error. A stop during a download drops the message, which is then not heard, so the next start reads it again.
- A sticker, and a message with neither text nor a file (only a link's preview, say), gets `only text, photos, videos, voice messages, audio and files reach the coordinator: a sticker is not read` back in the channel it came in; a sticker's text, if any, still reaches the coordinator.
- A message the owner forwarded (`message_reference.type` 1, the original in `message_snapshots`) reaches the coordinator as the snapshot's files, then `[forwarded from <author>]` and the texts of the message and its snapshot, the author the event names (Discord's snapshot names none today, so it reads `a hidden sender`), without control characters, line or paragraph separators, format characters or `]`. One without text is the mark alone, after its files. It is never a phone command.
- Messages are heard one after another, in the order they came: one that waits for its downloads holds those after it, and a stop waits for the message in hand.

Discord does not replay what was written while the bot was away. So each GUILD_CREATE, which a new session brings, reads the messages of each channel the bot reads since the last one heard there, at most 10 minutes back (`GET /channels/{id}/messages?after=...`, which needs the Read Message History permission), oldest first, before what comes after it; a channel that becomes the bot's to read later is read the same way then. The last message heard in each channel is kept in `.arthur/discord/seen.json`, by bot, and what one bot heard counts as heard for every bot, so none is heard twice, by the same bot or another, across a restart; a broken file reads as nothing heard. A failed read is one line on stderr naming the channel. A message counts as heard once it is in the event log; a phone command, and a message that reaches no one, before it runs, so a restart never runs a command twice. A `seen.json` that cannot be written is one line on stderr, `discord bot <name>: message <id> is not kept as heard in <file>: <error>; a restart may read it again`, and the message still counts as heard in this process.

A message the event log cannot take (a full disk) is never dropped: it waits in memory, not heard yet, and goes, in order, before the next message the owner writes, which waits behind it while it still fails, or at the watchdog's retry, whichever comes first. One line on stderr, `discord bot <name>: message <id> is not saved: <error>; it goes with the owner's next message`, and one in the channel it came in, sent at once over REST with no file written: `Arthur could not save your message: <error>; it goes to the coordinator with your next message`. While any waits, the plugin answers `messages.stuck` (AR0805; orchestration's watchdog, `/jobs` and `/restart`: `arthur coordinator --help`, "The watchdog") with one line per bot, `<n> Discord message(s) from you not saved since <HH:MM>, cause: <the failure seen last>`, the time the oldest's, in `core.timeZone`, at once rather than after 5 minutes; asked with `{ retry: true }`, as the watchdog asks once a minute, it first gives them to the event log again, in order, and leaves out those it took. A phone command does not wait behind such a message. What still waits at a stop is read again at the next start when it is at most 10 minutes old and no later message of its channel counted as heard; a message read again while it waits is not taken twice.

## Sending

A reply goes by the bot each message it answers came through (its `answers`, read in the event log; each bot once); a reply that answers no message of a bot, and every notice, goes by the bot its `instance` names (a project agent's), else by the unnamed bot, else the first in the list:

- `coordinator-replied` whose `channels` hold `discord`, and a reply with no `channels`; a reply only for another channel is not sent.
- `notice`, unless `call("coordinator.silent", notice)` answers `true` (`arthur silent --help`).
- A `place` that is one of the server's text channels the bot sees is where it goes; without one, or with any other, it goes to the bot's main channel. A slice with a place waits until the gateway named the channels, or ended for good. A notice whose `channel` is another plugin's (a project agent's Telegram topic) goes by the unnamed bot, else the first, to the main channel: its `place` and `instance` are that channel's.
- Each send is `POST /channels/{id}/messages` with `allowed_mentions: { parse: [] }`, so no text pings anyone, and in quiet hours (`core.quietHours`) `flags: 4096` (SUPPRESS_NOTIFICATIONS): no push, only the badge.
- A text longer than one message goes in slices of at most 2000 UTF-16 units, each cut at its last line break; a line longer than a slice is cut inside it, never through a character of two units. A blank text sends nothing.

### The outbox

Every slice is first a file of `.arthur/discord/outbox/`, `{ bot, text, place? }`, named so that a plain sort is the order it was queued in, across processes. Each bot sends its own, oldest first, one process at a time holding `.arthur/discord/outbox.lock` (a named bot's `outbox-<name>.lock`), so a bot that waits holds no other bot's messages; a slice of a bot no longer in `bots` goes by the main bot.

- A send that fails (no answer in 30 s, Discord unreachable, a 5xx) is tried once more after 2 s; a `429` holds every send of that bot for its `retry_after`. A slice that fails the retry too stays, with every later slice of that bot, and goes first next time; one line on stderr, said once until a slice goes: `discord bot <name>: POST /channels/<id>/messages: <status>: <message>; the slice waits in <outbox> and goes first next time`. A `401`, the token refused, waits the same way without the retry, and goes after the restart with the new token.
- A slice waiting over 5 minutes is what the plugin answers to `messages.stuck` (AR0799; orchestration's watchdog, `/jobs` and `/restart`: `arthur coordinator --help`, "The watchdog"): one line per bot, `<n> Discord message(s) not sent since <HH:MM>[, cause: <the failure said last>]`, the time the bot's oldest slice's, in `core.timeZone`; none while nothing waits that long. Asked with `{ retry: true }`, as the watchdog asks once a minute, it also sends the outbox again, in `arthur run` only.
- A refused slice (any other 4xx: `404 Unknown Channel` for a channel deleted while it waited, a missing permission) moves to `outbox/refused/`, one line on stderr, and the next slices go; the first refusal since a slice of that bot last went is told in a `notice` with the slice.
- A file of the outbox that is not such a slice is set aside the same way, with a line and no notice. A send under way ends even at a stop; a wait is cut short.
- A text the outbox cannot take (a full disk) goes to Discord at once over REST, in slices, after the texts that went that way before it, to its place when the gateway named it, else to the main channel, with one line on stderr, `discord: <error>; the text goes to Discord directly, without the outbox`; none of its slices stays in the outbox. A stop waits for these sends, so a restart's own reply still goes. A send that fails then is one line, `<error>; this text is lost: <its first 200 characters>`.

### Alerts

`channel.alert`, which other plugins ask with a text, sends it at once by the main bot to its main channel over REST, in slices, as above: no outbox file, no event, and `coordinator.silent` is not asked, so silent mode never holds it. It sends whenever it is asked, started or not. A text that is not a string, or is blank, is refused: `channel.alert: expected a text, got <value>`; a failed send rejects with the call's line, `discord bot <name>: POST /channels/<id>/messages: <status>: <message>`.

### Sending files

`channel.send`, which `arthur send` asks (`arthur send --help`), sends files at once by the bot the message's `instance` names, else (no `instance`, or a name no bot has) by the unnamed bot, else the first, not through the outbox, so it needs no gateway: as one message, one multipart request (`POST /channels/{id}/messages` with `payload_json`, which holds the caption as `content`, `allowed_mentions: { parse: [] }`, `flags: 4096` in quiet hours and each file's `{ id, filename }` in `attachments`, and the files as `files[0]` to `files[n]`). A `place` goes where it is a text channel of that bot's server, asked of Discord (`GET /channels/{id}`); a place Discord says is no such channel (any 4xx, a 429 aside), one of another server, the main channel's id, and one that is no id go to that bot's main channel. So a project agent's files and the voice notes of its replies go to its chat's channel by its chat's bot (`arthur coordinator --help`, "Project agents"). A lookup or an upload that fails ends the send with Discord's line, `discord bot <name>: <call>: <status>: <message>`, never the token. It answers `sent <n> files in 1 message`.

Every file is checked before anything goes, and each problem is one line of the refusal: more than 10 files (`<n> files; Discord takes at most 10 in one message`); a caption over 2000 characters; a missing file or a folder (`<path>: no such file`); an empty one (`<path>: empty; Discord takes no empty file`); one over 20 MiB (`<path>: <size> bytes; Discord takes at most 20971520 (20 MiB) in one file`); the files and the caption together over 25 MiB (`<bytes> bytes in all; Discord takes at most 26214400 (25 MiB) in one message`). Discord's "Uploading Files" reference sets both limits.

## Phone commands

A message that starts with `/name` (1 to 32 letters, digits and underscores, then a space, a line break or its end), written by the owner, not forwarded and without a file, is a phone command, not a message to the coordinator: the plugin hands `/name` and the rest of the text to the host's command registry (`arthur help --help`, "Phone commands"), with `channel: "discord"` and the `place` and `instance` of the channel's agent, whichever bot heard it: the channel's id for one an agent's chat names or any other than the main channel, and the name of that chat's bot, else of the coordinator's. The reply goes back by the bot that heard it to the same channel, through the outbox like any reply, so one longer than a message goes in slices of at most 2000, in order.

- A name no phone command has gets the registry's line, `unknown command /<name>; phone commands: /a, /b`; the case counts, so `/Jobs` is unknown too.
- A text where the slash starts no such name (`/tmp/x is full`, `/ hi`, a name over 32 characters, a space before the slash) reaches the coordinator as any text, and so does `/name` in a message with a file.
- A forwarded `/name` is never run: it reaches the coordinator marked `[forwarded from ...]`. An edit to `/name` is no new message, so it runs nothing.
- A command written while Arthur was away, at most 10 minutes back, runs once at the start; it counts as heard before it runs, so a restart never runs it twice.
- A command is handled in its turn among the messages: those after it wait for its reply.

### The `/` menu

Typing `/` in the server lists the phone commands, each with its `about`, as Telegram's command menu does. At each READY (the start, and each new gateway session) each bot sets them as its server's guild commands (`PUT /applications/{application id}/guilds/{server}/commands`), each with one optional string option, `text`, for what follows the name. An `about` over Discord's 100 characters is cut to 99 with `…` after it. The set is sent only when it differs from what `.arthur/discord/commands.json` records for that application and server, so an unchanged start sends nothing; a broken record counts as empty. A refusal is one line on stderr, `discord bot <name>: PUT ...: <status>: <message>; the / commands are set again at the next start`, and leaves the record as it was.

A command picked there comes over the same gateway connection (an `INTERACTION_CREATE`), and every answer to it is an outgoing call, so nothing listens:

- From the owner, in the bot's server and one of its text channels, one the bot cannot see included, it is answered at once with a deferred answer (Discord shows the bot thinking), then runs exactly as `/name text` typed in that channel, with the same `channel`, `place` and `instance`: with several bots the menu lists each command once per bot, and any copy acts on the channel's agent. The reply fills the deferred answer, in slices of at most 2000 as follow-ups (`POST /webhooks/{application id}/{token}`); a blank reply says `/name gave no reply`.
- From anyone else, another server, a DM, a thread or another channel that is not one of the server's text channels, or before the bot knows its server's channels, it gets a refusal only the picker sees, `only the owner's commands in the server's text channels run`, and runs nothing.
- A deferred answer Discord refuses (it came after Discord's 3 s, or the interaction was replayed after a resume) runs nothing, said on stderr, so a command never runs twice; Discord shows that the application did not respond.
- A follow-up Discord refuses (its 15 minutes passed, or Discord is away) sends what was not sent through the outbox to the channel the command was picked in.
- A picked command does not wait behind the messages; a stop waits for it and its reply.
- The interaction's token never shows in a line on stderr: the call names it `{token}`.

## Doctor

`arthur doctor` shows five lines per bot, each `discord bot <name>: <requirement>`, none critical, so a token Discord reset never keeps the coordinator from starting: `token` and `Message Content Intent` (`GET /applications/@me`: its `flags` hold GATEWAY_MESSAGE_CONTENT or GATEWAY_MESSAGE_CONTENT_LIMITED), `server 2FA` (`mfa_level` 1) and `server members` (exactly you and the bots of `bots` configured on that server, from `GET /guilds/{id}?with_counts=true`: 2 with one bot, 4 with three), and `commands` (`GET /applications/{id}/guilds/{id}/commands` lists each phone command with the description the plugin sets, and no other), each with its fix. A 401, 403 or 404 is `missing: ...`; a Discord that does not answer within 5 s, or answers anything else, is `ok (Discord not reached: ...)`. `commands` is `missing` when the record says the menu is set but Discord lost it (the bot was removed and invited again): its fix is to invite the bot again with `applications.commands`, remove `.arthur/discord/commands.json` and restart Arthur.

Each project's chat on Discord gets one more line, not critical, `discord bot <name>: channel <id> of <project>[/<agent>]`: `ok` when its bot sees the channel (`GET /channels/{id}`), else `missing: bot <name> cannot see channel <id> (...)`; `missing: <id> is no text channel of its server`; or `missing: bot <other> reads channel <id>, not bot <name>`, when it is the coordinator's main channel or an earlier chat's. An id that a variable holds shows as that variable's name, as in every line of `arthur doctor`.

A project's chat (`orchestration.project({ chat: { plugin: "discord", instance?, place } })`) whose `instance` names a bot that is not in `bots` (a typo) gets another line instead, critical, which refuses the start of `arthur run`, since its agent would never hear the owner: `discord chat of <project>[/<agent>]: missing: no bot named "<instance>" in bots; the bots: <names, (unnamed) for the unnamed one>`. Its fix is to name one of those bots, or to leave `instance` out for the main bot. The chats are read from orchestration's `orchestration.chats`; a chat that names a bot of `bots`, or none, has no such line.

## Several bots in one server

Each agent can have a bot of its own, with its own name and picture: one entry of `bots` with a `name`, and that name as `instance` in the agent's chat (AR0905).

```ts
// in plugins:
discord({ bots: [
	{ tokenEnv: "ARTHUR_DISCORD_BOT_TOKEN", guildIdEnv: "ARTHUR_DISCORD_GUILD_ID", userIdEnv: "ARTHUR_DISCORD_USER_ID", channelIdEnv: "ARTHUR_DISCORD_CHANNEL_ID" },
	{ name: "lead", tokenEnv: "ARTHUR_DISCORD_LEAD_BOT_TOKEN", guildIdEnv: "ARTHUR_DISCORD_LEAD_GUILD_ID", userIdEnv: "ARTHUR_DISCORD_LEAD_USER_ID", channelIdEnv: "ARTHUR_DISCORD_LEAD_CHANNEL_ID" },
] }),
// in the project's file:
orchestration.project({ chat: { plugin: "discord", instance: "lead", place: "<the id of the lead's channel>" } }),
```

The unnamed bot, else the first, is the coordinator's. One bot reads each channel, whatever the others see, so a message is heard once and a typed `/name` runs once:

- The coordinator's main channel: the coordinator's bot.
- A channel an agent's chat names: that chat's bot, also when it is that bot's own main channel. When two chats name one channel, the first in the project list is heard there.
- Any other channel: the coordinator's bot.
- On a server the coordinator's bot is not on, the first bot of that server in the list stands for it.

A chat that names the coordinator's own bot and its main channel makes that channel the agent's: the coordinator then hears nothing there.

An agent's bot that cannot see its channel (hidden from it, or the bot is not on the server), or whose connection Discord ended for good (a wrong token), leaves the channel to the coordinator's bot: the coordinator gets the message, with what was written there in the last 10 minutes and not heard yet, and answers in the main channel, and `arthur doctor` names the bot and the channel. It takes the channel back once it sees it again. A phone command there still acts on the agent. In the first seconds after a start, before the agent's bot has listed its channels, or while it cannot reach Discord, the channel stays its own, and it reads what came meanwhile, at most 10 minutes back, once it is there.

A bot in trouble stops only itself: the others' messages go, and its own wait in the outbox.

### Adding a bot for an agent

For each agent, here the lead of a project; for another, write its name for `lead` and `LEAD`. The new bot stays offline, and nothing changes, until step 7.

1. **Application.** At discord.com/developers/applications make a New Application with the agent's name. Set the picture as its App Icon, and on its Bot page as the bot's avatar.
2. **Bot page.** Switch on "Message Content Intent" and leave the other two intents off; "Requires OAuth2 Code Grant" off; "Public Bot" off. Use Reset Token and copy the token: Discord shows it once. Never paste it in a chat.
3. **Token.** On the server, as Arthur's user, in bash; nothing shows while you paste:

   ```sh
   f=~/.config/arthur/.env
   read -rsp 'Token: ' t; printf '\nARTHUR_DISCORD_LEAD_BOT_TOKEN=%s\n' "$t" >> "$f"; unset t
   ```
4. **Invite.** Open the link of step 4 of "Setting it up" with this application's id, and pick your server. Never give a bot Administrator: it ignores every channel's permissions.
5. **Who sees what.** In each channel's settings, Permissions, add the bot's role and set View Channel to ✕ where it does not belong: an agent's bot sees its own channel alone. The code already keeps the others quiet; this is the second lock. Leave the coordinator's bot in the agent's channel for now.
6. **The ids.** Copy the agent's channel id (Developer Mode, step 5 of "Setting it up") and paste it here; the second line copies the server's id and yours from the first bot:

   ```sh
   f=~/.config/arthur/.env
   read -rp 'Channel id: ' id; printf '\nARTHUR_DISCORD_LEAD_CHANNEL_ID=%s\n' "$id" >> "$f"
   ids=$(for k in GUILD_ID USER_ID; do sed -n "s/^ARTHUR_DISCORD_$k=/ARTHUR_DISCORD_LEAD_$k=/p" "$f"; done); printf '%s\n' "$ids" >> "$f"
   ```
7. **Config.** Add the bot to `bots` and `instance` to the agent's chat, as above. Run `arthur config check` (the four new variables say `set`) and `arthur doctor`; both read the new config before any restart. Each Discord line must be `ok` but the new bot's `commands`, `missing` until its first start sets its `/` menu. Wait until every message is answered, no job runs and `.arthur/discord/outbox/` holds no `.json` file, then restart the service: `/restart` is not enough for a config change.
8. **Check.** Write "hi" in the main channel and in the agent's, then `/board` in each: one answer each, from the right bot.
9. **Last lock.** Set View Channel to ✕ for the coordinator's bot on the agent's channel, and write "hi" there again: still one answer. Not earlier, since a late reply to a message from before the switch goes out by the coordinator's bot.

The server's Settings, Integrations can limit each bot's commands to its own channel, so the `/` menu lists each once.

To go back to one bot, first give the coordinator's bot View Channel on the agent's channel again, then restore the old config as in step 7. A message still queued for the removed bot goes out by the coordinator's.

## Setting it up

About 15 minutes, once:

1. **Server.** In Discord, use "+" and "Create My Own" to make a server, then its main text channel (for example `#arthur`). Make one more text channel per project by hand when you want it.
2. **2FA.** Turn on two-factor login (an authenticator app) on your own account, then "Require 2FA for moderator actions" in the server's Safety Setup.
3. **Bot.** At discord.com/developers/applications make a New Application. On its Bot page use Reset Token and put the token in `ARTHUR_DISCORD_BOT_TOKEN` in the env file; switch on "Message Content Intent" (a bot in fewer than 100 servers needs only this switch) and switch off "Public Bot".
4. **Invite.** Open `https://discord.com/oauth2/authorize?client_id=<Application ID>&scope=bot+applications.commands&permissions=101376` and pick your server. `applications.commands` lets the bot set its `/` menu; Discord includes it with `bot` today, so a bot invited earlier with `scope=bot` needs nothing new. 101376 is View Channels (1024), Send Messages (2048), Attach Files (32768) and Read Message History (65536), and no other.
5. **The ids.** In User Settings, Advanced, turn on Developer Mode, then right-click (long-press on the phone) each and use Copy ID: the server into `ARTHUR_DISCORD_GUILD_ID`, your own name into `ARTHUR_DISCORD_USER_ID`, the main channel into `ARTHUR_DISCORD_CHANNEL_ID`.
6. **Config.** Add `discord({ bots: [...] })` as above to `arthur.config.ts` and run `arthur config check`: the four variables say `set`.
7. **Phone.** Set the server's notifications to "All Messages" on your phone.
8. **Check.** Restart the service, run `arthur doctor` (each Discord line `ok`), then write "hi" in the main channel, and `/board`, which Arthur answers at once. Type `/` in the channel: the phone commands are listed, and picking `/board` answers the same way.

Never paste a secret in a channel: Discord keeps every message on its servers.

Telegram can stay on beside it: a reply goes to the channel its message came from, and every notice goes to both. The day Discord is the only channel, set `telegram({ enabled: false, ... })`; a slice still waiting in `.arthur/telegram/outbox/` stays there unsent.
