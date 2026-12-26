import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { agentCommand } from "../src/agent-command.ts";
import extension from "../src/inbox-extension.ts";
import { inbox, type Message, queue } from "../src/inbox.ts";
import type { Chat, Session } from "../src/sessions.ts";
import { silentMode } from "../src/silent.ts";

// AR0851 (roadmap 118): `arthur agent tell` between any two sessions and its hop limit, on a fake host, each session's inbox
// extension in this process, so a tell goes out, is queued, handed over in a turn, and answered from that turn.

const SECRET = "hunter2-hunter2";
const chat = (place: string): Chat => ({ plugin: "telegram", place });
// `<session as tell names it>`: its chat.
const SESSIONS = { coordinator: undefined, shop: chat("42"), "shop/marketing": chat("31"), blog: chat("7") };
type Named = keyof typeof SESSIONS;
type Handler = (event: object, ctx: object) => unknown;
type Agent = { readonly handed: string[]; fire(event: string, data?: object, hasUI?: boolean): void; tick(): void };

const REPLY = { messages: [{ role: "assistant", content: [{ type: "text", text: "Done." }] }] };
const PING_PONG = ["agent:shop", "agent:shop/marketing", "agent:shop", "agent:shop/marketing", "agent:shop"];
const queued = (to: string, from: string) => ({ code: 0, line: `arthur agent tell: queued for agent:${to}, marked [from agent:${from}]` });
const refused = (why: string) => ({ code: 1, line: `arthur agent tell: refused: ${why}` });
const pastLimit = (...chain: string[]) => refused(`hop 5 of a talk between agents with no message of the owner or of Arthur in it, past the limit of 4: ${chain.join(" -> ")}; ask the owner in your reply instead`);

function talk(t: TestContext) {
	const fake = fakeHost({ name: "orchestration", env: { SHOP_API_TOKEN: SECRET } });
	const folder = (name: Named) => (name === "coordinator" ? fake.host.folder : join(fake.host.folder, "agents", name.replace("/", "+")));
	const sessions = Object.entries(SESSIONS).map(([name, at]): Session => {
		const [project, role] = name.split("/");
		const rest = { folder: folder(name as Named), coordinator: {} as Session["coordinator"] };
		return at === undefined ? { name, ...rest } : { name: `agent:${name}`, project, agent: role, chat: at, ...rest };
	});
	const run = inbox(fake.host, sessions);
	const command = agentCommand(fake.host, sessions);
	const [out, err] = [[] as string[], [] as string[]];
	t.mock.method(console, "log", (line: string) => void out.push(line));
	t.mock.method(console, "error", (line: string) => void err.push(line));
	// The extension waits a second for its queue to settle; the test moves this clock past it instead.
	let now = Date.parse("2026-01-01T00:00:00Z");
	t.mock.method(Date, "now", () => now);
	t.after(() => delete process.env.ARTHUR_ORCHESTRATION_FOLDER);
	const agents = new Map<Named, Agent>();
	const agent = (name: Named): Agent => {
		const up = agents.get(name);
		if (up !== undefined) return up;
		process.env.ARTHUR_ORCHESTRATION_FOLDER = folder(name);
		const on = new Map<string, Handler>();
		const handed: string[] = [];
		extension({ on: (event: string, fn: Handler) => void on.set(event, fn), sendUserMessage: (content: string) => void handed.push(content) } as unknown as Parameters<typeof extension>[0]);
		let tick = () => {};
		const ctx = { hasUI: true, isIdle: () => true, ui: { setStatus() {} }, setInterval: (fn: () => void) => void (tick = fn) };
		on.get("session_start")?.({}, ctx);
		const started: Agent = { handed, fire: (event, data = {}, hasUI = true) => void on.get(event)?.(data, { ...ctx, hasUI }), tick: () => tick() };
		agents.set(name, started);
		return started;
	};
	// A turn on what `name`'s inbox holds, answering its text; `end` ends it with a reply.
	const turn = (name: Named) => {
		const { handed, fire, tick } = agent(name);
		const before = handed.length;
		tick();
		now += 1000;
		tick();
		assert.equal(handed.length, before + 1, `a turn of ${name}`);
		fire("agent_start");
		return handed.at(-1) ?? "";
	};
	const end = (name: Named) => agent(name).fire("agent_end", REPLY);
	// `arthur agent tell` run by `from`'s shell; its one line, printed or refused.
	const tell = async (from: Named | undefined, ...args: string[]) => {
		if (from === undefined) delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
		else process.env.ARTHUR_ORCHESTRATION_FOLDER = folder(from);
		const code = (await command.run({ args: ["tell", ...args], project: undefined })) ?? 0;
		return { code, line: (code === 0 ? out : err).at(-1) };
	};
	let seq = 1000;
	// A message as the inbox queues it: the owner's (`channel`), Arthur's, or another session's (`from`).
	const say = (to: Named, message: Message) => queue(fake.host.folder, folder(to), { seq: ++seq, time: "2026-01-01T00:00:00Z" }, message);
	const emitted = (name: string) => fake.emitted.filter((event) => event.name === name).map((event) => event.data as Record<string, unknown>);
	// Shop and its marketing agent tell each other from the owner's "Go." on, up to the turn of `shop` that holds hop 4.
	const fourHops = async () => {
		say("shop", { channel: "telegram", text: "Go." });
		turn("shop");
		for (const [from, to] of [["shop", "shop/marketing"], ["shop/marketing", "shop"], ["shop", "shop/marketing"], ["shop/marketing", "shop"]] as const) {
			assert.deepEqual(await tell(from, to, "Over to you."), queued(to, from));
			end(from);
			assert.match(turn(to), new RegExp(`^\\[from agent:${from}\\]\n> Over to you\\.`));
		}
	};
	return { fake, run, folder, agent, turn, end, tell, say, emitted, fourHops };
}

