import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { type AgentRun, fakeAgent, fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { type OrchestrationOptions, orchestration } from "../src/orchestration.ts";

// A worker's thinking level by its ticket (AR0911): `roles.worker.thinkingByKind`, `- Plan: yes`, `- Effort: high` and `--thinking`.

const PATH = process.env.PATH ?? "";
type Worker = NonNullable<NonNullable<OrchestrationOptions["roles"]>[string]>;

// The repository `acme` whose tickets AC0001, AC0002, ... hold `goals` under their Goal, in order, the plugin set up on the fake
// host with `worker` as `roles.worker`, and `omp` the fake agent.
async function load(t: TestContext, worker: Worker | undefined, goals: readonly string[], run: AgentRun = { steps: [{ message: "Done." }] }) {
	const tickets = goals.map((goal, index) => ((id) => ({ id, path: `spec/features/${id}-t/ticket.md`, goal }))(`AC${String(index + 1).padStart(4, "0")}`));
	const files = {
		...Object.fromEntries(tickets.map(({ id, path, goal }) => [path, `# ${id}\n\n## Description\n\n- Kind: security\n- Effort: high\n\n## Goal\n\nA change.\n\n${goal}\n\n## Decisions\n\n- Effort: high\n`])),
		"spec/features/AC0001-t/notes.md": "- Kind: docs\n",
		"spec/build.json": JSON.stringify(tickets.map(({ id, path }) => ({ id, title: id, status: "planned", path, updated: "2026-01-01T00:00:00Z" }))),
	};
	const root = gitRepository(files, join(temporaryFolder(), "acme"));
	process.env.PATH = `${dirname(fakeAgent(run))}${delimiter}${PATH}`;
	t.after(() => {
		process.env.PATH = PATH;
	});
	const options: OrchestrationOptions = { maxAgents: 50, ...(worker && { roles: { worker } }) };
	const fake = fakeHost({ name: "orchestration", root, options });
	fake.provide("projects", () => [{ name: "acme", path: root, prefix: "AC" }]);
	await fake.setup(orchestration(options));
	const home = dirname(fake.host.folder);
	const task = (...numbers: readonly number[]) => numbers.map((number) => `Ticket: ${tickets[number - 1]?.path}`).join("\n");
	// The level the core would start a worker on these tickets at, asked as a spawn asks it.
	const level = (...numbers: readonly number[]) => fake.collect<{ readonly thinking?: string }>("roles.model", "worker", { project: "acme", tickets: numbers.map((number) => tickets[number - 1]?.path) })[0]?.thinking;
	return { fake, jobs: fake.host.jobs, home, task, level };
}

test("a worker's level: thinkingByKind by the ticket's kind, else thinking; the job record names it, and --thinking wins", async (t) => {
	const goals = ["- Kind: docs", "- Kind: feat", "No kind.", "- Kind: security", "- Kind: docs\n- Effort: high"];
	const { jobs, home, task } = await load(t, { thinking: "medium", thinkingByKind: { docs: "low" } }, goals);
	const started = async (text: string, thinking?: string) => {
		const job = await jobs.spawn({ task: text, thinking });
		await until("its end", () => jobs.list().find((each) => each.id === job.id)?.state === "ended");
		const recorded = readFileSync(join(home, "jobs", job.id, "thinking"), "utf8");
		assert.equal(jobs.list().find((each) => each.id === job.id)?.thinking, recorded, "host.jobs.list() gives the record's level");
		return recorded;
	};
	assert.equal(await started(task(1)), "low");
	assert.equal(await started(task(2)), "medium", "a kind thinkingByKind leaves out");
	assert.equal(await started(task(3)), "medium", "a ticket without a kind");
	assert.equal(await started("No ticket."), "medium", "a task without a ticket");
	assert.equal(await started(task(4)), "high");
	assert.equal(await started(task(5)), "high", "whatever the kind");
	assert.equal(await started(task(4), "minimal"), "minimal", "--thinking wins over security");
	assert.equal(await started(task(5), "minimal"), "minimal", "--thinking wins over the Effort line");
});

test("security, - Plan: yes and - Effort: high get at least high, a higher level of the config kept; auto counts as lower", async (t) => {
	const goals = ["- Kind: security", "- Kind: docs\n- Plan: yes", "- Kind: docs\n- Effort: high ", "- Kind: docs", "- Kind: feat\r\n- Effort: high\r"];
	const levels = async (worker?: Worker) => {
		const { level } = await load(t, worker, goals);
		return goals.map((_, index) => level(index + 1));
	};
	assert.deepEqual(await levels(), ["high", "high", "high", undefined, "high"], "no roles option at all");
	assert.deepEqual(await levels({ thinking: "medium" }), ["high", "high", "high", "medium", "high"]);
	assert.deepEqual(await levels({ thinking: "max" }), ["max", "max", "max", "max", "max"]);
	assert.deepEqual(await levels({ thinking: "auto" }), ["high", "high", "high", "auto", "high"]);
	assert.deepEqual(await levels({ thinking: "max", thinkingByKind: { security: "xhigh", docs: "low" } }), ["xhigh", "high", "high", "low", "max"]);
	assert.deepEqual(await levels({ thinking: "low", thinkingByKind: { docs: "xhigh", feat: undefined } }), ["high", "xhigh", "xhigh", "xhigh", "high"]);
});

test("a task of several tickets gets the highest of their levels, in either order; a file beside ticket.md counts as its ticket", async (t) => {
	const { level, fake } = await load(t, { thinking: "medium", thinkingByKind: { docs: "low", chore: "auto" } }, ["- Kind: security", "- Kind: docs", "- Kind: feat", "- Kind: chore"]);
	assert.deepEqual([level(2, 1), level(1, 2), level(2, 3), level(3, 2), level(4, 2)], ["high", "high", "medium", "medium", "low"]);
	const ask = (role: string, project: string, path: string) => fake.collect<{ readonly thinking?: string }>("roles.model", role, { project, tickets: [path] })[0]?.thinking;
	assert.equal(ask("worker", "acme", "spec/features/AC0001-t/notes.md"), "high", "the kind is ticket.md's, not the named file's");
	assert.equal(ask("worker", "acme", "README.md"), "medium", "a file of no ticket");
	assert.equal(ask("worker", "acme", "spec/features/AC0009-gone/ticket.md"), "medium", "no ticket.md at HEAD");
	assert.equal(ask("worker", "other", "spec/features/AC0001-t/ticket.md"), "medium", "a project not in the list");
	assert.equal(ask("reviewer", "acme", "spec/features/AC0001-t/ticket.md"), undefined, "a worker's levels only");
});

test("roles.model without a ticket gives the worker's own level and its levels by kind, security's in it; another role's has none", async (t) => {
	const worker = async (options?: Worker) => (await load(t, options, [])).fake.collect("roles.model", "worker")[0];
	assert.deepEqual(await worker({ thinking: "medium", thinkingByKind: { docs: "low" } }), { model: undefined, thinking: "medium", quick: undefined, thinkingByKind: { docs: "low", security: "high" } });
	assert.deepEqual(await worker(), { model: undefined, thinking: undefined, quick: undefined, thinkingByKind: { security: "high" } });
	const { fake } = await load(t, { thinking: "medium" }, []);
	assert.deepEqual(fake.collect("roles.model", "reviewer"), [{ model: undefined, thinking: undefined, quick: undefined }]);
	const unset = { docs: "low", feat: undefined };
	assert.deepEqual(await worker({ thinkingByKind: unset }), { model: undefined, thinking: undefined, quick: undefined, thinkingByKind: { docs: "low", security: "high" } }, "a kind set to undefined is one left out");
	// The project list is asked only for a ticket, so a list that cannot be read stops no spawn without one.
	fake.provide("projects", () => {
		throw new Error("no list");
	});
	assert.equal(fake.collect<{ readonly thinking?: string }>("roles.model", "worker", { project: "acme", tickets: [] })[0]?.thinking, "medium");
});

test("a line under the Goal that opens with Effort and is not exactly - Effort: high refuses the worker, whatever its spelling; prose and a quote do not", async (t) => {
	const bullets = ["* Effort: high", "• Effort: high", "1. Effort: high", "- [ ] Effort: high", "  - Effort: high", "Effort: high", "`- Effort: high`"];
	const wrong = [...bullets, "- Effort: High", "- effort: high", "- EFFORT: HIGH", "- **Effort**: high", "- **Effort:** high", "- Effort:high", "- Effort : high", "- Effort = medium", "- Effort high", "- Effort: medium", "- Effort: high for the payments", "- Effort:"];
	// A bullet whose first word is Effort, whatever follows it; the first five are the spellings the review of AR0911 found.
	const worded = ["- _Effort_: high", "- __Effort__: high", "- Effort level: high", "- Effort (money): high", "- Effort is high", "- Effort", "- ***EFFORT*** level: high", "- ~~Effort~~ is high", "- [x] Effort: high", "- [ ] Effort is high"];
	wrong.push(...worded, ...["*", "+", "•", "–", "—", "1.", "2)", "  -", "-\t"].map((bullet) => `${bullet} Effort is high`), "_Effort_: high", "__Effort__ high", "Effort: medium", "Effort = medium");
	const fine = ["No Effort line here.", "Effort is small, the highest risk is the date.", "**Effort** is small.", "We judged the effort: small.", "- We judged the effort: small.", "> - Effort: low", "> - Effort is low", "- > Effort is low", "- Efforts: none"];
	const { fake, jobs, home, task } = await load(t, { thinking: "medium" }, [...wrong, ...fine, "- Effort: high\n- Effort: low"].map((line) => `- Kind: feat\n${line}`));
	const reason = (number: number, line: string) => `AC${String(number).padStart(4, "0")}: its Goal line "${line.trim()}" is not "- Effort: high", the one accepted form`;
	for (const [index, line] of wrong.entries()) await assert.rejects(jobs.spawn({ task: task(index + 1) }), { message: `refused by orchestration: ${reason(index + 1, line)}` }, line);
	const both = wrong.length + fine.length + 1;
	await assert.rejects(jobs.spawn({ task: task(both) }), { message: `refused by orchestration: ${reason(both, "- Effort: low")}` }, "beside the accepted line too");
	await assert.rejects(jobs.spawn({ task: task(1), thinking: "high" }), { message: `refused by orchestration: ${reason(1, "* Effort: high")}` }, "--thinking does not make the line right");
	assert.equal(fake.call("refusal.lasting", reason(1, "* Effort: high")), true, "no wait lifts it");
	assert.deepEqual(existsSync(join(home, "jobs")) ? readdirSync(join(home, "jobs")).filter((name) => !name.startsWith(".")) : [], [], "no record");
	for (const [index, line] of fine.entries()) assert.equal((await jobs.spawn({ task: task(wrong.length + index + 1) })).thinking, "medium", `${line}: and the Effort lines outside the Goal are neither read nor refused`);
});
