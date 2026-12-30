import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeAgent, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { orchestration } from "../src/orchestration.ts";

// AR0892: a project's own cap on its jobs in a run, `orchestration.project({ maxAgents })`, below the global `maxAgents`.

const PATH = process.env.PATH ?? "";
const CHAT = { plugin: "telegram", place: "4" };

// A Git repository of one commit, a project's checkout.
function repository(): string {
	const root = temporaryFolder();
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: root });
	git("init", "--quiet", "--initial-branch=main");
	git("commit", "--quiet", "--allow-empty", "-m", "first");
	return root;
}

// The plugin on a fake host with the global `maxAgents` and the projects `acme`, whose piece is `piece`, and `beta`, without
// one. `start` spawns a job of a project that runs until its `end`, which resolves once the job has ended.
async function load(t: TestContext, maxAgents: number, piece: unknown) {
	const options = { maxAgents };
	const fake = fakeHost({ name: "orchestration", options });
	const projects = [{ name: "acme", path: repository(), prefix: "AC", pieces: { orchestration: piece } }, { name: "beta", path: repository(), prefix: "BE", pieces: {} }];
	fake.provide("projects", () => projects);
	await fake.setup(orchestration(options));
	const { jobs } = fake.host;
	jobs.registerKind({ name: "review", readOnly: true, role: "worker" });
	const folder = join(dirname(fake.host.folder), "jobs");
	const gates: string[] = [];
	t.after(() => {
		for (const gate of gates) writeFileSync(gate, "");
		process.env.PATH = PATH;
	});
	const start = async (project: string, kind = "worker") => {
		const gate = join(temporaryFolder(), "release");
		gates.push(gate);
		process.env.PATH = `${dirname(fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] }))}${delimiter}${PATH}`;
		const { id } = await jobs.spawn({ task: "Go.", project, kind });
		const state = join(folder, id, "state");
		const end = async () => {
			writeFileSync(gate, "");
			await until(`${id} to end`, () => existsSync(state) && readFileSync(state, "utf8") === "ended");
		};
		return { id, end };
	};
	const records = () => (existsSync(folder) ? readdirSync(folder).filter((name) => !name.startsWith(".")).sort() : []);
	return { fake, jobs, start, records };
}

test("a spawn at the project's cap is refused before any record, naming the cap and that project's jobs alone; another project is held by the global one only", async (t) => {
	const { start, records } = await load(t, 4, { maxAgents: 2 });
	const [first, other, second] = [await start("acme"), await start("beta"), await start("acme")];
	await assert.rejects(start("acme"), {
		message: `refused by orchestration: maxAgents of project acme is 2 and 2 jobs of project acme are in a run: ${second.id}, ${first.id}; spawn again once one ends`,
	});
	assert.deepEqual(records(), [first.id, other.id, second.id].sort(), "no record of the refused spawn");
	const last = await start("beta");
	await assert.rejects(start("beta"), {
		message: `refused by orchestration: maxAgents is 4 and 4 jobs are in a run: ${last.id}, ${second.id}, ${other.id}, ${first.id}; spawn again once one ends`,
	});
});

test("the end of the project's job frees its slot at once; the end of another project's does not", async (t) => {
	const { start } = await load(t, 4, { maxAgents: 1 });
	const [mine, other] = [await start("acme"), await start("beta")];
	const refused = { message: `refused by orchestration: maxAgents of project acme is 1 and 1 job of project acme is in a run: ${mine.id}; spawn again once one ends` };
	await assert.rejects(start("acme"), refused);
	await other.end();
	await assert.rejects(start("acme"), refused);
	await mine.end();
	await start("acme");
});

test("a project's cap above the global one, or equal to it, leaves the global one to refuse", async (t) => {
	for (const maxAgents of [5, 1]) {
		const { start } = await load(t, 1, { maxAgents });
		const { id, end } = await start("acme");
		await assert.rejects(start("acme"), { message: `refused by orchestration: maxAgents is 1 and 1 job is in a run: ${id}; spawn again once one ends` });
		await end();
	}
});

test("two spawns at once with one slot of the project left: one starts, the other is refused naming it", async (t) => {
	const { start, records } = await load(t, 4, { maxAgents: 1 });
	const both = await Promise.allSettled([start("acme"), start("acme")]);
	const started = both.flatMap((each) => (each.status === "fulfilled" ? [each.value.id] : []));
	const refused = both.flatMap((each) => (each.status === "rejected" ? [String(each.reason)] : []));
	assert.deepEqual([started.length, refused], [1, [`Error: refused by orchestration: maxAgents of project acme is 1 and 1 job of project acme is in a run: ${started[0]}; spawn again once one ends`]]);
	assert.deepEqual(records(), started);
});

test("a review counts as a job of its project, and a continue is refused at the cap until a slot of the project frees", async (t) => {
	const { jobs, start } = await load(t, 4, { maxAgents: 1 });
	const worker = await start("acme");
	await worker.end();
	const review = await start("acme", "review");
	const refused = { message: `refused by orchestration: maxAgents of project acme is 1 and 1 job of project acme is in a run: ${review.id}; spawn again once one ends` };
	await assert.rejects(start("acme"), refused);
	await assert.rejects(start("acme", "review"), refused);
	await assert.rejects(jobs.continue(worker.id, "Go on."), refused);
	await review.end();
	assert.equal(await jobs.continue(worker.id, "Go on."), undefined);
});

test("a cap that is no whole number of at least 1 refuses the load, naming the project; so does a key or a chat of the wrong shape beside one", async (t) => {
	const values: readonly (readonly [unknown, string])[] = [[0, "0"], [-1, "-1"], [1.5, "1.5"], [Number.NaN, "NaN"], [Infinity, "Infinity"], ["2", '"2"'], [null, "null"], [true, "true"], [[2], "a list"]];
	for (const [maxAgents, got] of values)
		for (const piece of [{ maxAgents }, { chat: CHAT, maxAgents }])
			await assert.rejects(load(t, 3, piece), { message: `project acme: orchestration.project(...): maxAgents: expected a whole number of at least 1, got ${got}` });
	for (const piece of [{ maxAgents: 2, more: true }, { maxAgents: 2, chat: "telegram" }])
		await assert.rejects(load(t, 3, piece), {
			message: `project acme: orchestration.project(...): expected { chat: { plugin, instance?, place }, agents?: { <name>: { chat } }, maxAgents? }, each of a chat's a non-empty string, or { maxAgents } alone, got ${JSON.stringify(piece)}`,
		});
	await assert.rejects(load(t, 3, { maxAgents: 2, agents: {} }), { message: /^project acme: orchestration\.project\(\.\.\.\): agents needs chat beside it, / });
});

test("a cap alone gives the project no agent; beside a chat both hold", async (t) => {
	const alone = await load(t, 3, orchestration.project({ maxAgents: 1 }).orchestration);
	assert.deepEqual(alone.fake.collect("orchestration.chats"), [[]]);
	const both = await load(t, 3, orchestration.project({ chat: CHAT, maxAgents: 1 }).orchestration);
	assert.deepEqual(both.fake.collect("orchestration.chats"), [[{ project: "acme", ...CHAT }]]);
	await both.start("acme");
	await assert.rejects(both.start("acme"), { message: /^refused by orchestration: maxAgents of project acme is 1 / });
});
