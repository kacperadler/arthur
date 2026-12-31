import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { pathToFileURL } from "node:url";
import type { Requirement } from "@arthur/core/plugin";
import { temporaryFolder, until } from "@arthur/core/testing";
import { ELSEWHERE } from "../src/receive.ts";
import { APPS, type Call, fakeDiscord, FOREIGN, GUILD, load, MAIN, message, NOW, OWNER, PROJECT, SECOND, said, snowflake, THIRD, THREAD, TOKEN, VOICE } from "./fake-discord.ts";

// Several bots on one server (AR0905): the unnamed bot is the coordinator's, `lead` an agent's whose chat is the project's channel.

type Api = { readonly url: string; readonly calls: readonly Call[] };
// `token` is lead's, `channel` its main channel, `chats` the agents'.
type Setup = { readonly token?: string; readonly channel?: string; readonly folder?: string; readonly chats?: readonly unknown[] };
const FREE = "1300000000000000006";
const LEAD = { project: "shop", plugin: "discord", instance: "lead", place: PROJECT };
const WRONG = ["MTQwMDAwMDAwMDAwMDAwMDAwOQ", "Gx9k9Q", "w".repeat(38)].join(".");
const variables = (name: string) => ({ tokenEnv: `ARTHUR_DISCORD_${name}BOT_TOKEN`, guildIdEnv: `ARTHUR_DISCORD_${name}GUILD_ID`, userIdEnv: `ARTHUR_DISCORD_${name}USER_ID`, channelIdEnv: `ARTHUR_DISCORD_${name}CHANNEL_ID` });
const values = (name: string, token: string, channel: string) => ({ [`ARTHUR_DISCORD_${name}BOT_TOKEN`]: token, [`ARTHUR_DISCORD_${name}GUILD_ID`]: GUILD, [`ARTHUR_DISCORD_${name}USER_ID`]: OWNER, [`ARTHUR_DISCORD_${name}CHANNEL_ID`]: channel });
const sent = (channel: string, content: string) => ({ channel, body: { content, allowed_mentions: { parse: [] }, flags: 0 } });
const ofCoordinator = (text: string, place?: string) => ({ channel: "discord", parts: said(text), ...(place === undefined ? {} : { place }) });
const ofLead = (text: string) => ({ channel: "discord", parts: said(text), place: PROJECT, instance: "lead" });
// The reads of `channel`'s backlog by the bot of `token`.
const reads = (api: Api, token: string, channel: string) => api.calls.filter((call) => call.method === "GET" && call.path.startsWith(`/channels/${channel}/messages?`) && call.headers.authorization === `Bot ${token}`).length;

// Both bots loaded with `/jobs`, not started.
async function both(t: TestContext, api: Api, setup: Setup = {}) {
	const bots = [{ name: "lead", ...variables("LEAD_") }, variables("")];
	const env = { ...values("", TOKEN, MAIN), ...values("LEAD_", setup.token ?? SECOND, setup.channel ?? PROJECT) };
	const loaded = await load(t, { apiUrl: api.url, bots }, { env, ...(setup.folder === undefined ? {} : { folder: setup.folder }) });
	loaded.fake.provide("orchestration.chats", () => setup.chats ?? [LEAD]);
	const commanded: unknown[] = [];
	const doc = join(temporaryFolder(), "jobs.md");
	writeFileSync(doc, "# arthur jobs\n");
	loaded.fake.host.commands.register({ name: "jobs", doc: pathToFileURL(doc), run: () => 0, phone: { about: "the jobs", reply: (text, from) => (commanded.push([text, from]), `jobs: ${text}`) } });
	return { ...loaded, commanded };
}

// The same, started, each bot having read the backlog of its channels.
async function started(t: TestContext, api: Api, setup: Setup = {}) {
	const loaded = await both(t, api, setup);
	const before = [reads(api, TOKEN, MAIN), reads(api, SECOND, PROJECT)];
	await loaded.plugin.start?.();
	await until("both caught up", () => reads(api, TOKEN, MAIN) > (before[0] ?? 0) && reads(api, SECOND, PROJECT) > (before[1] ?? 0));
	return loaded;
}

