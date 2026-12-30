import type { Plugin, Requirement } from "@arthur/core/plugin";
import { type Bot, call, topic } from "./bot-api.ts";
import { outgoing } from "./media-out.ts";
import { menu } from "./menu.ts";
import { enqueue, outbox } from "./outbox.ts";
import { poll, type Send } from "./poll.ts";
import { checkOptions } from "./telegram-options.ts";

// The telegram plugin (spec/roadmap.md, entries 47 to 50): bots as instances, named and unnamed, each polling its one chat
// (poll.ts), where `/name text` is a phone command; the coordinator's replies by the bot the messages they answer came
// through, else the bot their `instance` names (a project agent's, entry 86), the notices by the bot their `instance` names,
// else the unnamed bot, else the first, and to their place only when their `channel` is none or telegram; through the outbox
// (outbox.ts), without a notification in quiet hours, and a notice only when `call("coordinator.silent", notice)` does not
// hold it; files by `channel.send` (media-out.ts), which `arthur send` asks, by the bot its `instance` names, else the main
// one; each bot's command menu at the start (menu.ts): packages/telegram/docs/telegram.md. Only `arthur run` starts the
// plugin, so only it polls and sends texts; what comes before the start, as the replay of the event log, is queued at the start.

export type BotOptions = { readonly name?: string; readonly botTokenEnv: string; readonly chatIdEnv: string };

export type TelegramOptions = { readonly enabled?: boolean; readonly bots: readonly BotOptions[]; readonly apiUrl?: string };

// An agent's chat, as orchestration's `orchestration.chats` lists it.
type Chat = { readonly project: string; readonly plugin: string; readonly instance?: string };
const asRecord = (value: unknown) => (typeof value === "object" && value !== null ? value : {}) as Readonly<Record<string, unknown>>;
// Telegram's own Bot API server, when `apiUrl` is left out.
export const API_URL = "https://api.telegram.org";

export function telegram(options: TelegramOptions): Plugin {
	// Set at setup: the start, which queues what came before it and starts the polls and the menu, and the end of the sends under way.
	let [begin, idle] = [(): Promise<void>[] => [], () => Promise.resolve()];
	let polls: Promise<void>[] = [];
	const stopping = new AbortController();
	return {
		name: "telegram",
		module: import.meta.url,
		options,
		check: checkOptions,
		setup(host) {
			const { bots: listed, apiUrl = API_URL } = host.options as TelegramOptions;
			const bots = listed.map((each, index) => bot(host.env, each, index, apiUrl.replace(/\/+$/, "")));
			const main = bots[Math.max(0, listed.findIndex((each) => each.name === undefined))] as Bot;
			const box = outbox(host, bots, main, stopping.signal);
			// What comes before the start, in order; the outbox is written only by a started plugin.
			const early: Parameters<Send>[] = [];
			let ready = false;
			const send: Send = (to, text, place) => {
				if (!ready) return void early.push([to, text, place]);
				enqueue(host.folder, to, text, place);
				box.flush();
			};
			// The bot `instance` names, else the main one.
			const named = (instance: unknown) => bots.find((each) => each.name === instance) ?? main;
			// The bots the messages a reply answers came through (their `instance`), each once; the bot `instance` names when none did.
			const through = (answers: unknown, instance: unknown) => {
				const seqs = Array.isArray(answers) ? answers.filter((seq): seq is number => Number.isSafeInteger(seq) && seq > 0) : [];
				const messages = bots.length > 1 && seqs.length > 0 ? host.events.read(Math.min(...seqs)).filter((event) => seqs.includes(event.seq) && event.name === "message-received") : [];
				const found = messages.filter((event) => asRecord(event.data).channel === "telegram").map((event) => named(asRecord(event.data).instance));
				return found.length > 0 ? [...new Set(found)] : [named(instance)];
			};
			host.events.on("coordinator-replied", (event) => {
				const { text, channels, place, answers, instance } = asRecord(event.data);
				if (typeof text === "string" && (!Array.isArray(channels) || channels.length === 0 || channels.includes("telegram"))) for (const each of through(answers, instance)) send(each, text, topic(place));
			});
			host.events.on("notice", (event) => {
				const { text, place, channel = "telegram", instance } = asRecord(event.data);
				if (typeof text === "string" && host.call<boolean>("coordinator.silent", event.data) !== true) send(channel === "telegram" ? named(instance) : main, text, channel === "telegram" ? topic(place) : undefined);
			});
			begin = () => {
				ready = true;
				for (const each of early.splice(0)) send(...each);
				box.flush();
				return [...bots.map((each) => poll(host, each, stopping.signal, send, box.flush)), menu(host, bots, stopping.signal)];
			};
			idle = box.idle;
			host.provide("channel.send", (message: unknown) => outgoing(named(asRecord(message).instance), () => host.clock.isQuiet(), message));
			// The main bot's name, none for the unnamed one: a project's chat that names no bot is its (orchestration's routing).
			host.provide("channel.main", () => main.name);
			// Each bot a project's chat names (orchestration's `orchestration.chats`, roadmap 85) talks in topics of its private chat.
			host.provide("doctor", () => {
				const chats = host.collect<readonly Chat[]>("orchestration.chats").flat().filter((chat) => chat.plugin === "telegram");
				const talks = [...new Set(chats.map((chat) => chat.instance))].flatMap((instance) => {
					const found = instance === undefined ? main : bots.find((each) => each.name === instance);
					return found === undefined ? [] : [topics(found, chats.filter((chat) => chat.instance === instance).map((chat) => chat.project))];
				});
				return [...talks, ...unknownBots(chats, bots, main)];
			});
		},
		start() {
			polls = begin();
		},
		async stop() {
			stopping.abort();
			await Promise.all(polls);
			await idle();
		},
	};
}

