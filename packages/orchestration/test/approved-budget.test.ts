import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { takeLock } from "@arthur/core/lock";
import { fakeAgent, fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { orchestration } from "../src/orchestration.ts";
import { ownerSaid } from "./owner-said.ts";

// AR0914: the budget the owner approves with a ticket is kept with the question, and an agent's session starts or continues no worker above it.

const PATH = process.env.PATH ?? "";
const [CART, LOGO, NOTES] = ["spec/features/SH0001-cart/ticket.md", "spec/features/SH0002-logo/ticket.md", "spec/features/SH0001-cart/notes.md"];
const USAGE = "usage: arthur decision ask --kind <kind> --question <text> [--ticket <id>] [--budget <usd>] [--job <id>]";
const chat = (place: string) => ({ plugin: "telegram", place });
const above = (held: string, asked: string, { id = "SH0001", option = "Raise to $<total>" } = {}) =>
	`the owner approved a budget of $${held} for ${id}, and an agent gives its worker at most that, not $${asked}: --budget ${held}, or his recorded budget decision, its option 1 naming the new total: arthur decision ask --kind budget --ticket ${id} --question '<why>' --option '${option}' --option 'Not yet'`;
const refused = (...why: Parameters<typeof above>) => ({ message: `refused by orchestration: ${above(...why)}` });

// The plugin on a fake host with the project `shop`, its lead and its role agent `app`, two planned tickets, in the coordinator's session.
async function load(t: TestContext) {
	const board = [CART, LOGO].map((path, index) => ({ id: `SH000${index + 1}`, title: "Fix", status: "planned", path, updated: "2026-01-01T00:00:00.000Z" }));
	const root = gitRepository({ "spec/build.json": JSON.stringify(board), [CART]: "# Cart\n", [LOGO]: "# Logo\n", [NOTES]: "Notes\n" }, join(temporaryFolder(), "shop"));
	process.env.PATH = `${dirname(fakeAgent({ steps: [{ message: "Done." }] }))}${delimiter}${PATH}`;
	t.after(() => {
		process.env.PATH = PATH;
		delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
	});
	const fake = fakeHost({ name: "orchestration", root });
	fake.provide("projects", () => [{ name: "shop", path: root, prefix: "SH", pieces: { orchestration: { chat: chat("1"), agents: { app: { chat: chat("2") } } } } }]);
	await fake.setup(orchestration());
	const { jobs } = fake.host;
	const enter = (session = "") => void (process.env.ARTHUR_ORCHESTRATION_FOLDER = join(fake.host.folder, session));
	enter();
	const ended = () => until("no job in a run", () => jobs.running().length === 0);
	const spawn = async (budgetUsd?: number, task = `Ticket: ${CART}`) => {
		const job = await jobs.spawn({ task, budgetUsd, project: "shop" });
		await ended();
		return job;
	};
	const proceed = async (id: string, budgetUsd?: number) => {
		assert.equal(await jobs.continue(id, "Go on.", budgetUsd), undefined);
		await ended();
	};
	// `arthur <name> <args>`: its exit code and what it printed.
	const run = async (name: string, ...args: string[]): Promise<readonly [number, string]> => {
		const printed: string[] = [];
		for (const to of ["log", "error"] as const) t.mock.method(console, to, (text: string) => void printed.push(text));
		const code = await fake.commands.find((command) => command.name === name)?.run({ args, project: "shop" });
		t.mock.restoreAll();
		return [code ?? 0, printed.join("\n")];
	};
	const ask = async (...args: string[]) => {
		const [code, printed] = await run("decision", "ask", "--question", "Go on?", ...args);
		assert.equal(code, 0, printed);
		return printed;
	};
	let said = 0;
	const answer = async (id: string, ...pick: string[]) => {
		ownerSaid(fake.host.folder, ++said, `${id}: ok, go`);
		const [code, printed] = await run("decision", "answer", id, "--decided", "Go", ...pick, "ok, go");
		assert.equal(code, 0, printed);
	};
	// Without a budget it is asked as the owner's own terminal asks, which alone may (AR0930).
	const plan = async (budget?: string, ticket = "SH0001") => {
		const session = process.env.ARTHUR_ORCHESTRATION_FOLDER;
		if (budget === undefined) delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
		const id = await ask("--kind", "plan", "--ticket", ticket, ...(budget === undefined ? [] : ["--budget", budget]), "--option", "Approve", "--option", "Not yet");
		if (session !== undefined) process.env.ARTHUR_ORCHESTRATION_FOLDER = session;
		return id;
	};
	const raise = (option: string, ticket = "SH0001") => ask("--kind", "budget", "--ticket", ticket, "--option", option, "--option", "Not yet");
	const pick = async (id: string, option = "1") => answer(id, "--picked", option);
	const notices = () => fake.emitted.flatMap(({ name, data }) => (name === "notice" ? [(data as { readonly text: string }).text] : []));
	return { fake, jobs, enter, spawn, proceed, run, answer, plan, raise, pick, notices, log: join(root, "spec/decisions.jsonl") };
}

for (const [who, session] of [["the coordinator's", ""], ["a project agent's", "agents/shop"], ["a role agent's", "agents/shop+app"], ["a removed agent's", "agents/gone"]] as const)
	test(`from ${who} session a worker starts and goes on below and at the budget the owner approved, above it neither, before any record`, async (t) => {
		const { fake, jobs, enter, spawn, proceed, plan, pick } = await load(t);
		await pick(await plan("8.64"));
		enter(session);
		await assert.rejects(spawn(8.65), refused("8.64", "8.65"));
		await assert.rejects(spawn(0), refused("8.64", "0 (no limit)", { option: "No limit" }));
		assert.equal(existsSync(join(dirname(fake.host.folder), "jobs")) ? readdirSync(join(dirname(fake.host.folder), "jobs")).length : 0, 0);
		assert.equal((await spawn(8)).budgetUsd, 8);
		const { id, budgetUsd } = await spawn(8.64);
		assert.equal(budgetUsd, 8.64);
		await assert.rejects(jobs.continue(id, "Go on.", 8.65), refused("8.64", "8.65"));
		await assert.rejects(jobs.continue(id, "Go on.", 0), refused("8.64", "0 (no limit)", { option: "No limit" }));
		await proceed(id);
		await proceed(id, 8.64);
	});

test("from a terminal a worker starts and goes on above the approved budget; an agent's own continue keeps no budget above it", async (t) => {
	const { jobs, enter, spawn, proceed, plan, pick } = await load(t);
	await pick(await plan("8.64"));
	delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
	const { id } = await spawn(9);
	await proceed(id, 10);
	enter();
	await assert.rejects(jobs.continue(id, "Go on."), refused("8.64", "10"), "the budget its record holds");
	await proceed(id, 8);
});

test("arthur run starts no worker above the approved budget, which an agent's schedule entry would bring; it continues one above it, as delivery's hand-back does", async (t) => {
	const { fake, spawn, proceed, plan, pick } = await load(t);
	await pick(await plan("1.5"));
	delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
	const lock = takeLock(join(dirname(fake.host.folder), "run.pid"));
	assert.ok("release" in lock);
	t.after(lock.release);
	await assert.rejects(spawn(), refused("1.5", "2"), "the jobs' default budget, which an entry's worker gets");
	const { id } = await spawn(1.5);
	await proceed(id, 3);
});

test("with no budget the owner approved a worker starts at any: none recorded, as on a ticket approved before, asked and not answered, or answered with another option", async (t) => {
	const { spawn, plan, pick, answer, run } = await load(t);
	assert.equal((await spawn(50)).budgetUsd, 50, "no log");
	await pick(await plan());
	assert.equal((await spawn(50)).budgetUsd, 50, "approved with no budget");
	const asked = await plan("3");
	assert.equal((await spawn(50)).budgetUsd, 50, "not answered");
	await pick(asked, "2");
	assert.equal((await spawn(50)).budgetUsd, 50, "not yet");
	await answer(asked);
	assert.equal((await spawn(50)).budgetUsd, 50, "no option picked");
	assert.match((await run("decisions", asked))[1], /\nBudget of the ticket's worker: \$3\n/);
});

test("the budget holds for its own ticket, by whatever file of its folder, and for each ticket a task names; not for another kind, nor a free model", async (t) => {
	const { fake, jobs, spawn, plan, pick } = await load(t);
	jobs.registerKind({ name: "look", readOnly: true, role: "worker" });
	await pick(await plan("3"));
	assert.equal((await spawn(50, `Ticket: ${LOGO}`)).budgetUsd, 50, "another ticket");
	await pick(await plan("5", "SH0002"));
	const both = `Ticket: ${CART}\nTicket: ${LOGO}`;
	await assert.rejects(spawn(4, both), refused("3", "4"));
	await assert.rejects(spawn(6, both), { message: `refused by orchestration: ${above("3", "6")}; ${above("5", "6", { id: "SH0002" })}` });
	assert.equal((await spawn(3, both)).budgetUsd, 3);
	await assert.rejects(spawn(4, `Ticket: ${NOTES}`), refused("3", "4"), "a file beside ticket.md");
	const look = await jobs.spawn({ task: `Ticket: ${CART}`, kind: "look", project: "shop", budgetUsd: 4 });
	await until("the other kind to end", () => jobs.running().length === 0);
	assert.equal(look.budgetUsd, 4);
	fake.provide("models.pick", (list: readonly string[]) => ({ model: list[0], why: "using it", free: list[0] === "mac/qwen3" }));
	const free = await jobs.spawn({ task: `Ticket: ${CART}`, project: "shop", model: "mac/qwen3", budgetUsd: 4 });
	await until("the free worker to end", () => jobs.running().length === 0);
	assert.deepEqual([free.budgetUsd, free.free], [0, true]);
});

test("a path with .. in it is held to the budget of the ticket it leads to, and to that of the one it is written in (AR0930)", async (t) => {
	const { spawn, plan, pick } = await load(t);
	await pick(await plan("3"));
	const [cart, logo] = [dirname(CART), dirname(LOGO)];
	for (const path of [`./${logo}/../SH0001-cart/ticket.md`, `./${logo}/../SH0001-cart/notes.md`, `./${logo}/../../../${CART}`, `./${logo}/.././SH0001-cart//ticket.md`, `./${cart}/../SH0002-logo/ticket.md`]) {
		await assert.rejects(spawn(4, `Ticket: ${path}`), refused("3", "4"), path);
		assert.equal((await spawn(3, `Ticket: ${path}`)).budgetUsd, 3, path);
	}
	await assert.rejects(spawn(4, `Ticket: ${LOGO}\nTicket: ./spec/features//SH0001-cart/ticket.md`), refused("3", "4"), "a doubled slash, beside another ticket");
	assert.equal((await spawn(50, `Ticket: ./${logo}/../SH0002-logo/ticket.md`)).budgetUsd, 50, "a ticket with no recorded budget");
});

test("the owner's budget decision after his approval raises it to the total of its option 1, the last one counting; another ticket's, one not picked or taken back, and a lower one do not", async (t) => {
	const { jobs, spawn, plan, raise, pick, answer } = await load(t);
	const held = async (usd: number, why: string) => {
		await assert.rejects(spawn(usd + 0.01), refused(String(usd), String(usd + 0.01)), why);
		assert.equal((await spawn(usd)).budgetUsd, usd, why);
	};
	await pick(await raise("Raise to $20"));
	await pick(await plan("3"));
	await held(3, "a raise before the approval");
	await pick(await raise("Raise to $9", "SH0002"));
	await held(3, "another ticket's");
	const first = await raise("Raise from $3 to $6");
	await held(3, "not answered");
	await pick(first, "2");
	await held(3, "not yet");
	await pick(first);
	await held(6, "raised");
	const second = await raise("Raise to $8");
	const third = await raise("Raise to $7");
	await pick(third);
	await pick(second);
	await held(8, "the one answered last, not asked last");
	await answer(second);
	await held(7, "taken back");
	await pick(await raise("Raise to $2"));
	await held(3, "a lower one leaves the approved budget");
	const unlimited = (decision: string) => jobs.spawn({ task: `Ticket: ${CART}`, project: "shop", budgetUsd: 0, decision });
	const total = await raise("Raise to $5");
	await pick(total);
	await assert.rejects(unlimited(total), refused("5", "0 (no limit)", { option: "No limit" }), "his decision names a total, not no limit");
	const none = await raise("No limit");
	await pick(none);
	assert.equal((await spawn(50)).budgetUsd, 50, "no limit");
	assert.equal((await unlimited(none)).budgetUsd, 0, "no limit at all, with that decision");
	await until("the unlimited worker to end", () => jobs.running().length === 0);
	await pick(await plan("4"));
	await held(4, "approved again");
});

test("the budget approved last counts; one taken back leaves the one that stands, and the last of them when none does", async (t) => {
	const { spawn, plan, pick, answer } = await load(t);
	const held = (usd: string) => assert.rejects(spawn(50), refused(usd, "50"));
	const [first, second, third] = [await plan("3"), await plan("5"), await plan()];
	await pick(second);
	await held("5");
	await pick(first);
	await held("3");
	await pick(third);
	await held("3");
	await pick(first, "2");
	await held("5");
	await answer(second);
	await held("3");
});

for (const [who, session] of [["the coordinator's", ""], ["a project agent's", "agents/shop"], ["a role agent's", "agents/shop+app"], ["a removed agent's", "agents/gone"]] as const)
	test(`from ${who} session a plan question on a ticket without --budget is refused, nothing recorded; with it, or on no ticket, it is recorded (AR0930)`, async (t) => {
		const { enter, run, log } = await load(t);
		enter(session);
		const args = ["ask", "--kind", "plan", "--question", "Go on?", "--option", "Approve"];
		for (const ticket of ["SH0001", "sh0001"])
			assert.deepEqual(await run("decision", ...args, "--ticket", ticket), [1, "arthur decision ask: refused: a plan question on a ticket needs the budget of its worker: --budget <usd>, the 9 in 10 within figure arthur stats budget prints for the ticket's kind"], ticket);
		assert.equal(existsSync(log), false);
		assert.deepEqual(await run("decision", ...args, "--ticket", "SH0001", "--budget", "8.64"), [0, "SH-D1"]);
		const { ticket, budgetUsd } = JSON.parse(readFileSync(log, "utf8"));
		assert.deepEqual([ticket, budgetUsd], ["SH0001", 8.64]);
		assert.deepEqual(await run("decision", ...args), [0, "SH-D2"], "no ticket, which sets none planned");
		assert.deepEqual(await run("decision", "ask", "--kind", "question", "--question", "Go on?", "--ticket", "SH0001"), [0, "SH-D3"], "another kind");
	});

test("from the owner's own terminal a plan question on a ticket is recorded without --budget (AR0930)", async (t) => {
	const { run, log } = await load(t);
	delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
	assert.deepEqual(await run("decision", "ask", "--kind", "plan", "--ticket", "SH0001", "--question", "Go on?", "--option", "Approve"), [0, "SH-D1"]);
	const { ticket, budgetUsd } = JSON.parse(readFileSync(log, "utf8"));
	assert.deepEqual([ticket, budgetUsd], ["SH0001", undefined]);
});

test("--budget is an amount above 0 of a plan question's ticket, kept with the question and told to the owner when he answers", async (t) => {
	const { run, plan, pick, notices, log } = await load(t);
	const args = ["ask", "--kind", "plan", "--question", "Go on?", "--option", "Approve"];
	for (const budget of ["0", "-1", "$8", "8,64", "abc", "", "1e999"])
		assert.deepEqual(await run("decision", ...args, "--ticket", "SH0001", "--budget", budget), [1, "arthur decision ask: refused: --budget needs an amount in USD above 0, such as 8.64"], budget);
	assert.deepEqual(await run("decision", ...args, "--budget", "3"), [1, "arthur decision ask: refused: --budget is a ticket's: name it with --ticket <id>"]);
	for (const wrong of [["--kind", "budget", "--budget", "3"], ["--budget", "3"], ["--kind", "plan", "--budget"], ["--kind", "plan", "--budget", "3", "--budget", "4"]]) {
		const [code, printed] = await run("decision", "ask", "--question", "Go on?", "--ticket", "SH0001", "--option", "Approve", ...wrong);
		assert.deepEqual([code, printed.startsWith(USAGE)], [2, true], wrong.join(" "));
	}
	assert.equal(existsSync(log), false);
	const id = await plan("0.5");
	const { time, ...kept } = JSON.parse(readFileSync(log, "utf8"));
	assert.ok(time);
	assert.deepEqual(kept, { record: "ask", id, project: "shop", kind: "plan", question: "Go on?", options: ["Approve", "Not yet"], ticket: "SH0001", budgetUsd: 0.5 });
	await pick(id);
	assert.match(notices().at(-1) ?? "", /^Recorded as your decision SH-D1 \(plan of SH0001, lets through arthur ticket status SH0001 planned, its worker's budget up to \$0\.5\): Go; picked: option 1, "Approve"; /);
});

test("a log whose budget was broken by hand refuses an agent's worker, naming the line; a terminal's starts", async (t) => {
	const { spawn, log } = await load(t);
	for (const budgetUsd of [0, -1, "8", null]) {
		writeFileSync(log, `${JSON.stringify({ record: "ask", id: "SH-D1", time: "2026-01-01T00:00:00+00:00", project: "shop", kind: "plan", question: "Go on?", options: ["Approve"], ticket: "SH0001", budgetUsd })}\n`);
		await assert.rejects(spawn(1), /decisions\.jsonl line 1 is not a decision record \(budgetUsd not a number above 0\)/, String(budgetUsd));
	}
	delete process.env.ARTHUR_ORCHESTRATION_FOLDER;
	assert.equal((await spawn(1)).budgetUsd, 1);
});
