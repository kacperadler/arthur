import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fakeAgent, type FakeHost, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import type { Tool } from "../src/mcp-server.ts";
import { readTools } from "../src/read-tools.ts";
import { call } from "./client.ts";

// The five read tools against the fake host, the test providing `projects` and orchestration's `decision.entries`: the projects
// acme (prefix AC) and shop (SH), each a real repository, acme with a worktree beside it as T3 Code makes one.

const SECRET = "s3cr3t-value-1";
const WORDS = "go ahead, my friend";

type Box = { readonly fake: FakeHost; readonly root: string; readonly acme: string; readonly shop: string; readonly worktree: string; readonly tools: (from?: string, given?: string) => Tool[]; readonly ask: (name: string, values?: object) => Promise<string> };

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, stdio: "ignore" });
const board = (path: string, tickets: readonly object[]) => {
	mkdirSync(join(path, "spec"), { recursive: true });
	writeFileSync(join(path, "spec", "build.json"), JSON.stringify(tickets));
};
const entry = (id: string, title: string, status: string) => ({ id, title, status, path: `spec/features/${id}-x/ticket.md`, updated: "2026-10-01T00:00:00Z" });

function ticket(path: string, id: string, text: string): void {
	mkdirSync(join(path, "spec", "features", `${id}-x`), { recursive: true });
	writeFileSync(join(path, "spec", "features", `${id}-x`, "ticket.md"), text);
}

function box(entries: unknown = []): Box {
	const root = temporaryFolder();
	const [acme, shop, worktree] = [join(root, "acme"), join(root, "shop"), join(root, "t3-1a2b")];
	for (const path of [acme, shop]) {
		mkdirSync(path);
		git(path, "init", "--quiet", "--initial-branch=main");
		git(path, "commit", "--quiet", "--allow-empty", "--message", "one");
	}
	git(acme, "worktree", "add", "--quiet", "-b", "t3/x", worktree);
	board(acme, [entry("AC0001", "First", "planning"), entry("AC0002", "Gone", "dropped")]);
	ticket(acme, "AC0001", "# AC0001 - First\n\n## Goal\n\n- Kind: feat\n");
	board(shop, [entry("SH0001", "Till", "planned")]);
	const fake = fakeHost({ name: "t3code", env: { ARTHUR_X_TOKEN: SECRET } });
	fake.provide("projects", () => [{ name: "acme", path: acme, prefix: "AC" }, { name: "shop", path: shop, prefix: "SH" }]);
	fake.provide("decision.entries", ({ project }: { project: string }) => {
		if (typeof entries === "function") return entries(project);
		return project === "acme" ? entries : [];
	});
	const tools = (from = worktree, given?: string) => readTools(fake.host, from, given);
	return { fake, root, acme, shop, worktree, tools, ask: (name, values = {}) => call(tools(), name, values, fake.host.secrets) };
}

// A job's record in the fake host's home.
function job(fake: FakeHost, id: string, files: Readonly<Record<string, string>>): void {
	const folder = join(dirname(fake.host.folder), "jobs", id);
	mkdirSync(folder, { recursive: true });
	for (const [name, text] of Object.entries({ kind: "worker", project: "acme", state: "ended", cost: "0", budget: "2", ...files })) writeFileSync(join(folder, name), text);
}

test("the tools are exactly board, ticket, jobs, job_log and decisions, each with exactly its arguments, and each of them described", () => {
	const tools = box().tools();
	for (const { name, description, takes } of tools) for (const text of [description, ...Object.values(takes).map((each) => each.description)]) assert.match(text, /^\S.*\S$/, name);
	assert.deepEqual(tools.map(({ name, takes, needs }) => [name, Object.keys(takes), needs]), [
		["board", ["project", "all"], undefined],
		["ticket", ["id"], ["id"]],
		["jobs", ["project", "state"], undefined],
		["job_log", ["id", "lines"], ["id"]],
		["decisions", ["project"], undefined],
	]);
});

test("board: a line per open ticket, every one with all, of the project asked, else of the repository the folder is a worktree of", async () => {
	const { ask } = box();
	const open = "AC0001 planning    feat     First";
	assert.equal(await ask("board"), `${open}\n+ 1 dropped: the full board is /board all`);
	assert.equal(await ask("board", { all: false }), `${open}\n+ 1 dropped: the full board is /board all`);
	assert.equal(await ask("board", { all: true }), `${open}\nAC0002 dropped     -        Gone`);
	assert.equal(await ask("board", { project: "shop" }), "SH0001 planned     -        Till");
});

