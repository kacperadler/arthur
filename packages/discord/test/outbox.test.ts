import assert from "node:assert/strict";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { enqueue, outbox } from "../src/outbox.ts";
import type { Bot } from "../src/rest.ts";
import { fakeDiscord, GUILD, MAIN, NOW, OWNER, PROJECT, TOKEN } from "./fake-discord.ts";

// One bot's sender alone, each flush to its end, against the fake Discord.
async function sender(t: TestContext, sees: (channel: string) => boolean | undefined = () => undefined) {
	const api = await fakeDiscord(t);
	const errors: string[] = [];
	t.mock.method(console, "error", (text: string) => void errors.push(text));
	const fake = fakeHost({ name: "discord", timeZone: "UTC", now: NOW });
	const bot: Bot = { label: "(unnamed)", token: TOKEN, tokenEnv: "T", guild: GUILD, user: OWNER, channel: MAIN, apiUrl: api.url };
	const box = outbox(fake.host, bot, (name) => name === null, sees, new AbortController().signal);
	const flush = async () => {
		box.flush();
		await box.idle();
	};
	// Discord's answer to the next send to the main channel.
	const refuse = (status: number, message: string) => api.fail(`POST /channels/${MAIN}/messages`, status, { message, code: 0 });
	const send = async (text: string, place?: string) => {
		enqueue(fake.host.folder, bot, text, place);
		await flush();
	};
	const texts = () => api.took.map((each) => `${each.channel === MAIN ? "main" : "project"}: ${String(each.body.content)}`);
	const notices = () => fake.emitted.filter((event) => event.name === "notice").length;
	return { api, fake, box, flush, refuse, send, texts, notices, errors, folder: join(fake.host.folder, "outbox") };
}

test("a file that is no slice is set aside with a line and no notice, and the slice behind it goes in the same flush", async (t) => {
	const { fake, flush, texts, notices, errors, folder } = await sender(t);
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "0-broken.json"), "{ broken");
	writeFileSync(join(folder, "1-lead.json"), JSON.stringify({ bot: "lead", text: "Another bot's." }));
	writeFileSync(join(folder, "2-whole.json"), JSON.stringify({ bot: null, text: "Whole." }));
	await flush();
	assert.deepEqual([texts(), notices(), readdirSync(folder).sort(), readdirSync(join(folder, "refused"))], [["main: Whole."], 0, ["1-lead.json", "refused"], ["0-broken.json"]]);
	assert.deepEqual(errors, [`discord: ${join(folder, "0-broken.json")} is not a slice { bot, text, place? }; the slice is set aside in ${join(folder, "refused", "0-broken.json")}`]);
	assert.equal(fake.host.folder, join(folder, ".."));
});

test("a failure is said once until a slice goes, then again; the stuck line names no failure once one went", async (t) => {
	const { fake, box, flush, refuse, send, texts, errors } = await sender(t);
	refuse(401, "401: Unauthorized");
	await send("One.");
	refuse(401, "401: Unauthorized");
	await flush();
	assert.deepEqual([texts(), errors.length], [[], 1]);
	await flush();
	assert.deepEqual([texts(), errors.length], [["main: One."], 1]);
	fake.setNow(new Date(Date.now() + 600_000));
	enqueue(fake.host.folder, { label: "(unnamed)", token: TOKEN, tokenEnv: "T", guild: GUILD, user: OWNER, channel: MAIN, apiUrl: "" }, "Two.", undefined);
	assert.match(box.stuck()[0] ?? "", /^1 Discord message not sent since \d\d:\d\d$/);
	refuse(401, "401: Unauthorized");
	await flush();
	assert.equal(errors.length, 2);
	assert.match(box.stuck()[0] ?? "", /, cause: discord bot \(unnamed\): POST \/channels\/\d+\/messages: 401: 401: Unauthorized$/);
});

test("a refused slice is told once until a slice goes, then again", async (t) => {
	const { refuse, send, texts, notices, errors } = await sender(t);
	const told: number[] = [];
	for (const text of ["A.", "B.", "goes", "C."]) {
		if (text !== "goes") refuse(403, "Missing Permissions");
		await send(text);
		told.push(notices());
	}
	assert.deepEqual([told, texts(), errors.length], [[1, 1, 1, 2], ["main: goes"], 3]);
});

test("a slice goes to its place when the bot sees it, to the main channel when it does not, and waits while the channels are unknown", async (t) => {
	let sees: boolean | undefined;
	const { flush, send, texts } = await sender(t, () => sees);
	await send("Waits.", PROJECT);
	await send("Behind it.");
	assert.deepEqual(texts(), []);
	sees = true;
	await flush();
	sees = false;
	await send("Hidden.", PROJECT);
	assert.deepEqual(texts(), ["project: Waits.", "main: Behind it.", "main: Hidden."]);
});