// The bot at `bots[index]`, its token and chat from the variables it names; a value Telegram could not take refuses the load,
// naming the option and the variable, never the value.
function bot(env: Readonly<Record<string, string>>, { name, botTokenEnv, chatIdEnv }: BotOptions, index: number, apiUrl: string): Bot {
	const token = env[botTokenEnv] ?? "";
	if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) throw new Error(`bots[${index}].botTokenEnv: ${botTokenEnv} does not hold a bot token as @BotFather gives it: digits, a colon, then letters, digits, _ and -`);
	const id = env[chatIdEnv] ?? "";
	if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) throw new Error(`bots[${index}].chatIdEnv: ${chatIdEnv} does not hold a chat id: the owner's private chat with the bot, a positive whole number`);
	return { ...(name === undefined ? {} : { name }), label: name ?? "(unnamed)", token, chat: Number(id), apiUrl };
}

// getMe's `has_topics_enabled` is true once topics are on for the bot's private chats.
function topics(bot: Bot, projects: readonly string[]): Requirement {
	const check = async () => {
		const me = await call(bot, "getMe", {}, AbortSignal.timeout(10_000)).catch((error: Error) => error);
		if (me instanceof Error) return `missing: ${me.message}`;
		return (me as { readonly has_topics_enabled?: unknown } | null)?.has_topics_enabled === true ? "ok" : "missing: getMe.has_topics_enabled is not true: topics are off in the bot's private chat";
	};
	const costs = `the agents of ${projects.join(", ")} have no topic to talk in`;
	return { name: `bot ${bot.label} topics`, check, costs, fix: "turn on topics for the bot's private chats in @BotFather, then run arthur doctor" };
}

// A chat whose `instance` no bot has refuses the start (AR0747): its agent would never hear the owner, and its replies would go
// through the main bot.
function unknownBots(chats: readonly Chat[], bots: readonly Bot[], main: Bot): Requirement[] {
	const unknown = chats.filter(({ instance }) => instance !== undefined && !bots.some(({ name }) => name === instance));
	return unknown.map(({ project, instance }) => ({
		name: `chat of ${project}`,
		check: () => `missing: no bot named ${JSON.stringify(instance)} in bots; the bots: ${bots.map(({ label }) => label).join(", ")}`,
		costs: `no agent of project ${project}, nor arthur run`,
		fix: `name one of the bots in the chat of ${project}'s orchestration.project(...), or leave its instance out for the main bot, ${main.label}`,
		critical: true,
	}));
}
