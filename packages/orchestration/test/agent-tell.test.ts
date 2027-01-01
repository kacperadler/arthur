import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { type AgentStep, fakeAgent, fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { agentCommand } from "../src/agent-command.ts";
import { decisionCommands } from "../src/decision-commands.ts";
import extension from "../src/inbox-extension.ts";
import { inbox, type Message, queue } from "../src/inbox.ts";
import type { Chat, Session } from "../src/sessions.ts";
import { silentMode } from "../src/silent.ts";

// AR0851 (roadmap 118): `arthur agent tell` between any two sessions and its hop limit, on a fake host, each session's inbox
// extension in this process or in a fake agent, so a tell goes out, is queued, handed over in a turn, and answered from that turn;
// and AR0907: with `agentTalk`, where each tell and each reply to one is shown.

const INBOX = fileURLToPath(new URL("../src/inbox-extension.ts", import.meta.url));
const SECRET = "hunter2-hunter2";
const chat = (place: string, instance?: string): Chat => ({ plugin: "telegram", place, ...(instance === undefined ? {} : { instance }) });
// `<session as tell names it>`: its chat.
const SESSIONS = { coordinator: undefined, shop: chat("42"), "shop/marketing": chat("31"), blog: chat("7") };
type Named = keyof typeof SESSIONS;
// Each agent with a bot of its own, blog's on another channel than the agents' talk, AR0907's option.
const BOTS: Readonly<Record<Named, Chat | undefined>> = { coordinator: undefined, shop: chat("42", "lead"), "shop/marketing": chat("31", "ads"), blog: { plugin: "discord", instance: "writer", place: "7" } };
const TALK = { agentTalk: { plugin: "telegram", place: "99" } };
type Handler = (event: object, ctx: object) => unknown;
type Agent = { readonly handed: string[]; fire(event: string, data?: object, hasUI?: boolean): void; tick(): void };

const REPLY = { messages: [{ role: "assistant", content: [{ type: "text", text: "Done." }] }] };
const PING_PONG = ["agent:shop", "agent:shop/marketing", "agent:shop", "agent:shop/marketing", "agent:shop"];
// Who tells whom, from the owner's "Go." to shop on: hops 1 to 4.
const LOOP = [["shop", "shop/marketing"], ["shop/marketing", "shop"], ["shop", "shop/marketing"], ["shop/marketing", "shop"]] as const;
const queued = (to: string, from: string) => ({ code: 0, line: `arthur agent tell: queued for agent:${to}, marked [from agent:${from}]` });
const refused = (why: string) => ({ code: 1, line: `arthur agent tell: refused: ${why}` });
const pastLimit = (...chain: string[]) => refused(`hop 5 of a talk between agents with no message of the owner or of Arthur in it, past the limit of 4: ${chain.join(" -> ")}; ask the owner in your reply instead`);

function talk(t: TestContext, options = {}, chats: Readonly<Record<Named, Chat | undefined>> = SESSIONS) {
	const fake = fakeHost({ name: "orchestration", options, env: { SHOP_API_TOKEN: SECRET } });
	const folder = (name: Named) => (name === "coordinator" ? fake.host.folder : join(fake.host.folder, "agents", name.replace("/", "+")));
	const sessions = Object.entries(chats).map(([name, at]): Session => {
		const [project, role] = name.split("/");
		const rest = { folder: folder(name as Named), coordinator: {} as Session["coordinator"] };
		return at === undefined ? { name, ...rest } : { name: `agent:${name}`, project, agent: role, chat: at, ...rest };
	});
	const run = inbox(fake.host, sessions);
	const command = agentCommand(fake.host, sessions);
	const [out, err] = [[] as string[], [] as string[]];
	t.mock.method(console, "log", (line: string) => void out.push(line));
	t.mock.method(console, "error", (line: string) => void err.push(line));
	// The extension waits a second for its queue to settle; with one in this process, the test moves this clock past it instead.
	let now = Date.parse("2026-01-01T00:00:00Z");
	t.after(() => delete process.env.ARTHUR_ORCHESTRATION_FOLDER);
	const agents = new Map<Named, Agent>();
	const agent = (name: Named): Agent => {
		const up = agents.get(name);
		if (up !== undefined) return up;
		if (agents.size === 0) t.mock.method(Date, "now", () => now);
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
		for (const [from, to] of LOOP) {
			assert.deepEqual(await tell(from, to, "Over to you."), queued(to, from));
			end(from);
			assert.match(turn(to), new RegExp(`^\\[from agent:${from}\\]\n> Over to you\\.`));
		}
	};
	return { fake, run, folder, sessions, agent, turn, end, tell, say, emitted, fourHops };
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

// AR0907: the agents with a bot each and `agentTalk`; `shell` runs `arthur decision` or `arthur silent` in a session, its exit
// code; `replied` sends what the outboxes hold and lists where each reply since went: `<channels>/<bot>/<place>`.
function talking(t: TestContext) {
	const saved = process.env.ARTHUR_JOB;
	delete process.env.ARTHUR_JOB;
	t.after(() => void (saved !== undefined && (process.env.ARTHUR_JOB = saved)));
	const box = talk(t, TALK, BOTS);
	const root = gitRepository();
	box.fake.provide("projects", () => [{ name: "shop", path: root, prefix: "SH" }]);
	silentMode(box.fake.host, box.sessions);
	for (const command of decisionCommands(box.fake.host, box.sessions)) box.fake.host.commands.register(command);
	let seen = 0;
	return {
		...box,
		shell: async (from: Named, name: string, ...args: string[]) => {
			process.env.ARTHUR_ORCHESTRATION_FOLDER = box.folder(from);
			return (await box.fake.commands.find((each) => each.name === name)?.run({ args, project: undefined })) ?? 0;
		},
		replied: () => {
			box.run.stop();
			const since = box.emitted("coordinator-replied").slice(seen);
			seen += since.length;
			return since.map(({ channels, instance, place }) => `${channels}/${instance}/${place}`);
		},
	};
}
const [AGENTS, OWNER] = ["telegram/lead/99", "telegram/lead/42"];
const HI: Message = { from: "coordinator", chain: ["coordinator"], text: "Hi." };
const ASK = ["ask", "--kind", "question", "--question", "Blue or red?"];
const FAILED = { messages: [{ role: "assistant", stopReason: "error" }] };

test("with agentTalk each tell goes whole to that channel alone, its lines and all but a secret, by the sender's bot there, else the main one", async (t) => {
	const box = talking(t);
	const long = `${"Draft the two posts.\n".repeat(50)}End.`;
	assert.equal(long.length > 1000, true);
	await box.tell("shop", "shop/marketing", long);
	await box.tell("shop/marketing", "shop", `The key is ${SECRET}.`);
	await box.tell("coordinator", "shop", "Go.");
	await box.tell("blog", "shop", "Hi.");
	const at = { channel: "telegram", place: "99" };
	assert.deepEqual(box.emitted("notice"), [
		{ text: `agent:shop to agent:shop/marketing: ${long}`, agentTalk: "agent:shop", ...at, instance: "lead" },
		{ text: "agent:shop/marketing to agent:shop: The key is [redacted].", agentTalk: "agent:shop/marketing", ...at, instance: "ads" },
		{ text: "coordinator to agent:shop: Go.", agentTalk: "coordinator", ...at },
		{ text: "agent:blog to agent:shop: Hi.", agentTalk: "agent:blog", ...at },
	]);
});

test("with agentTalk the reply to a turn of tells alone goes to that channel, by its session's bot; one that held another message, reached the limit or asked the owner to its session's own", async (t) => {
	type Talking = ReturnType<typeof talking>;
	const hop = (n: number): Message => ({ from: "coordinator", chain: Array.from({ length: n }, () => "coordinator"), text: "Hi." });
	const cases: [string, Message[], string, ((box: Talking) => unknown)?][] = [
		["one tell", [HI], AGENTS],
		["a tell from before hops were counted", [{ from: "coordinator", text: "Hi." }], AGENTS],
		["hop 3", [hop(3), HI], AGENTS],
		["hop 4, the limit", [HI, hop(4)], OWNER],
		["Arthur's message beside it", [HI, { text: "A job ended." }], OWNER],
		["the owner's beside it", [HI, { channel: "telegram", text: "And this." }], OWNER],
		["the owner's that joined the turn", [HI], OWNER, (box) => (box.say("shop", { channel: "telegram", text: "Wait." }), box.agent("shop").fire("tool_result"))],
		["decision ask", [HI], OWNER, async (box) => assert.equal(await box.shell("shop", "decision", ...ASK), 0)],
		["decision ask, refused", [HI], OWNER, async (box) => assert.equal(await box.shell("shop", "decision", "ask", "--kind", "question"), 1)],
		["decision class propose, refused", [HI], OWNER, async (box) => assert.equal(await box.shell("shop", "decision", "class", "propose", "--kind", "question"), 1)],
		["silent ask while silent is off", [HI], OWNER, async (box) => assert.equal(await box.shell("shop", "silent", "ask"), 0)],
		["commands that ask nothing", [HI], AGENTS, async (box) => assert.deepEqual([await box.shell("shop", "decision", "close", "SH-D1", "gone"), await box.shell("shop", "decisions"), await box.shell("shop", "silent", "off")], [1, 0, 0])],
		["another session's ask", [HI], AGENTS, (box) => box.shell("shop/marketing", "decision", ...ASK)],
	];
	for (const [name, messages, where, act] of cases) {
		const box = talking(t);
		for (const message of messages) box.say("shop", message);
		box.turn("shop");
		await act?.(box);
		box.end("shop");
		assert.deepEqual(box.replied(), [where], name);
	}
	// The coordinator's goes there too, by the main bot, and its reply to the owner to the channel he wrote from.
	const box = talking(t);
	for (const message of [{ from: "agent:shop", text: "Done." }, { channel: "discord", text: "And?" }]) {
		box.say("coordinator", message);
		box.turn("coordinator");
		box.end("coordinator");
	}
	assert.deepEqual(box.replied(), ["telegram/undefined/99", "discord/undefined/undefined"]);
});

test("an ask holds for its own turn: also once that turn's messages go again after it failed, and not for the next turn, nor does one run after the reply", async (t) => {
	const box = talking(t);
	box.say("shop", HI);
	box.turn("shop");
	await box.shell("shop", "decision", ...ASK);
	box.agent("shop").fire("agent_end", FAILED);
	assert.deepEqual(box.replied(), [], "a failed turn has no reply");
	const reply = () => (box.turn("shop"), box.end("shop"), box.replied());
	assert.deepEqual(reply(), [OWNER], "its messages again");
	box.say("shop", HI);
	assert.deepEqual(reply(), [AGENTS], "the next turn");
	// Left running in the background past the reply.
	await box.shell("shop", "decision", ...ASK);
	box.say("shop", HI);
	assert.deepEqual(reply(), [AGENTS]);
});

test("with agentTalk a tell refused past the limit is a notice in its sender's own channel, cut at 300 characters with no secret; the coordinator's on every channel", async (t) => {
	const box = talking(t);
	for (const name of ["shop", "coordinator"] as const) {
		box.say(name, { from: "agent:blog", chain: ["a", "b", "c", "agent:blog"], text: "Hop 4." });
		box.turn(name);
	}
	assert.equal((await box.tell("shop", "blog", `${"a".repeat(295)}${SECRET}`)).code, 1);
	assert.equal((await box.tell("coordinator", "blog", "One\nmore.")).code, 1);
	const refusal = (from: string) => `${from} to agent:blog: not sent, past the limit of 4 messages between agents with none of yours: `;
	assert.deepEqual(box.emitted("notice"), [
		{ text: `${refusal("agent:shop")}${"a".repeat(295)}[reda`, channel: "telegram", instance: "lead", place: "42" },
		{ text: `${refusal("coordinator")}One more.` },
	]);
	assert.deepEqual(box.emitted("agent-told"), [], "nothing queued");
});

test("silent mode holds neither a tell nor a reply in agentTalk's channel, which uses up no silent ask; it holds the refusal's notice and a reply to Arthur's messages", async (t) => {
	const box = talking(t);
	const reply = () => (box.turn("shop"), box.end("shop"), box.replied());
	await box.shell("coordinator", "silent", "on", "the cart");
	await box.tell("coordinator", "shop", "Ship it.");
	assert.equal(box.fake.call("coordinator.silent", box.emitted("notice")[0]), false);
	// An ask whose reply is still to come.
	writeFileSync(join(box.folder("shop"), "silent-ask"), "0");
	assert.deepEqual(reply(), [AGENTS]);
	assert.equal(existsSync(join(box.folder("shop"), "silent-ask")), true);
	box.say("shop", { text: "A job ended." });
	assert.deepEqual(reply(), [OWNER], "the ask's");
	box.say("shop", { text: "Another ended." });
	assert.deepEqual(reply(), [], "held");
	// In a turn of tells, silent ask brings the reply to the owner.
	box.say("shop", HI);
	box.turn("shop");
	await box.shell("shop", "silent", "ask");
	box.end("shop");
	assert.deepEqual(box.replied(), [OWNER]);
	box.say("shop", { from: "agent:blog", chain: ["a", "b", "c", "agent:blog"], text: "Hop 4." });
	box.turn("shop");
	await box.tell("shop", "blog", "Once more.");
	assert.equal(box.fake.call("coordinator.silent", box.emitted("notice")[1]), true);
});

test("without agentTalk a talk's events are as before it: each tell a cut notice to the session told, each reply to its own chat, a refusal past the limit none", async (t) => {
	const box = talk(t, {}, BOTS);
	await box.fourHops();
	await box.tell("shop", "shop/marketing", "Once more.");
	box.end("shop");
	box.run.stop();
	const [lead, ads] = [{ instance: "lead", place: "42" }, { instance: "ads", place: "31" }];
	const told = (hop: number, from: string, to: string, at: object) => [
		["agent-told", { to, from, text: "Over to you.", hop, chain: PING_PONG.slice(0, hop) }],
		["notice", { text: `${from} to ${to}: Over to you.`, channel: "telegram", ...at }],
	];
	// The event number of each message answered: the owner's, then each tell's own event.
	const replied = (answer: number, at: object) => ["coordinator-replied", { text: "Done.\n\nJobs now: none", answers: [answer], channels: ["telegram"], ...at }];
	const tells = box.fake.emitted.filter((event) => event.name === "agent-told").map((event) => event.seq);
	assert.deepEqual(box.fake.emitted.map(({ name, data }) => [name, data]), [
		...told(1, "agent:shop", "agent:shop/marketing", ads),
		...told(2, "agent:shop/marketing", "agent:shop", lead),
		...told(3, "agent:shop", "agent:shop/marketing", ads),
		...told(4, "agent:shop/marketing", "agent:shop", lead),
		...[1001, tells[1] ?? 0, tells[3] ?? 0].map((answer) => replied(answer, lead)),
		...[tells[0] ?? 0, tells[2] ?? 0].map((answer) => replied(answer, ads)),
	]);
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

test("two fake agents running the inbox extension tell each other: hops 1 to 4 pass and the fifth is refused", async (t) => {
	const box = talk(t);
	const gates = temporaryFolder();
	// A fake omp on `name`'s folder, for `turns` turns, each held open until `end`.
	const start = (name: "shop" | "shop/marketing", turns: number) => {
		const gate = (turn: number) => join(gates, `${name.replace("/", "+")}-${turn}`);
		const bin = fakeAgent({ steps: Array.from({ length: turns }, (_, turn): AgentStep[] => [{ prompt: true }, { waitFor: gate(turn) }, { message: "Done." }, { end: true }]).flat() });
		const child = spawn(bin, ["-e", INBOX], { cwd: temporaryFolder(), env: { ...process.env, ARTHUR_ORCHESTRATION_FOLDER: box.folder(name) }, stdio: "ignore" });
		const exited = once(child, "exit");
		t.after(async () => {
			child.kill("SIGKILL");
			await exited;
		});
		// What the extension sent the agent, one line per turn.
		const sent = () => (existsSync(join(dirname(bin), "messages.jsonl")) ? readFileSync(join(dirname(bin), "messages.jsonl"), "utf8").split("\n").slice(0, -1) : []);
		let turn = 0;
		return {
			turn: async () => {
				await until(`turn ${turn + 1} of ${name}`, () => sent().length > turn);
				const sentContent: { readonly content: string } = JSON.parse(sent()[turn++] ?? "");
				return sentContent.content;
			},
			end: () => writeFileSync(gate(turn - 1), ""),
		};
	};
	const agents = { shop: start("shop", 3), "shop/marketing": start("shop/marketing", 2) };
	box.say("shop", { channel: "telegram", text: "Go." });
	assert.match(await agents.shop.turn(), /^\[via telegram\]\n> Go\./);
	for (const [from, to] of LOOP) {
		assert.deepEqual(await box.tell(from, to, "Over to you."), queued(to, from));
		agents[from].end();
		assert.match(await agents[to].turn(), new RegExp(`^\\[from agent:${from}\\]\n> Over to you\\.`));
	}
	assert.deepEqual(await box.tell("shop", "shop/marketing", "Once more."), pastLimit(...PING_PONG, "agent:shop/marketing"));
});