test("without project a tool takes the folder's: a worktree, a folder inside, the project itself; --project's before it; none or two refuse, naming the projects", async () => {
	const { fake, root, acme, shop, worktree, tools } = box();
	const first = async (from?: string, given?: string, values = {}) => (await call(tools(from, given), "jobs", values)).split("\n")[0];
	mkdirSync(join(worktree, "src"));
	for (const from of [worktree, join(worktree, "src"), acme]) assert.equal(await first(from), "no jobs of project acme");
	assert.equal(await first(shop), "no jobs of project shop");
	assert.equal(await first(worktree, "shop"), "no jobs of project shop");
	assert.equal(await first(worktree, "shop", { project: "acme" }), "no jobs of project acme");
	const refusal = (from: string, what = "no project", names = "acme, shop") => `refused: ${from} belongs to the repository of ${what}: give project, one of ${names}`;
	git(root, "init", "--quiet", "other");
	for (const from of [root, join(root, "gone"), join(root, "other")]) for (const name of ["board", "jobs", "decisions"]) assert.equal(await call(tools(from), name), refusal(from));
	// A third project in acme's repository, and one whose folder is not there.
	const more = fakeHost({ name: "t3code" });
	more.provide("projects", () => [{ name: "acme", path: acme, prefix: "AC" }, { name: "docs", path: acme, prefix: "DO" }, { name: "gone", path: join(root, "gone"), prefix: "GO" }]);
	assert.equal(await call(readTools(more.host, worktree, undefined), "board"), refusal(worktree, "2 projects", "acme, docs, gone"));
	assert.equal(await call(readTools(more.host, join(root, "nope"), undefined), "board"), refusal(join(root, "nope"), "no project", "acme, docs, gone"));
	assert.ok(fake.calls.every((each) => each.name !== "decision.entries"), "a refused project is asked of no plugin");
});

test("an unknown project, given or from --project, a ticket on no board and an unknown job are refused by name", async () => {
	const { fake, tools, ask } = box();
	for (const name of ["board", "jobs", "decisions"]) {
		assert.equal(await ask(name, { project: "blog" }), "refused: unknown project blog; projects: acme, shop");
		assert.equal(await call(tools(undefined, "blog"), name), "refused: unknown project blog; projects: acme, shop");
	}
	for (const id of ["AC0009", "ZZ0001", "nope"]) assert.equal(await ask("ticket", { id }), `refused: ${id}: on no project's board; projects: acme (AC), shop (SH)`);
	assert.equal(await ask("job_log", { id: "0a1b2c3d" }), `refused: 0a1b2c3d: no such job in ${join(dirname(fake.host.folder), "jobs")}`);
});

test("without a project list every tool but job_log says so", async () => {
	const fake = fakeHost({ name: "t3code" });
	job(fake, "2026-10-16-worker-0000000a", { log: "> Done.\n" });
	const tools = readTools(fake.host, temporaryFolder(), undefined);
	for (const [name, values] of [["board", {}], ["ticket", { id: "AC0001" }], ["jobs", {}], ["decisions", {}]] as const) assert.match(await call(tools, name, values), /^refused: no project list: /, name);
	assert.equal(await call(tools, "job_log", { id: "0000000a" }), "> Done.");
});

