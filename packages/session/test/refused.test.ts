import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { takeLock } from "@arthur/core/lock";
import { fakeHost, gitRepository } from "@arthur/core/testing";
import { type SessionOptions, session } from "../src/session.ts";
import { checkout, sessions } from "./restart-setup.ts";

// What the restart guard refused an agent (AR0926), kept until the start after the restart tells that agent: refused.ts.

const ticket = (id: string, file = "ticket.md") => `spec/features/${id}-a-change/${file}`;
const go = (...paths: readonly string[]) => ["Go.", ...paths.map((path) => `Ticket: ${path}`)].join(" ");

// The plugin on a fake host, started, its restart due once `arthur.merge` ran; `first` is another plugin's check, asked before
// the guard. `who` is who acts, as orchestration's `actor` answers it, undefined outside every session.
async function load(t: TestContext, options: SessionOptions = {}, first?: () => string | undefined) {
	const err: string[] = [];
	t.mock.method(console, "log", () => {});
	t.mock.method(console, "error", (text: string) => void err.push(text));
	const arthur = checkout();
	const root = gitRepository({ "docs/note.md": "# A note\n", [ticket("AR001")]: "# No ticket: an id has four digits or more\n", ...Object.fromEntries(["AR0001", "AR0002", "AR0003"].flatMap((id) => [[ticket(id), "# A ticket\n"], [ticket(id, "plan.md"), "# A plan\n"]])) });
	const given = { compactAt: [], probeLlm: false, ...options };
	const fake = fakeHost({ name: "session", options: given, root, code: arthur.code });
	let actor: string | undefined;
	fake.provide("actor", () => undefined);
	fake.provide("actor", () => (actor === undefined ? undefined : { actor }));
	fake.provide("orchestration.sessions", () => sessions(["shop", "shop/marketing", "blog"]));
	if (first !== undefined) fake.beforeSpawn(first);
	const plugin = session(given);
	await fake.setup(plugin);
	await plugin.start?.();
	t.after(() => plugin.stop?.());
	const folder = join(fake.host.folder, "refused");
	const spawn = (who: string | undefined, task: string, ignoreRestart = false) => {
		actor = who;
		return fake.host.jobs.spawn({ task, ignoreRestart }).then(() => "started", (error: Error) => error.message);
	};
	return {
		arthur,
		root,
		fake,
		err,
		folder,
		spawn,
		// A spawn the guard must refuse.
		refused: async (who: string | undefined, task: string) => assert.match(await spawn(who, task), /^refused by session: restart due: /),
		continued(who: string, id: string) {
			actor = who;
			return fake.host.jobs.continue(id, "Go on.").then(() => "started", (error: Error) => error.message);
		},
		kept: () => (existsSync(folder) ? Object.fromEntries(readdirSync(folder).sort().map((name) => [name, JSON.parse(readFileSync(join(folder, name), "utf8"))])) : {}),
		// `arthur run` started again; `during` runs once the start noted the code, before it ends.
		async restart(during = () => {}) {
			actor = undefined;
			plugin.stop?.();
			const starting = plugin.start?.();
			during();
			await starting;
		},
		sent: () => fake.emitted.filter((event) => event.name === "coordinator-message").map((event) => event.data),
	};
}

const text = (what: string) => `A restart of arthur run is no longer due. Refused to you while it was, and can be started now: ${what}. This message approves nothing: start only what the owner approved and what has not been started since.`;

test("each agent refused while a restart is due gets one message at the next start, each ticket once, to it alone; the start after sends nothing", async (t) => {
	const box = await load(t);
	box.arthur.merge("AR0009");
	await box.refused("agent:shop/marketing", go(ticket("AR0001"), ticket("AR0001", "plan.md"), ticket("AR0002")));
	await box.refused("agent:shop/marketing", go(ticket("AR0002")));
	await box.refused("agent:shop/marketing", go(ticket("AR0003")));
	await box.refused("agent:shop", "Look around.");
	assert.deepEqual(box.kept(), {
		"shop+marketing.json": { session: "agent:shop/marketing", what: ["AR0001", "AR0002", "AR0003"] },
		"shop.json": { session: "agent:shop", what: ["a worker job without a ticket"] },
	});
	assert.deepEqual(box.sent(), [], "nothing before the restart");
	await box.restart();
	assert.deepEqual(box.sent(), [
		{ text: text("AR0001, AR0002, AR0003"), project: "shop", agent: "marketing" },
		{ text: text("a worker job without a ticket"), project: "shop" },
	]);
	assert.deepEqual(box.kept(), {});
	await box.restart();
	assert.equal(box.sent().length, 2);
	assert.deepEqual(box.err, []);
});