test("two agents telling each other pass hops 1 to 4 and the fifth is refused, naming the chain: to anyone, and after the turn too", async (t) => {
	const box = talk(t);
	await box.fourHops();
	assert.deepEqual(box.emitted("agent-told").map(({ hop, chain }) => [hop, chain]), [1, 2, 3, 4].map((hop) => [hop, PING_PONG.slice(0, hop)]));
	const before = box.fake.emitted.length;
	assert.deepEqual(await box.tell("shop", "shop/marketing", "Once more."), pastLimit(...PING_PONG, "agent:shop/marketing"));
	assert.deepEqual(await box.tell("shop", "coordinator", "Then you."), pastLimit(...PING_PONG, "coordinator"));
	// A command left running in the background tells after the turn: it counts as that turn's.
	box.end("shop");
	assert.deepEqual(await box.tell("shop", "shop/marketing", "Once more."), pastLimit(...PING_PONG, "agent:shop/marketing"));
	assert.equal(box.fake.emitted.length, before, "nothing queued, shown or logged");
});

test("a turn holding an owner's or Arthur's message beside a tell starts again at hop 1; so does one the owner joins mid-turn or as it ends", async (t) => {
	const hop4: Message = { from: "coordinator", chain: ["a", "b", "c", "coordinator"], text: "Hop 4." };
	for (const message of [{ channel: "telegram", text: "And this." }, { text: "A job ended." }, { plugin: "github", text: "CI failed." }]) {
		const box = talk(t);
		box.say("shop", hop4);
		box.say("shop", message);
		box.turn("shop");
		await box.tell("shop", "blog", "Hi.");
		assert.equal(box.emitted("agent-told").at(-1)?.hop, 1, JSON.stringify(message));
	}
	for (const joins of ["tool_result", "session_stop"]) {
		const box = talk(t);
		box.say("shop", hop4);
		box.turn("shop");
		assert.equal((await box.tell("shop", "blog", "Hi.")).code, 1, joins);
		box.say("shop", { channel: "telegram", text: "Carry on." });
		box.agent("shop").fire(joins);
		await box.tell("shop", "blog", "Hi.");
		assert.equal(box.emitted("agent-told").at(-1)?.hop, 1, joins);
	}
});

test("a turn of tells alone goes on from the longest of their chains; a tell with no chain is hop 1", async (t) => {
	for (const chains of [[["a", "b", "shop/marketing"], ["blog"]], [["blog"], ["a", "b", "shop/marketing"]]]) {
		const box = talk(t);
		for (const chain of chains) box.say("shop", { from: chain.at(-1), chain, text: "One." });
		box.turn("shop");
		await box.tell("shop", "blog", "Two.");
		assert.deepEqual(box.emitted("agent-told")[0]?.chain, ["a", "b", "shop/marketing", "agent:shop"]);
	}
	const box = talk(t);
	box.say("shop", { from: "coordinator", text: "Told before hops were counted." });
	box.turn("shop");
	await box.tell("shop", "blog", "Two.");
	assert.deepEqual(box.emitted("agent-told")[0]?.chain, ["coordinator", "agent:shop"]);
});

