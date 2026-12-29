import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeAgent, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { orchestration } from "../src/orchestration.ts";
import { ownerSaid } from "./owner-said.ts";

// AR0850 (roadmap 117): a job is owned by the session that started it, and its end, its blocked notice and the messages that
// name it go to that session: shop's lead and its role agents `landing` and `app`, blog's lead beside them, jobs by the real
// runner and the fake agent.

const PATH = process.env.PATH ?? "";
const chat = (place: string) => ({ plugin: "telegram", place });
const AGENTS = { chat: chat("2"), agents: { landing: { chat: chat("3") }, app: { chat: chat("4") } } };
const CART = "spec/features/SH0001-x/ticket.md";
const CART_PLAN = "spec/features/SH0001-x/plan.md";
const LOGO = "spec/features/SH0002-x/ticket.md";
// A folder whose id has 3 digits, which is no ticket's.
const SHORT = "spec/features/SH003-x/notes.md";
const BOARD = JSON.stringify([CART, LOGO].map((path, index) => ({ id: `SH000${index + 1}`, title: "Fix", status: "planned", path, updated: "2026-01-01T00:00:00.000Z" })));
const list = (folder: string) => (existsSync(folder) ? readdirSync(folder).sort() : []);

function repository(): string {
	const root = temporaryFolder();
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: root });
	git("init", "--quiet", "--initial-branch=main");
	for (const [path, text] of [["spec/build.json", BOARD], [CART, "# Cart\n"], [CART_PLAN, "# Plan\n"], [LOGO, "# Logo\n"], [SHORT, "# Notes\n"]] as const) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	git("add", "--all");
	git("commit", "--quiet", "-m", "first");
	return root;
}

// The plugin on a fake host with `shop`'s agents, `blog`'s lead and `docs` without one; every job's agent ends at once with `message`.
async function load(t: TestContext, message = "Done.", piece: object = AGENTS) {
	process.env.PATH = `${dirname(fakeAgent({ steps: [{ message }] }))}${delimiter}${PATH}`;
	const fake = fakeHost({ name: "orchestration", now: new Date("2026-03-10T12:00:00Z") });
	const root = repository();
	fake.provide("projects", () => [
		{ name: "shop", path: root, prefix: "SH", pieces: { orchestration: piece } },
		{ name: "docs", path: repository(), prefix: "DC" },
		{ name: "blog", path: repository(), prefix: "BL", pieces: { orchestration: { chat: chat("9") } } },
	]);
	const out: string[] = [];
	const err: string[] = [];
	t.mock.method(console, "log", (text: string) => void out.push(text));
	t.mock.method(console, "error", (text: string) => void err.push(text));
	await fake.setup(orchestration());
	fake.host.jobs.registerKind({ name: "look", readOnly: true, role: "worker" });
	t.after(() => {
		process.env.PATH = PATH;
		delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
	});
	const home = dirname(fake.host.folder);
	const folder = (session = "coordinator") => (session === "coordinator" ? fake.host.folder : join(fake.host.folder, "agents", session));
	// From now this process is in `session`'s shell, or in none: a terminal, delivery in arthur run.
	const as = (session?: string) => {
		if (session === undefined) delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
		else process.env.ARTHUR_ORCHESTRATION_FOLDER = folder(session);
	};
	const ended = () => until("no job in a run", () => fake.host.jobs.running().length === 0);
	// A job spawned from `session`, its run over.
	const spawn = async (session: string | undefined, task: string, more: { readonly kind?: string; readonly project?: string } = {}) => {
		as(session);
		const job = await fake.host.jobs.spawn({ task, project: "shop", ...more });
		await ended();
		as();
		return job.id;
	};
	const owner = (id: string) => readFileSync(join(fake.host.folder, "owners", id), "utf8");
	// The sessions whose inbox holds a message that names `text`.
	const heard = (text: string) => ["coordinator", "shop", "shop+landing", "shop+app", "blog"].filter((session) => list(join(folder(session), "inbox", "queued")).some((name) => readFileSync(join(folder(session), "inbox", "queued", name), "utf8").includes(text)));
	// Delivers the run's end as arthur run does from the log, which the job's wrapper wrote in its own process.
	const wake = async (id: string) => {
		const logged = () => fake.host.events.read(1).find((event) => event.name === "job-ended" && (event.data as { id?: string }).id === id);
		await until(`the end of ${id}`, () => logged() !== undefined);
		fake.emit("job-ended", logged()?.data);
		return heard(`Job ${id} ended its run`);
	};
	const continued = async (session: string | undefined, id: string) => {
		as(session);
		try {
			assert.equal(await fake.host.jobs.continue(id, "Go on."), undefined);
			await ended();
		} finally {
			as();
		}
	};
	const context = async (...args: string[]) => {
		out.length = 0;
		assert.equal((await fake.commands.find((command) => command.name === "coordinator")?.run({ args: ["context", ...args], project: undefined })) ?? 0, 0);
		return out.join("\n").replace(/^> ?/gm, "");
	};
	const part = async (title: string, ...args: string[]) => (await context(...args)).split(`\n\n### ${title}\n\n`)[1]?.split("\n\n### ")[0];
	return { fake, home, root, folder, as, spawn, owner, heard, wake, continued, context, part, out, err };
}

