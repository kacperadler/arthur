import type { Host } from "@arthur/core/plugin";
import { interaction } from "./interaction.ts";
import { attachments } from "./media-in.ts";
import { setMenu } from "./menu.ts";
import { direct } from "./outbox.ts";
import { readers } from "./reader.ts";
import { type Bot, record, rest } from "./rest.ts";
import { after, seenMarks } from "./seen.ts";

// What one bot hears through the gateway (spec/roadmap.md, entries 89 and 90): the server's text channels, from GUILD_CREATE and
// the CHANNEL_ events, and the owner's messages in those it reads (reader.ts). A message counts when it is of the bot's server, by
// the owner (`author.id`), not a webhook's, a plain one or a reply. `/name text` he did not forward and sent without a file is a
// phone command, routed to the host's registry with its channel, place and instance, the reply sent back there. Any other becomes
// `message-received` `{ channel: "discord", parts, place?, instance? }`, its files first (media-in.ts), then its text. One in a
// thread, a forum post or a voice channel's chat gets a line back in the main channel instead, by the first bot that sees it; a
// sticker, or a message of neither text nor files, a line where it came. One the owner forwarded is marked `[forwarded from
// <author>]` and never a command. An edit is no new message, so it is never heard. A new session (GUILD_CREATE), and a channel
// that becomes the bot's to read, also brings what the owner wrote there since the last message heard (seen.ts), at most 10
// minutes back, so what he wrote while Arthur was away comes once: docs/discord.md. A message the event log cannot take (a full
// disk) waits here and goes before the next one, or at `messages.stuck`'s retry, and the owner is told at once over REST. Each
// READY sets the bot's `/` menu (menu.ts); a command picked there is answered beside the messages, never behind them (interaction.ts).

export type Send = (bot: Bot, text: string, place: string | undefined) => void;
// What a bot hears: `sees` whether it sees a text channel, undefined until GUILD_CREATE named them, false for each once it hears
// nothing (`lost`: its connection ended for good, or it is not on its server); `catchUp` reads what waits in the channels that
// became its own; `on` takes each dispatch; `idle` is the end of the messages, the menu and the picked commands in hand; `stuck`
// its `messages.stuck` lines.
export type Ear = { sees(channel: string): boolean | undefined; lost(): void; catchUp(): void; on(type: string, data: Readonly<Record<string, unknown>>): void; idle(): Promise<void>; stuck(retry: boolean): string[] };
type Message = Readonly<Record<string, unknown>> & { readonly id?: unknown; readonly channel_id?: unknown; readonly content?: unknown };

const OLDEST_MS = 600_000;
// Discord's epoch, the first millisecond of 2015, from which a snowflake's top 42 bits count.
const EPOCH = 1420070400000n;
export const OTHER = "only text, photos, videos, voice messages, audio and files reach the coordinator: a sticker is not read";
export const ELSEWHERE = "a message outside the server's text channels (a thread, a forum post, a voice channel's chat) was not read: only the text channels reach Arthur";

const list = (value: unknown) => (Array.isArray(value) ? (value as readonly unknown[]) : []);
// Whether the bot may view a channel: Discord's channel flag CHANNEL_OBFUSCATED (1 << 17) marks one it may not.
const visible = ({ flags }: Readonly<Record<string, unknown>>) => (Number(flags) & (1 << 17)) === 0;
// A phone command: 1 to 32 letters, digits and underscores after the slash, then a space, a line break or the end.
const COMMAND = /^\/(\w{1,32})(?=\s|$)/;

