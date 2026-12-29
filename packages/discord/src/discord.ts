import { join } from "node:path";
import type { Plugin } from "@arthur/core/plugin";
import { checkOptions } from "./discord-options.ts";
import { type Chat, requirements, unknownBots } from "./discord-doctor.ts";
import { gateway } from "./gateway.ts";
import { outgoing } from "./media-out.ts";
import { menuCommands } from "./menu.ts";
import { channelId, direct, enqueue, outbox } from "./outbox.ts";
import { type Ear, receiver, type Send } from "./receive.ts";
import type { Bot } from "./rest.ts";

// The discord plugin (spec/roadmap.md, entries 89 and 90): bots as instances, named and unnamed, each on its one server through
// the gateway (gateway.ts), where the owner's messages become `message-received` and `/name text` is a phone command
// (receive.ts), the phone commands also listed in Discord's `/` menu (menu.ts) and run when picked there (interaction.ts); the
// coordinator's replies by the bot the messages they answer came through, else the bot their `instance` names (a project
// agent's, entry 86), the notices by the bot their `instance` names, else the unnamed bot, else the first, and to their place
// only when their `channel` is none or discord; through the outbox (outbox.ts), straight over REST when it cannot be written,
// without a notification in quiet hours, and a notice only when `call("coordinator.silent", notice)` does not hold it; files by
// `channel.send` (media-out.ts), which `arthur send` asks, by the bot its `instance` names, else the main one; an alert by
// `channel.alert` at once over REST to the main channel; for `arthur doctor` each bot's requirements and a critical line per
// project's chat that names a bot not in `bots` (discord-doctor.ts): packages/discord/docs/discord.md. Only `arthur run` starts
// the plugin, so only it connects and sends replies and notices; what comes before the start, as the replay of the event log,
// is queued at the start.

export type BotOptions = { readonly name?: string; readonly tokenEnv: string; readonly guildIdEnv: string; readonly userIdEnv: string; readonly channelIdEnv: string };

export type DiscordOptions = { readonly enabled?: boolean; readonly bots: readonly BotOptions[]; readonly apiUrl?: string };

const asRecord = (value: unknown) => (typeof value === "object" && value !== null ? value : {}) as Readonly<Record<string, unknown>>;
// Discord's own REST API, version 10, when `apiUrl` is left out.
export const API_URL = "https://discord.com/api/v10";
// How long a slice waits in the outbox before `messages.stuck` names it.
const STUCK_MS = 300_000;

