import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import type { Plugin } from "@arthur/core/plugin";
import { fakeAgent, fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { delivery } from "@arthur/delivery";
import { orchestration } from "@arthur/orchestration";
import { resources } from "@arthur/resources";

// Delivery's hand-back (roadmap entry 55) with the plugins that refuse its continue (AR0883): resources at a ticket's cap and
// orchestration for its plan answer `refusal.lasting`, at `maxAgents` it does not; and one above the budget the owner approved,
// which orchestration refuses an agent alone (AR0914). A plugin's own tests never load another plugin; this one, outside every
// package, loads three.

const FOLDER = "spec/features/AC0001-shop";
const TICKET = `${FOLDER}/ticket.md`;

// The repository `acme` with AC0001; resources with a $5 cap and orchestration with one agent, on a host named for their
// refusals, and delivery on the same host under its own name, started as `arthur run` starts it; a worker whose review said
// FAIL, whose end is not told yet, and which cost `spent`. `tries` counts the spawns and continues asked for since.
async function load(t: TestContext, spent: string) {
	const ticketText = (goal: string) => `# AC0001 - Shop\n\n\`\`\`json\n{ "id": "AC0001" }\n\`\`\`\n\n## Goal\n\n${goal}`;
	const board = JSON.stringify([{ id: "AC0001", title: "Shop", status: "planned", path: TICKET, updated: "2026-01-01T00:00:00Z" }]);
	const root = gitRepository({ [TICKET]: ticketText("A change.\n"), "spec/build.json": board }, join(temporaryFolder(), "acme"));
	const ticket = (goal: string) => writeFileSync(join(root, TICKET), ticketText(goal));
	const git = (at: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-C", at, ...args], { encoding: "utf8" }).trim();
	const commit = (at: string, message: string) => (git(at, "add", "--all"), git(at, "commit", "--quiet", "-m", message));
	const saved = process.env.PATH;
	t.after(() => void (process.env.PATH = saved));
	const agent = (message: string) => void (process.env.PATH = [dirname(fakeAgent({ steps: [{ message }] })), saved].join(delimiter));
	const fake = fakeHost({ name: "others", root });
	fake.provide("projects", () => [{ name: "acme", path: root, prefix: "AC", pieces: {} }]);
	// Before the plugins' own checks, so a try they refuse is counted.
	let tries = 0;
	fake.beforeSpawn(() => void tries++);
	const own = delivery();
	const plugins: [Plugin, Readonly<Record<string, unknown>>, string][] = [[resources({}), { perFeature: { budgetUsd: 5 } }, "others"], [orchestration({}), { maxAgents: 1 }, "others"], [own, {}, "delivery"]];
	for (const [plugin, options, name] of plugins) await fake.setup({ setup: (host) => plugin.setup({ ...host, options, name }) });
	await own.start?.();
	const home = dirname(fake.host.folder);
	const file = (id: string, name: string) => join(home, "jobs", id, name);
	const over = (id: string) => until(`${id} to end`, () => existsSync(file(id, "state")) && readFileSync(file(id, "state"), "utf8") === "ended");
	agent("Done.");
	const worker = await fake.host.jobs.spawn({ task: `Ticket: ${TICKET}` });
	await over(worker.id);
	writeFileSync(join(worker.worktree, "shop.ts"), "export const shop = 1;\n");
	commit(worker.worktree, "shop");
	agent("Missing test.\n\nFAIL");
	const out: string[] = [];
	t.mock.method(console, "log", (text: string) => void out.push(text));
	t.mock.method(console, "error", () => {});
	await fake.commands.find((each) => each.name === "review")?.run({ args: [worker.id], project: undefined });
	t.mock.restoreAll();
	const review = out[0] ?? "";
	await over(review);
	writeFileSync(file(worker.id, "cost"), spent);
	const before = tries;
	const kept = () => existsSync(join(fake.host.folder, "hand-backs", `${worker.id}.json`));
	const told = () => fake.emitted.flatMap(({ name, data }) => (name === "coordinator-message" ? [data as { readonly text: string; readonly job?: string }] : []));
	const end = (id: string) => fake.emit("job-ended", { id, state: "ended" });
	return { root, home, jobs: fake.host.jobs, folder: fake.host.folder, worker, review, ticket, commit: (message: string) => commit(root, message), kept, told, end, over, tries: () => tries - before };
}

const refusal = (at: { readonly worker: { readonly id: string }; readonly review: string }, reason: string) =>
	`Delivery's hand-back of arthur/${at.worker.id} after FAIL ${at.review} stopped: refused by others: ${reason}. Hand it back yourself: arthur continue ${at.worker.id} '<the findings of ${at.review}>', then arthur review ${at.worker.id} once it ends.`;

test("the hand-back of a ticket at resources' money cap ends, and the worker's owner is told once", async (t) => {
	const at = await load(t, "6");
	at.end(at.review);
	await until("the owner told", () => at.told().length > 0);
	assert.deepEqual(at.told().map(({ text, job }) => [text, job]), [[refusal(at, 'AC0001: feature cap budgetUsd reached: $6.0000 of $5; raise "caps" in its ticket\'s JSON block, or perFeature.budgetUsd'), at.worker.id]]);
	assert.equal(at.kept(), false);
});

test("the hand-back kept at orchestration's maxAgents ends once a slot is free and its plan is what refuses, and the worker's owner is told once", async (t) => {
	const at = await load(t, "1");
	const other = join(at.home, "jobs", "2026-01-01-worker-0000000a");
	mkdirSync(other, { recursive: true });
	for (const [name, text] of Object.entries({ kind: "worker", project: "acme", state: "working" })) writeFileSync(join(other, name), text);
	at.ticket("A change.\n\n- Plan: yes\n");
	at.commit("a plan asked");
	at.end(at.review);
	await until("the hand-back kept", () => at.kept());
	// Tried at the review's end and at each of two more: once the third is asked, the first two were refused at maxAgents and said nothing.
	at.end("2026-01-01-worker-00000000");
	at.end("2026-01-01-worker-00000000");
	await until("a third try", () => at.tries() === 3);
	assert.deepEqual([at.kept(), at.told()], [true, []]);
	writeFileSync(join(other, "state"), "ended");
	at.end("2026-01-01-worker-0000000a");
	await until("the owner told", () => at.told().length > 0);
	assert.deepEqual(at.told().map(({ text }) => text), [refusal(at, `AC0001 says "- Plan: yes" and has no committed plan.md; plan it first: arthur spawn --kind plan 'Ticket: ${TICKET}', then the owner's ok`)]);
	assert.equal(at.kept(), false);
});

test("the hand-back raises its worker's budget above the one the owner approved for the ticket; an agent's own continue of it is refused (AR0914)", async (t) => {
	const at = await load(t, "1");
	const time = "2026-01-01T00:00:00+00:00";
	const log = [
		{ record: "ask", id: "AC-D1", time, project: "acme", kind: "plan", question: "Approve AC0001?", options: ["Approve"], ticket: "AC0001", budgetUsd: 2 },
		{ record: "answer", id: "AC-D1", time, decided: "Approved", picked: 1, words: "AC-D1 yes", message: 1 },
	];
	writeFileSync(join(at.root, "spec/decisions.jsonl"), log.map((each) => `${JSON.stringify(each)}\n`).join(""));
	const budget = () => readFileSync(join(at.home, "jobs", at.worker.id, "budget"), "utf8");
	assert.equal(budget(), "2");
	at.end(at.review);
	await until("the worker continued", () => at.kept() && readFileSync(join(at.folder, "hand-backs", `${at.worker.id}.json`), "utf8").includes('"continued"'));
	assert.equal(budget(), "3", "its cost and its budget again");
	await at.over(at.worker.id);
	assert.deepEqual(at.told(), []);
	process.env.ARTHUR_ORCHESTRATION_FOLDER = at.folder;
	t.after(() => void delete process.env.ARTHUR_ORCHESTRATION_FOLDER);
	await assert.rejects(at.jobs.continue(at.worker.id, "Go on."), /^Error: refused by others: the owner approved a budget of \$2 for AC0001, and an agent gives its worker at most that, not \$3: /);
});