// `changed` is called when the channels the bot sees change. `seen` and `who` are shared by a process's bots; left out, for a bot alone.
export function receiver(host: Host, bot: Bot, send: Send, changed: () => void, signal: AbortSignal, seen = seenMarks(host.folder), who = readers([bot], bot, () => [], () => undefined)): Ear {
	// The server's text channels, each with whether the bot sees it; `gone` once it hears nothing.
	let [channels, gone] = [undefined as Map<string, boolean> | undefined, false];
	// The channels it reads whose backlog it read in this session; a message in any other comes with that backlog.
	const caught = new Set<string>();
	// Messages are handled one after another, a backlog before what came after it.
	let chain = Promise.resolve();
	const pending = new Set<Promise<void>>();
	const track = (work: Promise<void>) => {
		pending.add(work);
		void work.then(() => pending.delete(work));
	};
	// The messages the event log did not take, oldest first, each with when it first failed: each goes again, in order, before the next,
	// and is heard once it went; `cause` is why the last try failed.
	const unsaved: { readonly id: string; readonly channel: string; readonly at: number; readonly data: Readonly<Record<string, unknown>> }[] = [];
	let cause = "";
	const emit = () => {
		for (let next = unsaved[0]; next !== undefined; next = unsaved[0]) {
			host.events.emit("message-received", next.data);
			unsaved.shift();
			seen.keep(bot, next.channel, next.id);
		}
	};
	const mine = (channel: string) => channels?.get(channel) === true && who.reads(bot, channel) === bot;

	const hear = async (message: Message, live: boolean) => {
		const [channel, id] = [String(message.channel_id), String(message.id)];
		const author = record(message.author);
		if ((live && message.guild_id !== bot.guild) || author.id !== bot.user || message.webhook_id !== undefined || ![0, 19].includes(Number(message.type))) return;
		const elsewhere = channels?.has(channel) === false;
		if ((!elsewhere && !(caught.has(channel) && mine(channel))) || !seen.take(channel, id)) return;
		if (elsewhere) return send(bot, ELSEWHERE, undefined);
		const forward = record(message.message_reference).type === 1;
		const sources = [message, ...(forward ? list(message.message_snapshots).map((each) => record(record(each).message)) : [])];
		const texts = sources.map((each) => String(each.content ?? "").trim()).filter((text) => text !== "");
		const from = who.from(bot, channel);
		// Saved before the message counts as heard, so one a stop cut short is read again at the next start.
		const files = await attachments(host.folder, sources, signal);
		if (signal.aborted) return;
		const command = forward || files.length > 0 || typeof message.content !== "string" ? null : COMMAND.exec(message.content);
		const nothing = texts.length === 0 && files.length === 0 && !forward;
		// Heard before it runs, so a restart never runs a command twice; one that reaches no one, at once too.
		if (command !== null || nothing) seen.keep(bot, channel, id);
		if (command !== null) return send(bot, await host.commands.route(`/${command[1]}${command.input.slice(command[0].length)}`, who.asked(bot, channel)), from.place);
		if (nothing || sources.some((each) => list(each.sticker_items).length > 0)) send(bot, OTHER, from.place);
		if (nothing) return;
		const text = forward ? [`[forwarded from ${origin(sources.slice(1))}]`, ...texts].join(" ") : texts.join(" ");
		unsaved.push({ id, channel, at: host.clock.now().getTime(), data: { ...from, parts: [...files, ...(text === "" ? [] : [{ kind: "text", text, mime: "text/plain" }])] } });
		try {
			emit();
		} catch (error) {
			const why = (cause = (error as Error).message);
			console.error(`discord bot ${bot.label}: message ${id} is not saved: ${why}; it goes with the owner's next message`);
			const told = direct(host, bot, `Arthur could not save your message: ${why}; it goes to the coordinator with your next message`, channel);
			track(told.catch((failed: Error) => console.error(`${failed.message}; the owner was not told that message ${id} is not saved`)));
		}
	};

	// What the owner wrote in each channel that became the bot's to read, since the last message heard there, at most 10 minutes
	// back, oldest first.
	const backlog = async () => {
		for (const channel of [...caught]) if (!mine(channel)) caught.delete(channel);
		const floor = String((BigInt(host.clock.now().getTime() - OLDEST_MS) - EPOCH) << 22n);
		for (const channel of [...(channels?.keys() ?? [])].filter((each) => mine(each) && !caught.has(each))) {
			caught.add(channel);
			const since = after(seen.last(channel), floor) ? seen.last(channel) : floor;
			try {
				const messages = list(await rest(bot, "GET", `/channels/${channel}/messages?after=${since}&limit=100`, undefined, signal)).map(record);
				for (const message of messages.toSorted((a, b) => (after(a.id, String(b.id)) ? 1 : -1))) await hear({ ...message, channel_id: channel }, false);
			} catch (error) {
				if (signal.aborted) return;
				console.error(`${(error as Error).message}; what the owner wrote in channel ${channel} while Arthur was away is not read`);
			}
		}
	};
	const lost = () => {
		gone = true;
		changed();
	};

	return {
		sees: (channel) => (gone ? false : channels && channels.get(channel) === true),
		lost,
		catchUp: () => void (chain = chain.then(backlog)),
		on(type: string, data: Readonly<Record<string, unknown>>) {
			if (type === "GUILD_CREATE" && data.id === bot.guild) {
				channels = new Map(list(data.channels).map(record).filter((each) => each.type === 0).map((each) => [String(each.id), visible(each)]));
				gone = false;
				chain = chain.then(() => caught.clear());
				changed();
			} else if (type.startsWith("CHANNEL_") && data.guild_id === bot.guild && channels !== undefined) {
				const id = String(data.id);
				if (type !== "CHANNEL_DELETE" && data.type === 0) channels.set(id, visible(data));
				else channels.delete(id);
				// Nothing was written in a new channel before its event.
				if (type === "CHANNEL_CREATE") chain = chain.then(() => void caught.add(id));
				changed();
			} else if (type === "MESSAGE_CREATE") {
				// A message that fails is said and dropped; those after it are still heard.
				chain = chain
					.then(() => hear(data, true))
					.catch((error: Error) => console.error(`discord bot ${bot.label}: message ${String(data.id)} is not read: ${error.message}`));
			} else if (type === "READY") {
				if (!list(data.guilds).some((each) => record(each).id === bot.guild)) lost();
				const { id } = record(data.application);
				if (typeof id === "string" && /^\d{1,20}$/.test(id)) track(setMenu(host, bot, id, signal));
			} else if (type === "INTERACTION_CREATE") {
				// A command can be picked in a channel the bot does not see too.
				const [channel, known] = [String(data.channel_id), channels];
				track(interaction(host, bot, data, known?.has(channel) === true, () => who.asked(bot, channel), send).catch((error: Error) => console.error(`discord bot ${bot.label}: a / command failed: ${error.message}`)));
				// Removed from the server; `unavailable` is an outage of Discord's.
			} else if (type === "GUILD_DELETE" && data.id === bot.guild && data.unavailable !== true) lost();
		},
		idle: async () => {
			await chain;
			await Promise.all(pending);
		},
		// The messages waiting for the event log, since the oldest, with the last failure; given to it again first when `retry`.
		stuck(retry: boolean) {
			if (retry)
				try {
					emit();
				} catch (error) {
					cause = (error as Error).message;
				}
			const [first, count] = [unsaved[0], unsaved.length];
			if (first === undefined) return [];
			return [`${count} Discord ${count === 1 ? "message" : "messages"} from you not saved since ${host.clock.local(new Date(first.at)).time}, cause: ${cause}`];
		},
	};
}

// A forwarded message's author, which Discord's snapshot leaves out today, cut of what could close the mark or break or reverse its line.
const origin = (snapshots: readonly Readonly<Record<string, unknown>>[]) => {
	const author = record(snapshots[0]?.author);
	const name = [author.global_name, author.username].map((each) => (typeof each === "string" ? each.replace(/[\p{Cc}\p{Zl}\p{Zp}\p{Cf}\]]/gu, "") : "")).find((each) => each !== "");
	return name ?? "a hidden sender";
};