test("a job spawned in a role agent's session wakes that agent and not the lead; a job no session started takes the owner of the newest earlier job of its ticket, else the lead", async (t) => {
	const box = await load(t);
	const worker = await box.spawn("shop+landing", `Ticket: ${CART}`);
	assert.equal(box.owner(worker), "agent:shop/landing");
	assert.deepEqual(await box.wake(worker), ["shop+landing"]);
	// Delivery's review in arthur run, outside every session.
	const review = await box.spawn(undefined, `Ticket: ${CART}`, { kind: "look" });
	assert.equal(box.owner(review), "agent:shop/landing");
	assert.deepEqual(await box.wake(review), ["shop+landing"]);
	const first = await box.spawn(undefined, `Ticket: ${LOGO}`, { kind: "look" });
	assert.equal(box.owner(first), "agent:shop", "a terminal's spawn for a ticket with no earlier job");
	assert.deepEqual(await box.wake(first), ["shop"]);
	assert.equal(box.owner(await box.spawn(undefined, "Look around.", { kind: "look" })), "agent:shop", "no ticket: the lead, whatever ran before");
	await box.spawn("shop+app", `Ticket: ${LOGO}`, { kind: "look" });
	// Newer than app's, on no ticket: it is no earlier job of this one.
	await box.spawn("shop+landing", "Look again.", { kind: "look" });
	assert.equal(box.owner(await box.spawn(undefined, `Ticket: ${LOGO}`, { kind: "look" })), "agent:shop/app", "the newest earlier job of the ticket, not the first");
	// The coordinator is a session too: its job wakes it, not the project's lead.
	const directed = await box.spawn("coordinator", `Ticket: ${LOGO}`, { kind: "look" });
	assert.deepEqual([box.owner(directed), await box.wake(directed)], ["coordinator", ["coordinator"]]);
	// A project without an agent: the coordinator hears it, as before.
	assert.deepEqual(await box.wake(await box.spawn(undefined, "Look around.", { kind: "look", project: "docs" })), ["coordinator"]);
});

test("an earlier job of a ticket is one on any file of its folder: a role agent's on plan.md owns the next on ticket.md", async (t) => {
	const box = await load(t);
	await box.spawn("shop+app", `Ticket: ${CART_PLAN}`, { kind: "look" });
	assert.equal(box.owner(await box.spawn(undefined, `Ticket: ${CART}`, { kind: "look" })), "agent:shop/app");
	// The same folder written from here, with ./ before it.
	assert.equal(box.owner(await box.spawn(undefined, `Ticket: ./${CART}`, { kind: "look" })), "agent:shop/app");
	// A path outside a ticket's folder is no ticket, so it ties no job to another.
	await box.spawn("shop+app", `Ticket: ${SHORT}`, { kind: "look" });
	assert.equal(box.owner(await box.spawn(undefined, `Ticket: ${SHORT}`, { kind: "look" })), "agent:shop");
});

test("a continue keeps the job's owner; a role agent is refused another role agent's job, and the lead, the coordinator and a terminal pass", async (t) => {
	const box = await load(t);
	const landing = await box.spawn("shop+landing", `Ticket: ${CART}`);
	const lead = await box.spawn("shop", `Ticket: ${LOGO}`);
	await assert.rejects(box.continued("shop+app", landing), {
		message: `refused by orchestration: ${landing} is role agent shop/landing's job, which it continues, or the lead of shop; hand the work to the lead: arthur agent tell shop '<what the job needs>'`,
	});
	assert.equal(box.fake.host.events.read(1).filter((event) => event.name === "job-started").length, 2, "nothing started");
	for (const session of ["shop+landing", "shop", "coordinator", undefined]) {
		await box.continued(session, landing);
		assert.equal(box.owner(landing), "agent:shop/landing", `continued by ${session}`);
	}
	await box.continued("shop+app", lead);
	assert.equal(box.owner(lead), "agent:shop", "a lead's job is no role agent's: the continue passes, and the lead keeps it");
});