test("a board file broken by hand is an error that names it and stays as it is; the other tools and projects still answer", async () => {
	const { fake, acme, ask } = box();
	job(fake, "2026-10-16-worker-0000000a", { log: "> Done.\n" });
	const file = join(acme, "spec", "build.json");
	for (const text of ["[{", '[{"id":"AC0001","title":"First","status":"planning","path":"../../../etc/passwd","updated":"2026-10-01T00:00:00Z"}]']) {
		writeFileSync(file, text);
		for (const [name, values] of [["board", {}], ["board", { all: true }], ["ticket", { id: "AC0001" }]] as const) {
			const said = await ask(name, values);
			assert.ok(said.startsWith(`refused: ${file}: `), said);
		}
		assert.equal(readFileSync(file, "utf8"), text);
		assert.equal(await ask("jobs"), "- worker ended $0.00/$2.00 0000000a");
		assert.equal(await ask("job_log", { id: "0000000a" }), "> Done.");
		assert.equal(await ask("decisions"), "no open decisions of project acme");
		assert.equal(await ask("board", { project: "shop" }), "SH0001 planned     -        Till");
		assert.match(await ask("ticket", { id: "SH0001" }), /^refused: ENOENT: .*SH0001-x\/ticket\.md'$/, "a ticket.md that is gone");
	}
	rmSync(file);
	assert.equal(await ask("board"), "the board is empty");
});

test("ticket: its status and ticket.md, by its id in any case, without what is quoted under its Decisions", async () => {
	const { acme, ask } = box();
	const head = '# AC0001 - First\n\n## Goal\n\nPrint "hello".\n\n- Kind: feat\n';
	const shown = async (decisions: string) => {
		ticket(acme, "AC0001", `${head}\n${decisions}`);
		const said = await ask("ticket", { id: "ac0001" });
		assert.ok(said.startsWith(`AC0001 planning\n${head}`), said);
		return said.slice(`AC0001 planning\n${head}\n`.length);
	};
	const left = "[quoted words left out]";
	assert.equal(await shown(""), "", "without the section every word stays");
	assert.equal(await shown(`## Decisions\n\n- 2026-10-01: Budget $5; the owner: "${WORDS}" (AC-D1)\n- 2026-10-02: Source: F1 of AC0002\n`), `## Decisions\n\n- 2026-10-01: Budget $5; the owner: ${left} (AC-D1)\n- 2026-10-02: Source: F1 of AC0002\n`);
	// The forms a quote may take: quotes in it, cut long, other marks, over two lines, never closed, in a section after it.
	for (const [quote, rest] of [
		[`"yes, "${WORDS}" it is" (AC-D1)`, `${left} (AC-D1)`],
		[`"${WORDS}…" (AC-D1, cut: arthur decisions AC-D1 prints it whole)`, `${left} (AC-D1, cut: arthur decisions AC-D1 prints it whole)`],
		[`“${WORDS}” (AC-D1)`, `${left} (AC-D1)`],
		[`„${WORDS}” (AC-D1)`, `${left} (AC-D1)`],
		[`„${WORDS}“ (AC-D1)`, `${left} (AC-D1)`],
		[`"yes\n  ${WORDS}\n\n  and go" (AC-D1)`, `${left} (AC-D1)`],
		[`"${WORDS}`, left],
		[`„${WORDS}\n${WORDS}`, left],
	]) assert.equal(await shown(`## Decisions\n\n- 2026-10-01: Yes; the owner: ${quote}\n- 2026-10-02: Next\n\n## Notes\n\n* He said "${WORDS}".\n* Then "${WORDS}" too.\n`), `## Decisions\n\n- 2026-10-01: Yes; the owner: ${rest}\n- 2026-10-02: Next\n\n## Notes\n\n* He said ${left}.\n* Then ${left} too.\n`);
	for (const heading of ["### Decisions", "##\tdecisions ", "## Decisions\r"]) assert.equal(await shown(`${heading}\n- Yes: "${WORDS}"\n`), `${heading}\n- Yes: ${left}\n`);
});

test("jobs: a line per job of the project, the ended ones last, with its reason; state keeps those in it", async () => {
	const { fake, ask } = box();
	const task = "Ticket: spec/features/AC0001-x/ticket.md\nThe secret task.";
	job(fake, "2026-10-16-worker-0000000a", { state: "working", task, cost: "5.2610", budget: "9.69", prompt: "The secret prompt." });
	job(fake, "2026-10-17-review-0000000b", { kind: "review", reason: "finished", cost: "" });
	job(fake, "2026-10-18-worker-0000000c", { state: "blocked", reason: "user: may I drop it?" });
	job(fake, "2026-10-18-worker-0000000d", { project: "shop", state: "working" });
	const [working, ended, blocked] = ["AC0001 worker working $5.26/$9.69 0000000a", "- review ended $0.00/$2.00 0000000b finished", "- worker blocked $0.00/$2.00 0000000c user: may I drop it?"];
	const all = (await ask("jobs")).split("\n");
	assert.deepEqual([all.toSorted(), all.at(-1)], [[working, ended, blocked].toSorted(), ended]);
	assert.equal(await ask("jobs", { state: "working" }), working);
	assert.equal(await ask("jobs", { state: "idle" }), "no idle jobs of project acme");
	assert.equal(await ask("jobs", { state: "gone" }), 'refused: jobs: state: expected blocked, working, idle, ended, got "gone"');
	assert.equal(await ask("jobs", { project: "shop" }), "- worker working $0.00/$2.00 0000000d");
});

test("job_log: the last 20 lines, or as many as asked up to 100, by the full or the short id", async () => {
	const { fake, ask } = box();
	const id = "2026-10-16-worker-0000000a";
	const lines = Array.from({ length: 130 }, (_, at) => `bash step ${at}`);
	job(fake, id, { log: `${lines.join("\n")}\n` });
	assert.equal(await ask("job_log", { id }), lines.slice(-20).join("\n"));
	for (const count of [1, 100]) assert.equal(await ask("job_log", { id: "0000000a", lines: count }), lines.slice(-count).join("\n"));
	for (const count of [0, 101]) assert.equal(await ask("job_log", { id, lines: count }), `refused: job_log: lines: expected a whole number from 1 to 100, got ${count}`);
	job(fake, "2026-10-16-worker-0000000b", {});
	assert.equal(await ask("job_log", { id: "0000000b" }), "0000000b: nothing in its log yet");
});

test("job_log leaves out a continue, its whole instruction in the agent's arguments, and each steer, then counts the lines", async () => {
	const { fake, ask } = box();
	const at = (second: number, note: string) => `[arthur 2026-10-16T10:00:${String(second).padStart(2, "0")}.000Z] ${note}`;
	const log = [
		at(1, "agent: omp -p --mode json @/home/a/task"),
		at(1, "sandbox: the agent writes only in /w"),
		"bash npm test",
		at(2, `steered 0001: ${WORDS}`),
		`half a line of stderr${at(3, `steered 0002: ${WORDS}`)}`,
		"> Done.",
		at(4, `undelivered steer 0003: ${WORDS}`),
		at(4, "ended: finished"),
		at(5, `arthur continue: ${WORDS}`),
		at(6, `agent: omp --continue -- ${WORDS}`),
		`> ${WORDS}`,
		`bash ${WORDS}`,
		"",
		// The instruction quotes this log, its own first start among it.
		at(1, "sandbox: the agent writes only in /w"),
		WORDS,
		at(1, "agent: omp -p"),
		WORDS,
		at(6, "sandbox: the agent writes only in /w"),
		"> Going on.",
		"bash npm run check",
	];
	const shown = [at(1, "sandbox: the agent writes only in /w"), "bash npm test", "> Done.", at(4, "ended: finished"), at(6, "sandbox: the agent writes only in /w"), "> Going on.", "bash npm run check"];
	job(fake, "2026-10-16-worker-0000000a", { log: `${log.join("\n")}\n` });
	assert.equal(await ask("job_log", { id: "0000000a" }), shown.join("\n"));
	for (const lines of [3, 4, 5, 6]) assert.equal(await ask("job_log", { id: "0000000a", lines }), shown.slice(-lines).join("\n"), "a cut inside the instruction shows none of it");
});

// The log of a real job, so a change of what the core writes into one fails here: what the plugin leaves out is told by its notes.
test("job_log of a real job shows its work, and no word of its steers, delivered or not, nor of its continue", async () => {
	const { fake, ask, root } = box();
	const [before, last] = [join(root, "before"), join(root, "last")];
	const path = process.env.PATH;
	process.env.PATH = `${dirname(fakeAgent({ steps: [{ waitFor: before }, { tool: "bash", args: { command: "npm test" } }, { waitFor: last }, { message: "Done." }] }))}${delimiter}${path}`;
	try {
		const { id } = await fake.host.jobs.spawn({ task: "Go.", project: "acme" });
		const record = join(dirname(fake.host.folder), "jobs", id);
		const log = () => readFileSync(join(record, "log"), "utf8");
		const ended = (runs: number) => until(`run ${runs} to end`, () => fake.host.jobs.list()[0]?.state === "ended" && log().split("] ended: finished").length === runs + 1);
		const steer = (name: string) => {
			mkdirSync(join(record, "steer", "inbox"), { recursive: true });
			writeFileSync(join(record, "steer", "inbox", name), `${WORDS} ${name}\n`);
		};
		steer("0001");
		writeFileSync(before, "");
		await until("the steer's delivery", () => log().includes(`: ${WORDS} 0001`));
		steer("0002");
		writeFileSync(last, "");
		await ended(1);
		assert.equal(await fake.host.jobs.continue(id, `${WORDS} 1\n\n> ${WORDS} 2\nbash ${WORDS} 3`), undefined);
		await ended(2);
		for (const at of ["0001", "0002", "1", "2", "3"]) assert.ok(log().includes(`${WORDS} ${at}`), `the log holds ${at}`);
		const said = await ask("job_log", { id, lines: 100 });
		assert.ok(!said.includes(WORDS), said);
		assert.deepEqual(said.split("\n").filter((line) => !line.startsWith("[arthur ")), ["bash npm test", "> Done.", "bash npm test", "> Done."]);
		assert.match(said, /\] ended: finished$/);
	} finally {
		process.env.PATH = path;
	}
});