test("a message both bots see is heard once, by its channel's agent, its bot's main channel or not; the main and any other channel are the coordinator's", async (t) => {
	for (const channel of [PROJECT, MAIN]) {
		const api = await fakeDiscord(t);
		api.extra = [FREE];
		const { plugin, received } = await started(t, api, { channel });
		api.write({ content: "For the lead.", channel_id: PROJECT });
		await until("the lead's", () => received().length === 1);
		api.write({ content: "For the coordinator." });
		await until("the main channel's", () => received().length === 2);
		api.write({ content: "In a free channel.", channel_id: FREE });
		await until("the free channel's", () => received().length === 3);
		await plugin.stop?.();
		assert.deepEqual(received(), [ofLead("For the lead."), ofCoordinator("For the coordinator."), ofCoordinator("In a free channel.", FREE)]);
		assert.deepEqual([reads(api, SECOND, MAIN), reads(api, SECOND, FREE), reads(api, TOKEN, PROJECT)], [0, 0, 0], "each reads the backlog of its own channels alone");
		assert.deepEqual(api.took, []);
	}
});

test("a channel hidden from its agent's bot is read by the coordinator's, its backlog too, and what that bot sends there goes to its main channel", async (t) => {
	const api = await fakeDiscord(t);
	api.hide(SECOND, PROJECT);
	api.write({ content: "While away.", channel_id: PROJECT });
	const { fake, plugin, received, errors } = await both(t, api, { channel: MAIN });
	await plugin.start?.();
	await until("the backlog", () => received().length === 1);
	api.write({ content: "Live.", channel_id: PROJECT });
	await until("the live one", () => received().length === 2);
	fake.emit("notice", { text: "Shop asks.", channel: "discord", instance: "lead", place: PROJECT });
	await until("sent", () => api.took.length === 1);
	await plugin.stop?.();
	assert.deepEqual(received(), [ofCoordinator("While away.", PROJECT), ofCoordinator("Live.", PROJECT)]);
	assert.deepEqual(api.took, [sent(MAIN, "Shop asks.")]);
	assert.deepEqual([reads(api, SECOND, PROJECT), errors], [0, []]);
});

test("the owner hides the agent's channel from its bot and gives it back: each message is still heard once, by the bot that reads the channel then", async (t) => {
	const api = await fakeDiscord(t);
	const { plugin, received } = await started(t, api);
	api.write({ content: "First.", channel_id: PROJECT });
	await until("the lead's", () => received().length === 1);
	api.hide(SECOND, PROJECT);
	// One on its way to lead's bot when its channel was hidden: dropped there with no line, read from the backlog by the other bot.
	const late = api.write({ content: "Second.", channel_id: PROJECT });
	api.tell(SECOND, "MESSAGE_CREATE", late);
	await until("the coordinator's", () => received().length === 2);
	api.show(SECOND, PROJECT);
	await until("lead's bot caught up again", () => reads(api, SECOND, PROJECT) === 2);
	api.write({ content: "Third.", channel_id: PROJECT });
	await until("the lead's again", () => received().length === 3);
	await plugin.stop?.();
	assert.deepEqual(received(), [ofLead("First."), ofCoordinator("Second.", PROJECT), ofLead("Third.")]);
	assert.deepEqual(api.took, []);
});

test("a message one bot is still downloading when its channel is hidden is not taken by the other bot too", async (t) => {
	const api = await fakeDiscord(t);
	const { plugin, received, folder } = await started(t, api);
	api.write({ content: "With a file.", channel_id: PROJECT, attachments: [api.attach("1800000000000000001", "a.txt", null, { content_type: "text/plain" })] });
	await until("the download under way", () => api.calls.some((call) => call.path.startsWith("/attachments/")));
	api.hide(SECOND, PROJECT);
	await until("the other bot read the backlog", () => reads(api, TOKEN, PROJECT) === 1);
	api.write({ content: "After it.", channel_id: PROJECT });
	await until("the next one", () => received().length === 1);
	api.attach("1800000000000000001", "a.txt", "whole");
	await until("both", () => received().length === 2);
	await plugin.stop?.();
	const file = { kind: "file", path: join(folder, "media", "1800000000000000001-a.txt"), mime: "text/plain" };
	assert.deepEqual(received(), [ofCoordinator("After it.", PROJECT), { ...ofLead("With a file."), parts: [file, ...said("With a file.")] }]);
});

