import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Options, Requirement } from "@arthur/core/plugin";
import { HOPS } from "./hops.ts";
import type { Message } from "./inbox.ts";
import type { Chat } from "./sessions.ts";

// What agents write to each other, in a channel of its own (AR0907, T4 of the AR0901 plan): the option `agentTalk` names it, and
// each `arthur agent tell` (agent-command.ts) and each reply to a turn of tells alone (inbox.ts) goes there, whatever the silent
// mode, by the bot of the session that wrote it. A reply that may ask the owner something goes to its session's own channel as
// every other. Loaded by the inbox extension too, in omp: docs/commands/agent.md, "A channel of their own".

// In a session's folder while the turn in progress, or one whose messages go again, ran a command that asks the owner.
const ASKED = "owner-asked";

// The channel, for what the session whose chat is `chat` writes: by that chat's bot when it is the same plugin's, else its main one.
export function talkChat(options: Options, chat?: Chat): Chat | undefined {
	const { agentTalk } = options as { readonly agentTalk?: Pick<Chat, "plugin" | "place"> };
	return agentTalk && { ...agentTalk, instance: chat?.plugin === agentTalk.plugin ? chat.instance : undefined };
}

// `arthur decision ask`, `decision class propose` and `silent ask` mark the turn of the session they run in, none outside every session.
export function askedOwner(folder: string | undefined): void {
	if (folder === undefined) return;
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, ASKED), "");
}
// A turn of new messages alone begins: an ask before it was another turn's.
export const newTurn = (folder: string) => rmSync(join(folder, ASKED), { force: true });

// Whether the reply to a turn of `messages` in the session `folder` is for agents alone: each message a tell, none of them the
// last a talk may hold (its agent can only ask the owner then), and nothing in the turn asked him.
export const forAgents = (folder: string, messages: readonly Message[]) =>
	messages.every(({ from, chain = [from] }) => from !== undefined && chain.length < HOPS) && !existsSync(join(folder, ASKED));

// The `arthur doctor` line of the channel: a reply goes there by its plugin alone, so one that sends nothing would lose it.
export function talkDoctor(options: Options, senders: () => readonly string[]): Requirement[] {
	const plugin = talkChat(options)?.plugin;
	if (plugin === undefined) return [];
	const check = () => (senders().includes(plugin) ? "ok" : `missing: ${plugin} provides no channel.send; plugins that do: ${senders().join(", ") || "none"}`);
	return [{ name: "agentTalk", check, costs: "the replies between agents, and arthur run", fix: `enable the ${plugin} plugin in arthur.config.ts, or name a channel plugin in orchestration's agentTalk`, critical: true }];
}