test("a coordinator-message naming a job reaches the job's owner, one naming only a project the lead; the blocked notice goes to the owner's chat", async (t) => {
	const box = await load(t, "Blocked: user May I drop the table?");
	const job = await box.spawn("shop+landing", `Ticket: ${CART}`);
	const say = (data: object, text: string) => {
		box.fake.emit("coordinator-message", { text, ...data });
		return box.heard(text);
	};
	assert.deepEqual(say({ project: "shop", job }, "CI ended."), ["shop+landing"]);
	assert.deepEqual(say({ job }, "Named by its job alone."), ["shop+landing"]);
	assert.deepEqual(say({ project: "shop" }, "A site is down."), ["shop"]);
	assert.deepEqual(say({ project: "shop", job: "2026-01-01-worker-0000000f" }, "Of a job with no owner."), ["shop"]);
	// The job's owner comes before the role agent a message names, which comes before the lead.
	assert.deepEqual(say({ project: "shop", agent: "app", job }, "Of a job landing owns."), ["shop+landing"]);
	assert.deepEqual(say({ project: "shop", agent: "app", job: "2026-01-01-worker-0000000f" }, "Of a job with no owner, for app."), ["shop+app"]);
	// A job that is no id never names a file outside the owners' folder.
	writeFileSync(join(box.fake.host.folder, "secret"), "agent:shop/app");
	assert.deepEqual(say({ project: "shop", job: "../secret" }, "A path for a job."), ["shop"]);
	assert.deepEqual(say({ job: "2026-01-01-worker-0000000f" }, "Of nothing Arthur knows."), ["coordinator"]);
	// A job spawned before owners were recorded, named by its job alone: its project is read from its record.
	rmSync(join(box.fake.host.folder, "owners", job));
	assert.deepEqual(say({ job }, "Of a job from before."), ["shop"]);
	box.as("shop+landing");
	box.fake.emit("job-started", { id: job, project: "shop" });
	box.as();
	const notices = () => box.fake.emitted.filter((event) => event.name === "notice").map((event) => event.data as { blocked?: string; place?: string });
	const logged = () => box.fake.host.events.read(1).find((event) => event.name === "job-state" && (event.data as { id?: string; to?: string }).id === job && (event.data as { to?: string }).to === "blocked");
	await until("the block logged", () => logged() !== undefined);
	box.fake.emit("job-state", logged()?.data);
	await until("the notice", () => notices().length > 0);
	assert.deepEqual(notices().map(({ blocked, place }) => [blocked, place]), [[job, "3"]]);
});