test("until an agent's bot has listed its channels its channel stays its own: it reads what came meanwhile, or the coordinator's bot does when it is hidden", async (t) => {
	for (const hidden of [false, true]) {
		const api = await fakeDiscord(t);
		api.late.add(SECOND);
		if (hidden) api.hide(SECOND, PROJECT);
		const { plugin, received } = await both(t, api);
		await plugin.start?.();
		await until("both identified, the first caught up", () => api.sent(2).length === 2 && reads(api, TOKEN, MAIN) === 1);
		api.write({ content: "Early.", channel_id: PROJECT });
		api.write({ content: "A mark that it was passed over." });
		await until("the mark", () => received().length === 1);
		assert.deepEqual(received(), [ofCoordinator("A mark that it was passed over.")]);
		api.arrive(SECOND);
		await until("the early one", () => received().length === 2);
		await plugin.stop?.();
		assert.deepEqual(received().slice(1), [hidden ? ofCoordinator("Early.", PROJECT) : ofLead("Early.")]);
	}
});

test("what came before a bot took a channel over is read before what waits behind its download, in order, none lost", async (t) => {
	const api = await fakeDiscord(t);
	api.late.add(SECOND);
	api.hide(SECOND, PROJECT);
	const { plugin, received } = await both(t, api, { channel: MAIN });
	await plugin.start?.();
	await until("both identified, the first caught up", () => api.sent(2).length === 2 && reads(api, TOKEN, MAIN) === 1);
	api.write({ content: "One.", channel_id: PROJECT });
	api.write({ content: "Busy.", attachments: [api.attach("1800000000000000002", "b.txt", null, { content_type: "text/plain" })] });
	await until("the download under way", () => api.calls.some((call) => call.path.startsWith("/attachments/")));
	api.write({ content: "Two.", channel_id: PROJECT });
	api.arrive(SECOND);
	// Its line on a thread, which it can only tell from a channel once it has listed them.
	api.tell(SECOND, "MESSAGE_CREATE", message(snowflake(NOW.getTime()), { channel_id: THREAD }));
	await until("lead's bot listed its channels", () => api.took.length === 1);
	api.attach("1800000000000000002", "b.txt", "whole");
	await until("all three", () => received().length === 3);
	await plugin.stop?.();
	assert.deepEqual(received().slice(1), [ofCoordinator("One.", PROJECT), ofCoordinator("Two.", PROJECT)]);
});

test("a channel of no agent hidden from the coordinator's bot is asked nothing, and read once it is shown", async (t) => {
	const api = await fakeDiscord(t);
	api.extra = [FREE];
	const { plugin, received, errors } = await started(t, api);
	await until("the free channel read", () => reads(api, TOKEN, FREE) === 1);
	api.hide(TOKEN, FREE);
	api.write({ content: "Unseen.", channel_id: FREE });
	api.write({ content: "A mark." });
	await until("the mark", () => received().length === 1);
	assert.equal(reads(api, TOKEN, FREE), 1);
	api.show(TOKEN, FREE);
	await until("the one it missed", () => received().length === 2);
	await plugin.stop?.();
	assert.deepEqual([received(), errors], [[ofCoordinator("A mark."), ofCoordinator("Unseen.", FREE)], []]);
});