// `closeMs`: how long a close the gateway does not answer is waited for (gateway.ts), shorter in a test only.
export function discord(options: DiscordOptions, closeMs?: number): Plugin {
	// Set at setup: the start, which queues what came before it and connects each bot, and the end of the sends under way.
	let [begin, idle] = [(): Promise<void>[] => [], () => Promise.resolve()];
	let connections: Promise<void>[] = [];
	const stopping = new AbortController();
	return {
		name: "discord",
		module: import.meta.url,
		options,
		check: checkOptions,
		setup(host) {
			const { bots: listed, apiUrl = API_URL } = host.options as DiscordOptions;
			const bots = listed.map((each, index) => bot(host.env, each, index, apiUrl.replace(/\/+$/, "")));
			const main = bots[Math.max(0, listed.findIndex((each) => each.name === undefined))] as Bot;
			const ears = new Map<Bot, Ear>();
			const box = outbox(host, bots, main, (one) => ears.get(one)?.known(), stopping.signal);
			// What comes before the start, in order; the outbox is written only by a started plugin.
			const early: Parameters<Send>[] = [];
			let ready = false;
			// The texts the outbox could not take, sent straight to Discord one after another.
			let fallback = Promise.resolve();
			const send: Send = (to, text, place) => {
				if (!ready) return void early.push([to, text, place]);
				try {
					enqueue(host.folder, to, text, place);
				} catch (error) {
					// The outbox cannot be written (a full disk): the main channel for a place the gateway has not named.
					console.error(`discord: ${(error as Error).message}; the text goes to Discord directly, without the outbox`);
					const at = place !== undefined && ears.get(to)?.known()?.has(place) === true ? place : to.channel;
					fallback = fallback.then(() => direct(host, to, text, at)).catch((failed: Error) => console.error(`${failed.message}; this text is lost: ${text.slice(0, 200)}`));
					return;
				}
				box.flush();
			};
			for (const each of bots) ears.set(each, receiver(host, each, send, box.flush, stopping.signal));
			// The bot `instance` names, else the main one.
			const named = (instance: unknown) => bots.find((each) => each.name === instance) ?? main;
			// The bots the messages a reply answers came through (their `instance`), each once; the bot `instance` names when none did.
			const through = (answers: unknown, instance: unknown) => {
				const seqs = Array.isArray(answers) ? answers.filter((seq): seq is number => Number.isSafeInteger(seq) && seq > 0) : [];
				const messages = bots.length > 1 && seqs.length > 0 ? host.events.read(Math.min(...seqs)).filter((event) => seqs.includes(event.seq) && event.name === "message-received") : [];
				const found = messages.filter((event) => asRecord(event.data).channel === "discord").map((event) => named(asRecord(event.data).instance));
				return found.length > 0 ? [...new Set(found)] : [named(instance)];
			};
			host.events.on("coordinator-replied", (event) => {
				const { text, channels, place, answers, instance } = asRecord(event.data);
				if (typeof text === "string" && (!Array.isArray(channels) || channels.length === 0 || channels.includes("discord"))) for (const each of through(answers, instance)) send(each, text, channelId(place));
			});
			host.events.on("notice", (event) => {
				const { text, place, channel = "discord", instance } = asRecord(event.data);
				if (typeof text === "string" && host.call<boolean>("coordinator.silent", event.data) !== true) send(channel === "discord" ? named(instance) : main, text, channel === "discord" ? channelId(place) : undefined);
			});
			// A connection Discord ended for good is said on stderr and in a notice, which another channel or the terminal shows.
			const fatal = (line: string) => {
				console.error(line);
				host.events.emit("notice", { text: line });
			};
			begin = () => {
				ready = true;
				for (const each of early.splice(0)) send(...each);
				box.flush();
				return bots.map((each) => gateway(each, stopping.signal, (type, data) => ears.get(each)?.on(type, data), fatal, closeMs));
			};
			// The messages in hand first, since a command's reply joins the outbox.
			idle = async () => {
				await Promise.all([...ears.values()].map((each) => each.idle()));
				await Promise.all([box.idle(), fallback]);
			};
			host.provide("doctor", () => [
				...bots.flatMap((each) => requirements(each, () => menuCommands(host), join(host.folder, "commands.json"))),
				...unknownBots(host.collect<readonly Chat[]>("orchestration.chats").flat(), bots, main),
			]);
			// For orchestration's watchdog, `/jobs` and `/restart`: each bot's messages the event log did not take, and the slices waiting
			// over 5 minutes; both tried again when the watchdog asks to `retry`, the slices only by a started plugin.
			host.provide("messages.stuck", ({ retry }: { readonly retry?: unknown } = {}) => {
				const lines = [...ears.values()].flatMap((each) => each.stuck(retry === true));
				const { count, since, error } = box.waiting();
				if (count === 0 || host.clock.now().getTime() - since <= STUCK_MS) return lines;
				if (retry === true && ready) box.flush();
				return [...lines, `${count} Discord ${count === 1 ? "message" : "messages"} not sent since ${host.clock.local(new Date(since)).time}${error === "" ? "" : `, cause: ${error}`}`];
			});
			host.provide("channel.send", (message: unknown) => outgoing(named(asRecord(message).instance), () => host.clock.isQuiet(), message));
			// The main bot's name, none for the unnamed one: a project's chat that names no bot is its (orchestration's routing).
			host.provide("channel.main", () => main.name);
			// A text to the owner at once, by the main bot to its main channel: no outbox file, no event, never held by silent mode.
			host.provide("channel.alert", (text: unknown) => {
				if (typeof text !== "string" || text.trim() === "") throw new Error(`channel.alert: expected a text, got ${JSON.stringify(text)}`);
				return direct(host, main, text, main.channel);
			});
		},
		start() {
			connections = begin();
		},
		async stop() {
			stopping.abort();
			await Promise.all(connections);
			await idle();
		},
	};
}

// The bot at `bots[index]`, its token and ids from the variables it names; a value Discord could not take refuses the load,
// naming the option and the variable, never the value.
function bot(env: Readonly<Record<string, string>>, options: BotOptions, index: number, apiUrl: string): Bot {
	const token = env[options.tokenEnv] ?? "";
	if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw new Error(`bots[${index}].tokenEnv: ${options.tokenEnv} does not hold a bot token as Discord's developer portal gives it: three parts of letters, digits, _ and -, joined by dots`);
	const id = (key: "guildIdEnv" | "userIdEnv" | "channelIdEnv", what: string) => {
		const value = env[options[key]] ?? "";
		if (!/^[1-9]\d{0,19}$/.test(value) || BigInt(value) >= 2n ** 64n) throw new Error(`bots[${index}].${key}: ${options[key]} does not hold ${what}: a positive whole number below 2^64, as Copy ID gives it`);
		return value;
	};
	const [guild, user, channel] = [id("guildIdEnv", "a server id"), id("userIdEnv", "a user id"), id("channelIdEnv", "a channel id")];
	return { ...(options.name === undefined ? {} : { name: options.name }), label: options.name ?? "(unnamed)", token, tokenEnv: options.tokenEnv, guild, user, channel, apiUrl };
}
