# arthur agent

Usage: `arthur agent tell <coordinator|project|project/agent> '<text>'`. Comes with the `orchestration` plugin, which every config holds.

Puts one message in another session's inbox: the coordinator's, the agent of `<project>` (its lead, `arthur coordinator --help`, "Project agents"), or the role agent `<project>/<agent>` ("Role agents"). It is how work across projects passes through the coordinator: the coordinator hands a project with an agent its work with `arthur agent tell <project> '<the work>'`, and a project agent hands the coordinator what is not its own project's with `arthur agent tell coordinator '<what>'`. The agents of one project tell each other directly. The words after the name are the text, joined by spaces.

It emits `agent-told` `{ to, from, text, hop, chain }`, `to` and `from` the sessions' names (`coordinator`, `agent:<project>`, `agent:<project>/<agent>`), `hop` and `chain` as "The hop limit" says; every process that gets the event writes the message into the inbox of `to` once, as it does for every message (`arthur coordinator --help`, "The coordinator's inbox"), and a session removed since gets it in the coordinator's, a removed role agent in its lead's. It reaches that session's agent marked `[from <the sender's session>]`, as Arthur's own messages are, never as the owner's word: it never joins a running turn, and `arthur decision answer` never takes it as the owner's answer. A session that is down gets it once it is up again. It prints `arthur agent tell: queued for <session>, marked [from <session>]`.

The owner reads along: each tell is also a `notice`, `<from> to <to>: <text>`, the text on one line and cut to its first 300 characters, every value of the env file of 8 characters or more replaced by `[redacted]` before the cut. It goes to the chat of the session told, as that agent's other notices do (its channel at its place, every other channel at its main place; the coordinator's at every channel's main place), and the silent mode (`arthur silent --help`) holds it as it holds notices; with the option `agentTalk` it goes whole to a channel of its own instead (next section). The activity log (`arthur log --help`) has each tell with its hop.

## A channel of their own

The option `agentTalk: { plugin, place }` of `orchestration({ ... })` names one channel for what agents write to each other, for example a Discord channel's id, which the owner can mute: the channels where he talks with an agent then hold only what is for him (AR0907). Without it nothing changes.

- Each tell goes there whole, with its line breaks, the env file's values replaced as above; its `notice` holds `agentTalk: "<from>"` and that channel's `channel` and `place`. It goes by the sender's bot, the `instance` of its chat when that chat is on the same plugin, else by that plugin's main bot, as the coordinator's does.
- The reply to a turn that held only `[from …]` messages goes there too, by the bot of the session that wrote it. It goes where it goes without the option, to that session's own channel, when the turn held a message of the owner or of Arthur; when one of its messages was the fourth in a row, the last the hop limit lets through; or when the turn ran `arthur decision ask`, `arthur decision class propose` or `arthur silent ask`, refused or not. So to ask the owner something in such a turn, an agent runs one of them first. An ask counts for its own turn, and for the one its messages go again in when that turn ended without a reply.
- The silent mode holds neither, and a reply that goes there uses up no `arthur silent ask`.
- On Discord, let the coordinator's bot and every agent's see the channel: a bot that does not see it sends to its own main channel instead (`packages/discord/docs/discord.md`, "Sending"). The reply goes to that channel alone; the tell is a notice, which every other enabled channel plugin shows at its main place, whole, and in silent mode too.
- `arthur doctor` has one critical line for it while a project has an agent, `orchestration agentTalk`, which refuses the start of `arthur run` unless it reads `ok`: `missing: <plugin> provides no channel.send; plugins that do: <names, or none>`, since no other channel sends those replies.

## The hop limit

Each tell carries its chain, the sessions whose tells led to it, oldest first, this sender last; the chain's length is the tell's hop, and a tell may be hop 1 to 4:

- From a turn that holds a message of the owner (`[via <channel>]`) or of Arthur (`[Arthur]`, `[Arthur: <plugin>]`, the session plugin's own notices too), alone or beside `[from …]` messages, the chain starts again: hop 1. A message of the owner that joins a running turn counts from then on.
- From a turn of only `[from …]` messages, it goes on from the longest of their chains: one hop more.
- A tell after the turn (a command left running in the background, or a turn omp starts by itself) counts as one of that turn. The count is kept in `<session folder>/inbox/chain`.

A fifth hop is refused, naming the chain and the session told: `arthur agent tell: refused: hop 5 of a talk between agents with no message of the owner or of Arthur in it, past the limit of 4: agent:shop -> agent:shop/marketing -> agent:shop -> agent:shop/marketing -> agent:shop -> agent:shop/marketing; ask the owner in your reply instead`. Nothing is queued; the agent asks the owner, whose answer starts the count again. Without `agentTalk` nothing is shown. With it, each such refusal is also a `notice` in the sender's own channel (the coordinator's at every channel's main place), `<from> to <to>: not sent, past the limit of 4 messages between agents with none of yours: <text>`, the text on one line and cut as above, which the silent mode holds as any other.

## Refusals

Exit code 1:

- Outside a session, from a terminal: `arthur agent tell: refused: only a session of Arthur's tells another: the coordinator or a project agent, in its own omp`. Inside a job the CLI refuses it before it runs (`arthur help --help`).
- A name that is no session: `arthur agent tell: refused: no agent <name>; agents: coordinator, <each project with an agent and each role agent, as <project>/<agent>>`.
- The session it runs in: `arthur agent tell: refused: <name> is this session; tell another: <the others>`.
- A fifth hop, as "The hop limit" says.

Anything but `tell`, or no text, prints `usage: arthur agent tell <coordinator|project|project/agent> '<text>'` and exits 2.