test("an agent's bot that is not on the server, or is removed from it, leaves its channel to the coordinator's bot; an outage of Discord's does not", async (t) => {
	const api = await fakeDiscord(t);
	api.outside.add(SECOND);
	const never = await both(t, api);
	await never.plugin.start?.();
	await until("both identified", () => api.sent(2).length === 2);
	api.write({ content: "Not invited.", channel_id: PROJECT });
	await until("heard", () => never.received().length === 1);
	await never.plugin.stop?.();
	assert.deepEqual(never.received(), [ofCoordinator("Not invited.", PROJECT)]);
	const there = await fakeDiscord(t);
	const { plugin, received } = await started(t, there);
	there.tell(SECOND, "GUILD_DELETE", { id: "1100000000000000999" });
	there.tell(SECOND, "GUILD_DELETE", { id: GUILD, unavailable: true });
	there.tell(SECOND, "GUILD_UPDATE", { id: GUILD, name: "Arthur, renamed" });
	there.write({ content: "In an outage.", channel_id: PROJECT });
	await until("the lead's", () => received().length === 1);
	there.tell(SECOND, "GUILD_DELETE", { id: GUILD });
	await until("the coordinator's bot reads it", () => reads(there, TOKEN, PROJECT) === 1);
	there.write({ content: "Removed.", channel_id: PROJECT });
	await until("the coordinator's", () => received().length === 2);
	there.arrive(SECOND);
	await until("invited again", () => reads(there, SECOND, PROJECT) === 2);
	there.write({ content: "Back.", channel_id: PROJECT });
	await until("the lead's again", () => received().length === 3);
	await plugin.stop?.();
	assert.deepEqual(received(), [ofLead("In an outage."), ofCoordinator("Removed.", PROJECT), ofLead("Back.")]);
});

test("what one bot heard, a message and a command, no other bot hears again after a restart that adds it", async (t) => {
	const api = await fakeDiscord(t);
	const alone = await both(t, api, { chats: [{ project: "shop", plugin: "discord", place: PROJECT }] });
	await alone.plugin.start?.();
	await until("caught up", () => reads(api, TOKEN, PROJECT) === 1);
	api.write({ content: "Heard.", channel_id: PROJECT });
	api.write({ content: "/jobs once", channel_id: PROJECT });
	await until("both", () => alone.received().length === 1 && api.took.length === 1);
	await alone.plugin.stop?.();
	const { plugin, received, commanded, folder } = await started(t, api, { folder: alone.folder });
	api.write({ content: "New.", channel_id: PROJECT });
	await until("the new one", () => received().length === 1);
	await plugin.stop?.();
	assert.deepEqual([received(), commanded], [[ofLead("New.")], []]);
	const seen = JSON.parse(readFileSync(join(folder, "seen.json"), "utf8"));
	assert.deepEqual([Object.keys(seen).sort(), Object.keys(seen.lead), BigInt(seen.lead[PROJECT]) > BigInt(seen[""][PROJECT])], [["", "lead"], [PROJECT], true], "each bot's marks stay by its name");
});

test("a command typed in the agent's channel runs once, for that agent, also when its bot cannot see the channel; one in the main channel for the coordinator", async (t) => {
	for (const hidden of [false, true]) {
		const api = await fakeDiscord(t);
		if (hidden) api.hide(SECOND, PROJECT);
		const { plugin, commanded, received } = await both(t, api);
		await plugin.start?.();
		await until("caught up", () => reads(api, TOKEN, MAIN) === 1 && reads(api, hidden ? TOKEN : SECOND, PROJECT) === 1);
		api.write({ content: "/jobs shop", channel_id: PROJECT });
		await until("the first reply", () => api.took.length === 1);
		api.write({ content: "/jobs all" });
		await until("both replies", () => api.took.length === 2);
		await plugin.stop?.();
		assert.deepEqual(commanded, [["shop", { channel: "discord", place: PROJECT, instance: "lead" }], ["all", { channel: "discord" }]]);
		assert.deepEqual([api.took, received()], [[sent(PROJECT, "jobs: shop"), sent(MAIN, "jobs: all")], []]);
		const by = api.calls.find((call) => call.method === "POST" && call.path === `/channels/${PROJECT}/messages`)?.headers.authorization;
		assert.equal(by, `Bot ${hidden ? TOKEN : SECOND}`);
	}
});

