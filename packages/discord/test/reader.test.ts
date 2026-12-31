import assert from "node:assert/strict";
import { test } from "node:test";
import { type Chat, readers } from "../src/reader.ts";
import type { Bot } from "../src/rest.ts";

// The rule of AR0905 alone: which bot reads a channel, and what its messages and commands carry.

const bot = (name: string | undefined, guild: string, channel: string): Bot => ({ ...(name === undefined ? {} : { name }), label: name ?? "(unnamed)", token: "a.b.c", tokenEnv: "T", guild, user: "9", channel, apiUrl: "http://127.0.0.1:1" });
const [main, lead, ads, far, near] = [bot(undefined, "1", "10"), bot("lead", "1", "11"), bot("ads", "1", "10"), bot("far", "2", "20"), bot("near", "2", "21")];
const chat = (place: string, instance?: string, plugin = "discord"): Chat => ({ project: "shop", plugin, place, ...(instance === undefined ? {} : { instance }) });
const rule = (chats: readonly Chat[], blind: readonly Bot[] = [], bots = [lead, main, ads, far, near]) => readers(bots, main, () => chats, (each) => (blind.includes(each) ? false : undefined));

test("the main channel is the main bot's, a channel a chat names its bot's, any other the main bot's, whichever bot asks", () => {
	const who = rule([chat("11", "lead"), chat("12", "ads"), chat("10", "ads"), chat("13"), chat("14", "lead", "telegram")]);
	for (const asking of [main, lead, ads])
		assert.deepEqual(["10", "11", "12", "13", "14", "15"].map((channel) => who.reads(asking, channel).label), ["(unnamed)", "lead", "ads", "(unnamed)", "(unnamed)", "(unnamed)"], asking.label);
});

test("two chats of two bots name one channel: the first chat's bot reads it, the next only when the first cannot see it", () => {
	const chats = [chat("12", "ads"), chat("12", "lead")];
	assert.deepEqual([rule(chats).reads(main, "12"), rule(chats, [ads]).reads(main, "12"), rule(chats, [ads, lead]).reads(main, "12")], [ads, lead, main]);
});

test("on a server the main bot is not on, that server's first bot reads its main channel and what no chat names", () => {
	const who = rule([chat("22", "near"), chat("20", "near")]);
	assert.deepEqual(["20", "21", "22", "23"].map((channel) => who.reads(near, channel).label), ["far", "far", "near", "far"]);
	assert.equal(who.reads(lead, "23"), main);
});

test("a message carries its bot and its channel, but the bot's own main channel, unless a chat names that one", () => {
	const who = rule([chat("11", "lead")]);
	assert.deepEqual([who.from(main, "10"), who.from(main, "15"), who.from(lead, "11"), who.from(ads, "10")], [
		{ channel: "discord" },
		{ channel: "discord", place: "15" },
		{ channel: "discord", place: "11", instance: "lead" },
		{ channel: "discord", instance: "ads" },
	]);
	assert.deepEqual(rule([chat("10")]).from(main, "10"), { channel: "discord", place: "10" }, "an agent's chat in the main channel is heard by that agent");
});

test("a command is the channel's agent's, whichever bot it was given to and whether that agent's bot sees the channel", () => {
	for (const blind of [[], [lead]]) {
		const who = rule([chat("11", "lead")], blind);
		for (const asking of [main, lead, ads])
			assert.deepEqual([who.asked(asking, "11"), who.asked(asking, "10"), who.asked(asking, "15")], [{ channel: "discord", place: "11", instance: "lead" }, { channel: "discord" }, { channel: "discord", place: "15" }]);
	}
});