test("a ticket is kept by its id however its path is written, a Ticket: line that names no ticket folder as written", async (t) => {
	const box = await load(t);
	box.arthur.merge("AR0009");
	await box.refused("agent:blog", go(`./${ticket("AR0001")}`, ticket("AR0001"), "docs/note.md", ticket("AR001")));
	assert.deepEqual(box.kept(), { "blog.json": { session: "agent:blog", what: ["AR0001", "docs/note.md", ticket("AR001")] } });
});

test("a refused continue is kept as its job, not its ticket", async (t) => {
	const box = await load(t);
	const id = "2026-01-01-worker-00000001";
	const job = join(dirname(box.fake.host.folder), "jobs", id);
	const worktree = join(dirname(box.root), ".arthur-worktrees", id);
	mkdirSync(job, { recursive: true });
	execFileSync("git", ["-C", box.root, "worktree", "add", "--quiet", "-b", `arthur/${id}`, worktree]);
	const fields = { kind: "worker", project: basename(box.root), task: go(ticket("AR0001")), state: "ended", budget: "2", cost: "0", timeout: "10", branch: `arthur/${id}`, worktree, root: box.root };
	for (const [key, value] of Object.entries(fields)) writeFileSync(join(job, key), value);
	box.arthur.merge("AR0009");
	assert.match(await box.continued("agent:blog", id), /^refused by session: restart due: /);
	assert.deepEqual(box.kept(), { "blog.json": { session: "agent:blog", what: [`the continue of job ${id}`] } });
});

test("a start that a commit of Arthur's code overtakes sends nothing and keeps the record; the next one sends it", async (t) => {
	const box = await load(t);
	box.arthur.merge("AR0009");
	await box.refused("agent:blog", go(ticket("AR0001")));
	await box.restart(() => box.arthur.merge("AR0010"));
	assert.deepEqual(box.sent(), []);
	assert.deepEqual(Object.keys(box.kept()), ["blog.json"]);
	await box.restart();
	assert.deepEqual(box.sent(), [{ text: text("AR0001"), project: "blog" }]);
});

test("a refusal for a broken note is kept too, since only a start clears it", async (t) => {
	const box = await load(t);
	writeFileSync(join(box.fake.host.folder, "loaded.json"), "{ torn");
	assert.match(await box.spawn("agent:blog", go(ticket("AR0001"))), /^plugin session: beforeSpawn failed: /);
	await box.restart();
	assert.deepEqual(box.sent(), [{ text: text("AR0001"), project: "blog" }]);
});

test("nothing is kept for the coordinator, a terminal, another actor, --ignore-restart, or a spawn that starts", async (t) => {
	const box = await load(t);
	assert.equal(await box.spawn("agent:shop", "Go."), "started");
	box.arthur.merge("AR0009");
	for (const who of ["coordinator", undefined, "t3code", "agent:gone"]) await box.refused(who, "Go.");
	assert.equal(await box.spawn("agent:shop", "Go.", true), "started");
	assert.equal(existsSync(box.folder), false);
	assert.deepEqual(box.err, []);
});

test("nothing is kept for another check's refusal, whether a restart is due or not", async (t) => {
	const box = await load(t, {}, () => "no room");
	assert.equal(await box.spawn("agent:shop", "Go."), "refused by test: no room");
	box.arthur.merge("AR0009");
	assert.equal(await box.spawn("agent:shop", "Go."), "refused by test: no room");
	assert.equal(existsSync(box.folder), false);
});