test("each bot's copy of a command picked in a channel acts on that channel's agent, in one its bot cannot see too; a failed follow-up goes to that channel", async (t) => {
	const api = await fakeDiscord(t);
	const { plugin, commanded } = await started(t, api);
	const agent = { channel: "discord", place: PROJECT, instance: "lead" };
	for (const application_id of [APPS[TOKEN], APPS[SECOND]]) {
		api.interaction("jobs", "picked", { application_id, channel_id: PROJECT });
		await until("run", () => commanded.length === 1);
		assert.deepEqual(commanded.splice(0), [["picked", agent]]);
		api.interaction("jobs", "main", { application_id });
		await until("run", () => commanded.length === 1);
		assert.deepEqual(commanded.splice(0), [["main", { channel: "discord" }]]);
	}
	const picked = api.interaction("jobs", "lost", { application_id: APPS[SECOND], channel_id: MAIN });
	api.fail(`POST /webhooks/${APPS[SECOND]}/${picked.token}`, 404, { message: "Unknown Webhook", code: 10015 });
	await until("through the outbox", () => api.took.length === 1);
	assert.deepEqual(api.took, [sent(MAIN, "jobs: lost")], "the channel it was picked in, not lead's main one");
	api.hide(SECOND, PROJECT);
	await until("hidden", () => reads(api, TOKEN, PROJECT) === 1);
	commanded.splice(0);
	api.interaction("jobs", "hidden", { application_id: APPS[SECOND], channel_id: PROJECT });
	await until("run", () => commanded.length === 1);
	await plugin.stop?.();
	assert.deepEqual(commanded, [["hidden", agent]]);
});

test("a thread both bots see gets one line back", async (t) => {
	const api = await fakeDiscord(t);
	const { plugin, received } = await started(t, api);
	api.write({ content: "In a thread.", channel_id: THREAD });
	api.write({ content: "Mark, lead.", channel_id: PROJECT });
	api.write({ content: "Mark, main." });
	await until("both bots past it", () => received().length === 2 && api.took.length === 1);
	await plugin.stop?.();
	assert.deepEqual(api.took.map((each) => each.body.content), [ELSEWHERE]);
});

test("a bot whose token Discord refuses stops only itself: the others' messages go, one notice names the variable, never the token, and its own wait for a new one", async (t) => {
	const api = await fakeDiscord(t);
	const { fake, plugin, received, errors, notices, queued, folder } = await both(t, api, { token: WRONG });
	// Before the start, so lead's are the oldest of the outbox.
	fake.emit("notice", { text: "Lead's, anywhere.", channel: "discord", instance: "lead" });
	fake.emit("notice", { text: "Lead's.", channel: "discord", instance: "lead", place: PROJECT });
	fake.emit("notice", { text: "The coordinator's." });
	await plugin.start?.();
	const line = "discord bot lead: Discord refused the token in ARTHUR_DISCORD_LEAD_BOT_TOKEN (401 Unauthorized): reset it on the Bot page of the application at discord.com/developers/applications, put the new one in ARTHUR_DISCORD_LEAD_BOT_TOKEN and restart Arthur";
	await until("the others sent", () => api.took.length === 2);
	assert.deepEqual(api.took, [sent(MAIN, "The coordinator's."), sent(MAIN, line)]);
	api.write({ content: "Is anyone there?", channel_id: PROJECT });
	await until("read by the coordinator's bot", () => received().length === 1);
	assert.deepEqual(received(), [ofCoordinator("Is anyone there?", PROJECT)]);
	const refused = `discord bot lead: POST /channels/${PROJECT}/messages: 401: 401: Unauthorized`;
	await until("its own wait", () => errors.length === 2 && queued().length === 2);
	const since = Number(queued()[0]?.split("-")[0]);
	fake.setNow(new Date(since + 300_001));
	assert.deepEqual(fake.collect<string[]>("messages.stuck", {})[0], [`2 Discord messages not sent since ${fake.host.clock.local(new Date(since)).time}, cause: ${refused}`]);
	await plugin.stop?.();
	assert.deepEqual(notices(), [line], "one notice, and none for its waiting messages");
	assert.deepEqual(errors.toSorted(), [line, `${refused}; the slice waits in ${join(folder, "outbox")} and goes first next time`].toSorted());
	assert.ok(!JSON.stringify([errors, notices(), api.took]).includes(WRONG));
	assert.equal(api.calls.filter((call) => call.path === "/gateway/bot" && call.headers.authorization === `Bot ${WRONG}`).length, 1, "a 401 is not tried again");
	assert.deepEqual([queued().length, queued("refused")], [2, []]);
	const fixed = await started(t, api, { folder });
	await until("lead's sent", () => api.took.length === 4);
	await fixed.plugin.stop?.();
	assert.deepEqual(api.took.slice(2), [sent(PROJECT, "Lead's, anywhere."), sent(PROJECT, "Lead's.")]);
});

