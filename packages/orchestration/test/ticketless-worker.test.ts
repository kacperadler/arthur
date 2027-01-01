import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeAgent, fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { orchestration } from "../src/orchestration.ts";

// AR0913: an agent's session starts no worker on no ticket; the owner's own terminal does.

const PATH = process.env.PATH ?? "";
const [APPROVED, PLANNING] = ["spec/features/SH0001-cart/ticket.md", "spec/features/SH0002-logo/ticket.md"];
// Files of no ticket: outside the tickets' folder, straight in it, and in a folder whose id has 3 digits.
const LOOSE = ["README.md", "spec/features/SH0001-cart.md", "spec/features/SH001-x/ticket.md"];
const chat = (place: string) => ({ plugin: "telegram", place });
const refused = (named: string) => ({
	message: `refused by orchestration: an agent starts a worker only on an approved ticket, named on a line Ticket: spec/features/<id>-<slug>/ticket.md; its task names ${named}: make one with arthur ticket new '<title>', get it approved, then spawn on it`,
});

// The plugin on a fake host with the project `shop`, its lead and its role agent `app`; every job's agent ends at once.
async function load(t: TestContext) {
	const board = [APPROVED, PLANNING].map((path, index) => ({ id: `SH000${index + 1}`, title: "Fix", status: index === 0 ? "planned" : "planning", path, updated: "2026-01-01T00:00:00.000Z" }));
	const files = Object.fromEntries([APPROVED, PLANNING, ...LOOSE].map((path) => [path, "# Text\n"]));
	const root = gitRepository({ "spec/build.json": JSON.stringify(board), ...files }, join(temporaryFolder(), "shop"));
	process.env.PATH = `${dirname(fakeAgent({ steps: [{ message: "Done." }] }))}${delimiter}${PATH}`;
	t.after(() => {
		process.env.PATH = PATH;
		delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
	});
	const fake = fakeHost({ name: "orchestration", root });
	fake.provide("projects", () => [{ name: "shop", path: root, prefix: "SH", pieces: { orchestration: { chat: chat("1"), agents: { app: { chat: chat("2") } } } } }]);
	await fake.setup(orchestration());
	const { jobs } = fake.host;
	jobs.registerKind({ name: "look", readOnly: true, role: "worker" });
	// The records and worktrees there are.
	const made = () => [join(dirname(fake.host.folder), "jobs"), join(dirname(root), ".arthur-worktrees")].flatMap((folder) => (existsSync(folder) ? readdirSync(folder) : []));
	const ended = () => until("no job in a run", () => jobs.running().length === 0);
	// The kind of a job started, its run over.
	const run = async (task: string, kind?: string) => {
		const job = await jobs.spawn({ task, kind, project: "shop" });
		await ended();
		return job.kind;
	};
	return { jobs, folder: fake.host.folder, made, ended, run };
}

for (const [who, session] of [["the coordinator's", ""], ["a project agent's", "agents/shop"], ["a role agent's", "agents/shop+app"], ["a removed agent's", "agents/gone"]] as const)
	test(`from ${who} session a worker on no ticket is refused before any worktree or record; on a ticket it starts, as does another kind, and a continue goes on`, async (t) => {
		const { jobs, folder, made, ended, run } = await load(t);
		const enter = () => void (process.env.ARTHUR_ORCHESTRATION_FOLDER = join(folder, session));
		enter();
		await assert.rejects(run("Fix the cart."), refused("none"));
		await assert.rejects(run("Fix the cart.", "worker"), refused("none"), "the kind named");
		for (const path of LOOSE) await assert.rejects(run(`Ticket: ${path}`), refused(path));
		await assert.rejects(run(LOOSE.map((path) => `Ticket: ${path}`).join("\n")), refused(LOOSE.join(", ")));
		await assert.rejects(run(`Ticket: ${PLANNING}`), { message: /^refused by core: SH0002 is planning, / }, "a ticket not approved is the core's to refuse");
		await assert.rejects(run(`Ticket: ${dirname(APPROVED)}/../../../README.md`), { message: /: no such file at HEAD / }, "a path that climbs out of a ticket's folder");
		assert.deepEqual(made(), []);
		assert.equal(await run(`Ticket: README.md\nTicket: ${APPROVED}`), "worker", "a ticket beside another file");
		assert.equal(await run("Look around.", "look"), "look");
		delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
		const { id } = await jobs.spawn({ task: "Fix the logo.", project: "shop" });
		await ended();
		enter();
		assert.equal(await jobs.continue(id, "Go on."), undefined, "a continue of a worker on no ticket");
		await ended();
	});

test("from a terminal a worker on no ticket starts, the variable unset or empty", async (t) => {
	const { run } = await load(t);
	assert.equal(await run("Fix the cart."), "worker");
	process.env.ARTHUR_ORCHESTRATION_FOLDER = "";
	assert.equal(await run("Ticket: README.md"), "worker");
});