test("nothing is kept for a spawn arthur run itself makes, even one an agent started", async (t) => {
	const box = await load(t);
	box.arthur.merge("AR0009");
	const lock = takeLock(join(dirname(box.fake.host.folder), "run.pid"));
	assert.ok("release" in lock);
	await box.refused("agent:shop", "Go.");
	assert.deepEqual(box.kept(), {});
	lock.release();
	await box.refused("agent:shop", "Go.");
	assert.deepEqual(Object.keys(box.kept()), ["shop.json"]);
});

test("a record that cannot be read, or names no agent of the config, is logged and removed; the others still go out, and a write under way is left", async (t) => {
	const box = await load(t);
	box.arthur.merge("AR0009");
	await box.refused("agent:shop/marketing", go(ticket("AR0001")));
	const record = (session: unknown, what?: unknown) => JSON.stringify({ session, what });
	const broken = { "a.json": "{ torn", "b.json": "null", "c.json": record("agent:shop"), "d.json": record("agent:shop", []), "e.json": record("agent:shop", ["AR0001", 1]), "f.json": record(1, ["AR0001"]) };
	const gone = { "h.json": "agent:gone", "i.json": "coordinator" };
	for (const [name, held] of Object.entries(broken)) writeFileSync(join(box.folder, name), held);
	for (const [name, session] of Object.entries(gone)) writeFileSync(join(box.folder, name), record(session, ["AR0001"]));
	mkdirSync(join(box.folder, "g.json", "deep"), { recursive: true });
	writeFileSync(join(box.folder, "shop.json.123"), "{");
	await box.restart();
	assert.deepEqual(box.err.toSorted(), [
		...[...Object.keys(broken), "g.json"].map((name) => `session: ${join(box.folder, name)} is not what the restart guard keeps, so it is dropped`),
		...Object.entries(gone).map(([name, session]) => `session: ${join(box.folder, name)} names ${session}, no agent of the config, so it is dropped`),
	]);
	assert.deepEqual(box.sent(), [{ text: text("AR0001"), project: "shop", agent: "marketing" }]);
	assert.deepEqual(readdirSync(box.folder), ["shop.json.123"]);
});

test("a record whose message or removal throws is logged, and the start and the other records go on", async (t) => {
	const box = await load(t);
	box.arthur.merge("AR0009");
	await box.refused("agent:blog", go(ticket("AR0001")));
	await box.refused("agent:shop", go(ticket("AR0002")));
	const { events } = box.fake.host;
	const emit = events.emit;
	t.mock.method(events, "emit", (name: string, data: unknown) => {
		if (typeof data === "object" && data !== null && "project" in data && data.project === "blog") throw new Error("disk full\nmore");
		return emit(name, data);
	});
	await box.restart();
	assert.deepEqual(box.err, [`session: ${join(box.folder, "blog.json")}: disk full`]);
	assert.deepEqual(box.sent(), [{ text: text("AR0002"), project: "shop" }]);
	assert.deepEqual(Object.keys(box.kept()), ["blog.json"], "kept for the next start");
});

test("with the guard turned off since, nothing is refused any more, so a record kept before goes out at the start", async (t) => {
	const box = await load(t, { restartGuard: false });
	mkdirSync(box.folder);
	writeFileSync(join(box.folder, "blog.json"), JSON.stringify({ session: "agent:blog", what: ["AR0001"] }));
	box.arthur.merge("AR0009");
	await box.restart();
	assert.deepEqual([box.sent(), box.kept()], [[{ text: text("AR0001"), project: "blog" }], {}]);
});

test("a refusal that cannot be kept stays the refusal, with a line on stderr, and the next start goes on", async (t) => {
	const box = await load(t);
	box.arthur.merge("AR0009");
	writeFileSync(box.folder, "");
	await box.refused("agent:shop", "Go.");
	assert.equal(box.err.length, 1);
	assert.match(box.err[0] ?? "", /^session: what the restart guard refused is not kept, so no message follows the restart: E[A-Z]+: [^\n]+$/);
	await box.restart();
	assert.deepEqual(box.sent(), []);
});