test("a bot Discord holds for 10 minutes (429) holds only its own messages; each bot's stuck ones are a line of their own", async (t) => {
	const api = await fakeDiscord(t);
	const { fake, plugin, queued, folder, errors } = await started(t, api);
	api.fail(`POST /channels/${PROJECT}/messages`, 429, { message: "You are being rate limited.", retry_after: 600, global: false });
	fake.emit("notice", { text: "Held.", channel: "discord", instance: "lead", place: PROJECT });
	await until("the 429", () => api.calls.some((call) => call.method === "POST"));
	for (const text of ["One.", "Two."]) {
		fake.emit("notice", { text });
		await until(text, () => api.took.at(-1)?.body.content === text);
	}
	await until("only the held one waits, under its bot's own lock", () => queued().length === 1 && readdirSync(folder).filter((name) => name.endsWith(".lock")).join() === "outbox-lead.lock");
	await plugin.stop?.();
	assert.deepEqual([api.took, errors], [[sent(MAIN, "One."), sent(MAIN, "Two.")], []], "a wait the stop cut short is no failure");
	// Both bots' slices waiting over 5 minutes, and one of a bot no longer configured, which the main bot sends.
	const idle = await both(t, api);
	mkdirSync(join(idle.folder, "outbox"), { recursive: true });
	const at = NOW.getTime();
	for (const [n, bot] of ["lead", null, "gone"].entries()) writeFileSync(join(idle.folder, "outbox", `${String(at + n).padStart(15, "0")}-0000000001-00000000000${n}.json`), JSON.stringify({ bot, text: `By ${bot}.` }));
	idle.fake.setNow(new Date(at + 300_002));
	const time = idle.fake.host.clock.local(NOW).time;
	assert.deepEqual(idle.fake.collect<string[]>("messages.stuck", {})[0], [`1 Discord message not sent since ${time}`, `2 Discord messages not sent since ${time}`]);
	await idle.plugin.start?.();
	await until("all three", () => api.took.length === 5);
	await idle.plugin.stop?.();
	assert.deepEqual(api.took.slice(2).toSorted((a, b) => String(a.body.content).localeCompare(String(b.body.content))), [sent(MAIN, "By gone."), sent(PROJECT, "By lead."), sent(MAIN, "By null.")]);
});

test("doctor: the owner and the bots configured on the server are its members, one more is missing", async (t) => {
	const api = await fakeDiscord(t);
	const bots = [variables(""), { name: "lead", ...variables("LEAD_") }, { name: "ads", ...variables("ADS_") }, { name: "again", ...variables("ADS_") }, { name: "far", ...variables("FAR_") }];
	const env = { ...values("", TOKEN, MAIN), ...values("LEAD_", SECOND, PROJECT), ...values("ADS_", THIRD, FREE), ...values("FAR_", THIRD, FREE), ARTHUR_DISCORD_FAR_GUILD_ID: "1100000000000000999" };
	const { fake } = await load(t, { apiUrl: api.url, bots }, { env });
	const members = async () => Promise.all(fake.collect<readonly Requirement[]>("doctor").flat().filter((each) => each.name.endsWith("server members")).slice(0, 3).map(async (each) => [await each.check(), each.fix]));
	const fix = "remove every member but you and the 3 bots in the server's Members settings";
	api.members = 4;
	assert.deepEqual(await members(), Array(3).fill(["ok", fix]));
	for (const count of [5, 3]) {
		api.members = count;
		assert.deepEqual(await members(), Array(3).fill([`missing: ${count} members, not 4 (you and the 3 bots)`, fix]));
	}
});