test("decisions: a line per open question, no answered or closed one and no answer's words; a broken log is refused, the other tools go on", async () => {
	const ask0 = (id: string, more: object = {}) => ({ record: "ask", id, time: "2026-10-16T10:00:00+02:00", project: "acme", kind: "question", question: "Which\n  port?", options: [], ...more });
	const { ask } = box([
		ask0("AC-D1", { kind: "merge", ticket: "AC0001", question: "Merge it?", options: ["Merge", "Not yet"] }),
		ask0("AC-D2"),
		{ record: "answer", id: "AC-D2", time: "2026-10-16T11:00:00+02:00", decided: "8080", words: WORDS },
		ask0("AC-D3"),
		{ record: "close", id: "AC-D3", time: "2026-10-16T11:00:00+02:00", reason: "job ended" },
		ask0("AC-D4", { job: "2026-10-16-worker-0000000a" }),
	]);
	assert.equal(await ask("decisions"), "AC-D1 merge AC0001: Merge it? 1. Merge 2. Not yet\nAC-D4 question: Which port?");
	assert.equal(await ask("decisions", { project: "shop" }), "no open decisions of project shop");
	const broken = box(() => { throw new Error("spec/decisions.jsonl line 3 is not a decision record"); });
	assert.equal(await broken.ask("decisions"), "refused: spec/decisions.jsonl line 3 is not a decision record");
	assert.match(await broken.ask("board"), /^AC0001 /);
});