test("each agent's context lists the agents of its project, which one it is, and each job's owner; the coordinator's stays as it was", async (t) => {
	const box = await load(t, "Blocked: user Which colour?");
	const job = await box.spawn("shop+landing", `Ticket: ${CART}`);
	const directed = await box.spawn("coordinator", "Look.", { kind: "look" });
	await box.spawn(undefined, "Look.", { kind: "look", project: "docs" });
	assert.equal(await box.part("Agents of shop", "shop/landing"), "- shop, the lead: down since an unknown time\n- shop/landing (you): down since an unknown time\n- shop/app: down since an unknown time");
	assert.equal(await box.part("Agents of shop", "shop"), "- shop, the lead (you): down since an unknown time\n- shop/landing: down since an unknown time\n- shop/app: down since an unknown time");
	for (const session of ["shop", "shop/app"]) {
		const jobs = (await box.part("Jobs not ended", session)) ?? "";
		assert.match(jobs, new RegExp(`\n- ${job}, owner shop/landing, since [^\n]+: user: Which colour\\?`), session);
		assert.match(jobs, new RegExp(`\n- ${directed}, owner coordinator, since `), session);
	}
	const coordinator = await box.context();
	assert.doesNotMatch(coordinator, /, owner |### Agents of/);
	assert.equal(await box.part("Project agents"), "- shop: down since an unknown time\n- shop/landing: down since an unknown time\n- shop/app: down since an unknown time\n- blog: down since an unknown time");
});

test("an owner file is written once and whole: never in place, a replayed or foreign job-started leaves it", async (t) => {
	const box = await load(t);
	const owners = join(box.fake.host.folder, "owners");
	mkdirSync(owners, { recursive: true });
	// A job in the records, so the foreign one below is looked for among some.
	const real = await box.spawn(undefined, `Ticket: ${CART}`);
	// A link at the owner's name, which a write in place would follow out of the folder; the rename replaces it.
	const elsewhere = join(temporaryFolder(), "elsewhere");
	const id = "2026-01-01-worker-0000000a";
	symlinkSync(elsewhere, join(owners, id));
	box.fake.emit("job-started", { id, project: "shop" });
	assert.deepEqual([existsSync(elsewhere), lstatSync(join(owners, id)).isFile(), box.owner(id), list(owners)], [false, true, "agent:shop", [id, real].sort()]);
	box.as("shop+app");
	box.fake.emit("job-started", { id, project: "shop" });
	assert.equal(box.owner(id), "agent:shop", "a later start, a continue or a replay, keeps the owner");
	for (const data of [{ id: "../escape", project: "shop" }, { project: "shop" }, { id: 7, project: "shop" }, null]) box.fake.emit("job-started", data);
	assert.deepEqual([list(owners), existsSync(join(box.fake.host.folder, "escape"))], [[id, real].sort(), false]);
	assert.deepEqual(box.err.filter((line) => line.startsWith("plugin orchestration: handler of job-started")), [], "ignored, never a handler that fails on them");
});

test("the owner answers one agent's question in another's chat: that agent records it, and every agent of the project sees it answered for a day", async (t) => {
	const box = await load(t);
	const decision = async (session: string, ...args: string[]) => {
		box.as(session);
		box.out.length = 0;
		const code = (await box.fake.commands.find((command) => command.name === "decision")?.run({ args, project: "shop" })) ?? 0;
		box.as();
		assert.equal(code, 0, box.err.join("\n"));
		return box.out.join("\n");
	};
	await decision("shop", "ask", "--kind", "question", "--question", "Blue or green cart?");
	ownerSaid(box.folder("shop+landing"), 5, "SH-D1 green");
	await decision("shop+landing", "answer", "SH-D1", "--decided", "Green", "SH-D1 green");
	const answered = () => box.part("Decisions answered in the last 24 hours", "shop");
	assert.match((await answered()) ?? "", /^- SH-D1, question, answered 12:00 on tue 2026-03-10: Blue or green cart\? → Green$/);
	assert.equal(await box.part("Open decisions", "shop"), undefined);
	assert.match((await box.part("Decisions answered in the last 24 hours")) ?? "", /^- SH-D1, /, "the coordinator's too, which may have asked");
	box.fake.setNow(new Date("2026-03-11T12:00:00Z"));
	assert.match((await answered()) ?? "", /^- SH-D1, /);
	// A later answer, to a second question, comes first.
	box.fake.setNow(new Date("2026-03-10T13:00:00Z"));
	await decision("shop", "ask", "--kind", "question", "--question", "Ship on Monday?");
	ownerSaid(box.folder("shop"), 6, "SH-D2 no");
	await decision("shop", "answer", "SH-D2", "--decided", "No", "SH-D2 no");
	assert.match((await answered()) ?? "", /^- SH-D2, [^\n]+\n- SH-D1, /);
	box.fake.setNow(new Date("2026-03-11T12:00:01Z"));
	assert.match((await answered()) ?? "", /^- SH-D2, [^\n]+ → No$/, "SH-D1's answer is older than a day");
	box.fake.setNow(new Date("2026-03-11T13:00:01Z"));
	assert.equal(await answered(), undefined, "older than a day");
});

test("a project without role agents shows no answered decisions", async (t) => {
	const box = await load(t, "Done.", { chat: chat("2") });
	const run = async (...args: string[]) => {
		box.as("shop");
		assert.equal((await box.fake.commands.find((command) => command.name === "decision")?.run({ args, project: "shop" })) ?? 0, 0);
		box.as();
	};
	await run("ask", "--kind", "question", "--question", "Blue or green cart?");
	ownerSaid(box.folder("shop"), 5, "SH-D1 green");
	await run("answer", "SH-D1", "--decided", "Green", "SH-D1 green");
	assert.equal(await box.part("Decisions answered in the last 24 hours", "shop"), undefined);
});