test("doctor: a line per chat names its bot and its channel, missing when the bot cannot see it, it is no text channel of its server, or another bot reads it; never critical", async (t) => {
	const api = await fakeDiscord(t);
	const chats: unknown[] = [];
	const { fake } = await both(t, api, { chats });
	const lines = async (...given: unknown[]) => {
		chats.splice(0, chats.length, ...given);
		return Promise.all(fake.collect<readonly Requirement[]>("doctor").flat().filter((each) => each.name.includes(": channel ")).map(async (each) => [each.name, await each.check(), each.critical === true]));
	};
	const name = (place: string, bot = "lead") => `bot ${bot}: channel ${place} of shop`;
	assert.deepEqual(await lines(LEAD, { project: "shop", plugin: "discord", place: MAIN }, { ...LEAD, plugin: "telegram" }), [[name(PROJECT), "ok", false], [name(MAIN, "(unnamed)"), "ok", false]]);
	assert.deepEqual(await lines({ ...LEAD, place: MAIN }), [[name(MAIN), `missing: bot (unnamed) reads channel ${MAIN}, not bot lead`, false]]);
	assert.deepEqual(await lines({ project: "shop", plugin: "discord", place: PROJECT }, LEAD), [[name(PROJECT, "(unnamed)"), "ok", false], [name(PROJECT), `missing: bot (unnamed) reads channel ${PROJECT}, not bot lead`, false]], "one channel, two agents: the first is heard");
	assert.deepEqual(await lines({ ...LEAD, place: FOREIGN }), [[name(FOREIGN), `missing: ${FOREIGN} is no text channel of its server`, false]]);
	assert.deepEqual(await lines({ ...LEAD, place: VOICE }), [[name(VOICE), `missing: ${VOICE} is no text channel of its server`, false]]);
	assert.deepEqual(await lines({ ...LEAD, place: "../x" }), [[name("../x"), "missing: bot lead cannot see channel ../x (discord bot lead: GET /channels/..%2Fx: 404: 404: Not Found)", false]]);
	api.hide(SECOND, PROJECT);
	assert.deepEqual(await lines(LEAD), [[name(PROJECT), `missing: bot lead cannot see channel ${PROJECT} (discord bot lead: GET /channels/${PROJECT}: 403: Missing Access)`, false]]);
	api.fail(`GET /channels/${PROJECT}`, 500, { message: "Internal Server Error", code: 0 });
	assert.deepEqual(await lines(LEAD), [[name(PROJECT), `ok (Discord not reached: discord bot lead: GET /channels/${PROJECT}: 500: Internal Server Error)`, false]]);
	const fixes = fake.collect<readonly Requirement[]>("doctor").flat().filter((each) => each.name === name(PROJECT)).map((each) => [each.costs, each.fix]);
	assert.deepEqual(fixes, [["the agent of shop does not hear you there: the coordinator does, when its bot sees the channel, and answers in the main channel", `let bot lead view channel ${PROJECT} (its Permissions in Discord), or give the chat of shop a channel and a bot of its own`]]);
});

test("a hand-edited seen.json: what is no message id counts for nothing, and the rest still marks what was heard", async (t) => {
	const api = await fakeDiscord(t);
	const id = snowflake(NOW.getTime() - 60_000);
	api.history = [message(id, { content: "Heard.", channel_id: PROJECT }), message(snowflake(NOW.getTime() - 50_000), { content: "Not yet.", channel_id: PROJECT }), message(snowflake(NOW.getTime() - 40_000), { content: "Main." })];
	const { plugin, received, folder } = await both(t, api);
	writeFileSync(join(folder, "seen.json"), JSON.stringify({ "": { [MAIN]: "soon", [PROJECT]: 7 }, old: { [PROJECT]: id }, lead: null }));
	const again = await both(t, api, { folder });
	await again.plugin.start?.();
	await until("both", () => again.received().length === 2);
	await again.plugin.stop?.();
	assert.deepEqual(again.received().toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))), [ofCoordinator("Main."), ofLead("Not yet.")].toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
	assert.deepEqual(received(), []);
	await plugin.stop?.();
});