test("a secret value, the owner's quoted words and a continue's, planted in the data, are in no answer", async () => {
	const { fake, acme, ask } = box([{ record: "ask", id: "AC-D1", kind: "question", question: `Is ${SECRET} right?`, options: [SECRET] }, { record: "ask", id: "AC-D2", kind: "question", question: "Go?", options: [] }, { record: "answer", id: "AC-D2", decided: WORDS, words: WORDS }]);
	board(acme, [entry("AC0001", `First ${SECRET}`, "planning")]);
	ticket(acme, "AC0001", `# AC0001\n\nThe key ${SECRET}.\n\n## Decisions\n\n- 2026-10-01: Yes; the owner: "${WORDS}" (AC-D2)\n`);
	const id = "2026-10-16-worker-0000000a";
	job(fake, id, { state: "blocked", reason: `user: is ${SECRET} right?`, log: `bash echo ${SECRET}\n[arthur 2026-10-16T10:00:00.000Z] arthur continue: ${WORDS}\n[arthur 2026-10-16T10:00:00.000Z] agent: omp -- ${WORDS}\n${WORDS}\n[arthur 2026-10-16T10:00:01.000Z] ended: finished\n`, task: WORDS, prompt: WORDS, continue: WORDS });
	for (const [name, values] of [["board", {}], ["board", { all: true }], ["ticket", { id: "AC0001" }], ["jobs", {}], ["job_log", { id }], ["decisions", {}]] as const) {
		const said = await ask(name, values);
		assert.ok(said.includes("[hidden]"), `${name} holds the place of the secret: ${said}`);
		for (const planted of [SECRET, WORDS]) assert.ok(!said.includes(planted), `${name}: ${said}`);
	}
});
