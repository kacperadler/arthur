import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { type AgentRun, fakeAgent, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { delivery } from "@arthur/delivery";
import { orchestration } from "@arthur/orchestration";

// AR0892: delivery's hand-back refused at a project's own `maxAgents` is tried again when a slot of that project frees. A
// plugin's own tests never load another plugin; this one, outside every package, loads delivery and orchestration together.

const FOLDER = "spec/features/AC0001-shop";
const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, encoding: "utf8" }).trim();

function repository(files: Readonly<Record<string, string>>): string {
	const root = temporaryFolder();
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	git(root, "init", "--quiet", "--initial-branch=main");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "--allow-empty", "-m", "first");
	return root;
}

test("a hand-back refused at its project's cap stays through another project's end, and starts when a job of its project ends", async (t) => {
	const board = [{ id: "AC0001", title: "Shop", status: "planned", path: `${FOLDER}/ticket.md`, updated: "2026-01-01T00:00:00Z" }];
	const acme = repository({ [`${FOLDER}/ticket.md`]: "# AC0001 - Shop\n", "spec/build.json": JSON.stringify(board) });
	const beta = repository({ "spec/build.json": "[]" });
	const options = { maxAgents: 5 };
	const fake = fakeHost({ name: "orchestration", options });
	fake.provide("projects", () => [{ name: "acme", path: acme, prefix: "AC", pieces: orchestration.project({ maxAgents: 1 }) }, { name: "beta", path: beta, prefix: "BE", pieces: {} }]);
	// Asked before orchestration's check, so it counts each try, a refused one too.
	const tries: string[] = [];
	fake.beforeSpawn(({ id }) => void (id !== undefined && tries.push(id)));
	await fake.setup(orchestration(options));
	const plugin = delivery();
	// One host carries both: delivery under its own name, as it tells its own refusals from another plugin's by it.
	await fake.setup({ setup: (host) => plugin.setup({ ...host, name: "delivery", options: {} }) });
	await plugin.start?.();
	const [path, gates] = [process.env.PATH, [] as string[]];
	t.after(async () => {
		for (const gate of gates) writeFileSync(gate, "");
		process.env.PATH = path;
		await plugin.stop?.();
	});
	const agent = (steps: AgentRun["steps"]) => void (process.env.PATH = `${dirname(fakeAgent({ steps }))}${delimiter}${path}`);
	const over = (id: string) => {
		const state = join(dirname(fake.host.folder), "jobs", id, "state");
		return until(`${id} to end`, () => existsSync(state) && readFileSync(state, "utf8") === "ended");
	};
	// A job of `project` that runs until its `end`, which delivers its `job-ended`.
	const hold = async (project: string) => {
		const gate = join(temporaryFolder(), "release");
		gates.push(gate);
		agent([{ waitFor: gate }, { message: "Done." }]);
		const { id } = await fake.host.jobs.spawn({ task: "Go.", project });
		return async () => {
			writeFileSync(gate, "");
			await over(id);
			fake.emit("job-ended", { id, state: "ended" });
		};
	};
	const step = (id: string) => {
		const file = join(fake.host.folder, "hand-backs", `${id}.json`);
		return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).step : undefined;
	};

	agent([{ message: "Done." }]);
	const worker = await fake.host.jobs.spawn({ task: `Ticket: ${FOLDER}/ticket.md`, project: "acme" });
	await over(worker.id);
	writeFileSync(join(worker.worktree, "shop.ts"), "export const shop = 1;\n");
	git(worker.worktree, "add", "--all");
	git(worker.worktree, "commit", "--quiet", "-m", "shop");
	agent([{ message: "Missing test.\n\nFAIL" }]);
	const out: string[] = [];
	t.mock.method(console, "log", (line: string) => void out.push(line));
	await fake.commands.find((each) => each.name === "review")?.run({ args: [worker.id], project: undefined });
	const review = out.at(-1) ?? "";
	await over(review);

	// The review's slot goes to another job of acme before arthur run hears the review's end.
	const [endAcme, endBeta] = [await hold("acme"), await hold("beta")];
	fake.emit("job-ended", { id: review, state: "ended" });
	await until("the continue refused", () => tries.length === 1);
	await endBeta();
	await until("the continue refused again", () => tries.length === 2);
	assert.equal(step(worker.id), "continue");
	agent([{ message: "Fixed." }]);
	await endAcme();
	await until("the worker continued", () => step(worker.id) === "continued");
	assert.deepEqual(tries, [worker.id, worker.id, worker.id]);
	await until("the continued run's end", () => fake.host.jobs.result(worker.id) === "Fixed.");
});