test("the session plugin's own [Arthur] prompt starts the count again; another prompt, or a subagent's, does not", async (t) => {
	const box = talk(t);
	await box.fourHops();
	box.end("shop");
	const prompt = (text: string, hasUI = true) => box.agent("shop").fire("before_agent_start", { prompt: text }, hasUI);
	prompt("Typed in the pane.");
	prompt("[from coordinator]\n> Hi.");
	prompt("[Arthur] A subagent's.", false);
	assert.equal((await box.tell("shop", "blog", "Hi.")).code, 1);
	prompt("[Arthur] The conversation was compacted (handoff); go on from it:");
	await box.tell("shop", "blog", "Hi.");
	assert.equal(box.emitted("agent-told").at(-1)?.hop, 1);
});

test("the session plugin's [Arthur] prompt to an agent no message ever reached is taken; its tells are hop 1", async (t) => {
	const box = talk(t);
	box.agent("blog").fire("before_agent_start", { prompt: "[Arthur] Restarted; go on from it:" });
	await box.tell("blog", "shop", "Up again.");
	assert.equal(box.emitted("agent-told").at(-1)?.hop, 1);
});

test("a role agent is told by its name and, down, gets it once it is up; itself, an unknown name and a terminal are refused, naming those there are", async (t) => {
	const box = talk(t);
	assert.deepEqual(await box.tell("coordinator", "shop/marketing", "Read", "the numbers."), { code: 0, line: "arthur agent tell: queued for agent:shop/marketing, marked [from coordinator]" });
	// Nothing ran for marketing yet: the message waits in its inbox, and its first turn holds it.
	assert.match(box.turn("shop/marketing"), /^\[from coordinator\]\n> Read the numbers\./);
	assert.deepEqual(await box.tell("shop", "shop/app", "Hi."), refused("no agent shop/app; agents: coordinator, shop, shop/marketing, blog"));
	assert.deepEqual(await box.tell("shop", "agent:blog", "Hi."), refused("no agent agent:blog; agents: coordinator, shop, shop/marketing, blog"));
	assert.deepEqual(await box.tell("shop/marketing", "shop/marketing", "Hi."), refused("shop/marketing is this session; tell another: coordinator, shop, blog"));
	assert.deepEqual(await box.tell(undefined, "shop/marketing", "Hi."), refused("only a session of Arthur's tells another: the coordinator or a project agent, in its own omp"));
});

test("each tell is a one-line notice in the chat of the session told, cut at 300 characters, with no secret, and held in silent mode", async (t) => {
	const box = talk(t);
	silentMode(box.fake.host, []);
	const notices = () => box.emitted("notice");
	await box.tell("shop", "shop/marketing", "Draft it.\n\r\n\tToday.\u0085Now.");
	assert.deepEqual(notices()[0], { text: "agent:shop to agent:shop/marketing: Draft it. Today. Now.", channel: "telegram", place: "31" });
	await box.tell("shop", "coordinator", "🙂".repeat(300));
	assert.deepEqual(notices()[1], { text: `agent:shop to coordinator: ${"🙂".repeat(300)}` });
	await box.tell("shop", "blog", `${"🙂".repeat(300)}!`);
	assert.equal(notices()[2]?.text, `agent:shop to agent:blog: ${"🙂".repeat(300)}`);
	// The secret straddles the cut: redacted whole first, so no part of it is left.
	await box.tell("shop", "blog", `${"a".repeat(295)}${SECRET}`);
	assert.equal(notices()[3]?.text, `agent:shop to agent:blog: ${"a".repeat(295)}[reda`);
	assert.equal(box.fake.call("coordinator.silent", notices()[0]), false);
	mkdirSync(box.folder("coordinator"), { recursive: true });
	writeFileSync(join(box.folder("coordinator"), "silent.json"), JSON.stringify({ since: "2026-01-01T00:00:00.000Z", seq: 0, work: "the cart" }));
	assert.equal(box.fake.call("coordinator.silent", notices()[0]), true);
});

test("a tell queued for a role agent removed since reaches its lead with its chain", (t) => {
	const box = talk(t);
	const seo = join(box.folder("coordinator"), "agents", "shop+seo", "inbox", "queued");
	const message = { from: "coordinator", chain: ["a", "coordinator"], text: "For seo." };
	mkdirSync(seo, { recursive: true });
	writeFileSync(join(seo, "5-1000"), JSON.stringify(message));
	box.run.start();
	box.run.stop();
	assert.deepEqual(JSON.parse(readFileSync(join(box.folder("shop"), "inbox", "queued", "5-1000"), "utf8")), message);
});
