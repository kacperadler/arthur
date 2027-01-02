import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { type AgentRun, fakeAgent, fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { orchestration } from "../src/orchestration.ts";
import { ownerSaid } from "./owner-said.ts";

const PATH = process.env.PATH ?? "";
const FOLDER = "spec/features/AC0001-big";
const TICKET = `${FOLDER}/ticket.md`;
const PLAN = `${FOLDER}/plan.md`;
// The worker's rule (packages/core/roles/worker.md), word for word: omp ends a bash call at 300 s when it names no timeout (AR0566).
const TIMEOUT_RULE = "\n- Run each check (the project's tests, its type check) in one bash call with a `timeout` of 1800 seconds: a call ends at its timeout, 300 seconds when it names none, and a check it kills gives no result. A suite that needs longer gets up to 3600.\n";

const ticketText = (decisions = "") =>
	`# AC0001 - Big\n\n\`\`\`json\n{ "id": "AC0001", "requires": { "os": "macos" } }\n\`\`\`\n\n## Goal\n\nA big change.\n\n- Kind: feature\n- Plan: yes\n\n## Decisions\n\n${decisions}`;

// The repository `acme` (prefix AC) with ticket AC0001 (`- Plan: yes`, planned) and AC0002 (no plan line), the plugin set up
// on the fake host with its project list, and `omp` the fake agent that plays `run`.
async function load(t: TestContext, run: AgentRun = { steps: [{ message: "## Approach\nSmall.\n" }] }, options = {}) {
	const small = "spec/features/AC0002-small/ticket.md";
	const entry = (id: string, path: string) => ({ id, title: id, status: "planned", path, updated: "2026-01-01T00:00:00Z" });
	const files = { [TICKET]: ticketText(), [small]: "# AC0002\n\n## Goal\n\n- Kind: bug\n", "spec/build.json": JSON.stringify([entry("AC0001", TICKET), entry("AC0002", small)]) };
	const root = gitRepository(files, join(temporaryFolder(), "acme"));
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: root, encoding: "utf8" }).trim();
	const commit = (message: string) => {
		git("add", "--all");
		git("commit", "--quiet", "-m", message);
		return git("rev-parse", "--short", "HEAD");
	};
	process.env.PATH = `${dirname(fakeAgent(run))}${delimiter}${PATH}`;
	t.after(() => {
		process.env.PATH = PATH;
	});
	const fake = fakeHost({ name: "orchestration", root, options });
	fake.provide("projects", () => [{ name: "acme", path: root, prefix: "AC" }]);
	await fake.setup(orchestration(options));
	const home = dirname(fake.host.folder);
	const ended = async (id: string) => {
		await until(`${id} to end`, () => readState(home, id) === "ended");
	};
	// `arthur decision <args>` as the coordinator runs it, an answer with the owner's own message holding its words and id (AR0664, AR0677); its first line.
	let said = 0;
	const decision = async (...args: string[]) => {
		const printed: string[] = [];
		t.mock.method(console, "log", (text: string) => void printed.push(text));
		t.mock.method(console, "error", (text: string) => void printed.push(text));
		if (args[0] === "answer") ownerSaid(fake.host.folder, ++said, `${args[1]}: ${args.at(-1)}`);
		const code = await fake.commands.find((command) => command.name === "decision")?.run({ args, project: undefined });
		t.mock.restoreAll();
		assert.equal(code ?? 0, 0, printed.join("\n"));
		return printed.join("\n").split("\n")[0] ?? "";
	};
	// The owner's approval of plan.md at `commit`, asked as a `kind` question of `ticket` and answered in his own words, `pick` the flags of his pick; its id.
	const approve = async (commit: string, kind = "plan", ticket = "AC0001", pick = ["--picked", "1"]) => {
		const id = await decision("ask", "--kind", kind, "--ticket", ticket, "--question", `Approve the plan of ${ticket}?`, "--option", "Approve", "--option", "Not yet");
		await decision("answer", id, "--decided", `Plan approved by the owner: plan.md at ${commit}`, ...pick, "ok, go");
		return id;
	};
	return { root, fake, jobs: fake.host.jobs, git, commit, ended, home, decision, approve };
}

const readState = (home: string, id: string) => (existsSync(join(home, "jobs", id, "state")) ? readFileSync(join(home, "jobs", id, "state"), "utf8") : "");
// The prompt a plan or plan review job got carries the worker's timeout rule, and no wait on proc://, which the job sandbox refuses.
const checkPrompt = (home: string, id: string) => {
	const prompt = readFileSync(join(home, "jobs", id, "prompt"), "utf8");
	assert.ok(prompt.includes(TIMEOUT_RULE), "the worker's timeout rule");
	assert.doesNotMatch(prompt, /proc:\/\/|sleep 30/, "no wait on proc://, which the job sandbox refuses");
};

test("a plan or plan review without one ticket.md on a Ticket: line, or of a ticket not on the board, is refused before any record", async (t) => {
	const { jobs, home, root, commit } = await load(t);
	const refused = "refused by orchestration: a plan job names its one ticket on a line Ticket: spec/features/<id>-<slug>/ticket.md; its task names";
	await assert.rejects(jobs.spawn({ task: "Plan the big one.", kind: "plan" }), { message: `${refused} none` });
	writeFileSync(join(root, FOLDER, "notes.md"), "notes\n");
	await assert.rejects(jobs.spawn({ task: `Ticket: ${TICKET}\nTicket: spec/features/AC0002-small/ticket.md`, kind: "plan" }), { message: `${refused} ${TICKET}, spec/features/AC0002-small/ticket.md` });
	mkdirSync(join(root, "spec/features/AC0009-gone"));
	writeFileSync(join(root, "spec/features/AC0009-gone/ticket.md"), "# AC0009\n");
	commit("a note, and a ticket the board does not hold");
	await assert.rejects(jobs.spawn({ task: `Ticket: ${FOLDER}/notes.md`, kind: "plan" }), { message: `${refused} ${FOLDER}/notes.md` });
	await assert.rejects(jobs.spawn({ task: "Ticket: spec/features/AC0009-gone/ticket.md", kind: "plan" }), { message: "refused by orchestration: AC0009 is not on the board" });
	await assert.rejects(jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan-review" }), {
		message: "refused by orchestration: AC0001 has no committed plan.md to review; file its plan first (arthur ticket file AC0001 <plan job>) and commit it",
	});
	assert.equal(existsSync(join(home, "jobs")) ? readdirSync(join(home, "jobs")).length : 0, 0);
});

test("a plan files as plan.md with its header; planned again it replaces it, one plan.md, the old one in Git history", async (t) => {
	const { jobs, root, ended, commit, git, home } = await load(t);
	const first = await jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan" });
	assert.equal(first.budgetUsd, 5, "plan.budgetUsd left out is 5");
	checkPrompt(home, first.id);
	await ended(first.id);
	assert.equal(jobs.file("AC0001", first.id), PLAN);
	assert.equal(readFileSync(join(root, PLAN), "utf8"), `# AC0001 - Plan\n\n- Job: ${first.id}\n- Planned at: ${first.base}\n\n## Approach\nSmall.`);
	assert.throws(() => jobs.file("AC0002", first.id), { message: `${first.id}'s task names AC0001 of project acme, not AC0002` });
	commit("plan");
	const second = await jobs.spawn({ task: `Ticket: ${TICKET}\nSmaller, please.`, kind: "plan" });
	await ended(second.id);
	assert.equal(jobs.file("AC0001", second.id.slice(-8)), PLAN, "the short id names the job");
	commit("plan again");
	assert.deepEqual(readdirSync(join(root, FOLDER)).sort(), ["plan.md", "ticket.md"]);
	assert.match(readFileSync(join(root, PLAN), "utf8"), new RegExp(`- Job: ${second.id}\n`));
	assert.equal(git("log", "--format=%s", "--", PLAN), "plan again\nplan");
});

test("the plan budget option sets the plan job's budget", async (t) => {
	const { jobs } = await load(t, undefined, { plan: { budgetUsd: 7.5 } });
	assert.equal((await jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan" })).budgetUsd, 7.5);
});

test("filing a failed plan job is refused and writes nothing; so is a worker, and a ticket not on the board", async (t) => {
	const { jobs, root, ended } = await load(t, { steps: [{ message: "half a plan" }], exitCode: 1 });
	const failed = await jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan" });
	await ended(failed.id);
	assert.throws(() => jobs.file("AC0001", failed.id), { message: `${failed.id} ended ended (failed: the agent exited 1), not finished: its result is unfinished and is never filed; prune it` });
	assert.equal(existsSync(join(root, PLAN)), false);
	const worker = await jobs.spawn({ task: "Ticket: spec/features/AC0002-small/ticket.md" });
	await ended(worker.id);
	assert.throws(() => jobs.file("AC0002", worker.id), { message: `${worker.id} is a worker job, and no plugin files that kind` });
	assert.throws(() => jobs.file("AC0042", failed.id), { message: "AC0042 is not on the board" });
});

test("a board entry whose path leaves the project is refused, and the plan is written nowhere (AR0484)", async (t) => {
	const { jobs, root, ended } = await load(t);
	const plan = await jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan" });
	await ended(plan.id);
	const board = join(root, "spec/build.json");
	const path = "spec/features/../../../outside/ticket.md";
	writeFileSync(board, readFileSync(board, "utf8").replace(`"path":"${TICKET}"`, `"path":"${path}"`));
	mkdirSync(join(root, "../outside"));
	assert.throws(() => jobs.file("AC0001", plan.id), { message: new RegExp(`\\[0\\]\\.path: expected spec/features/AC0001-<slug>/ticket\\.md, a slug of a-z, 0-9 and -, got "spec/features/\\.\\./\\.\\./\\.\\./outside/ticket\\.md"`) });
	assert.deepEqual(readdirSync(join(root, "../outside")), [], "nothing written outside the project");
	assert.equal(existsSync(join(root, PLAN)), false);
});

test("a plan still in a run is refused", async (t) => {
	const gate = join(temporaryFolder(), "gate");
	const { jobs } = await load(t, { steps: [{ waitFor: gate }, { message: "plan" }] });
	const running = await jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan" });
	t.after(() => writeFileSync(gate, ""));
	assert.throws(() => jobs.file("AC0001", running.id), { message: new RegExp(`^${running.id} is in a run \\((working|idle)\\); file it once it has ended$`) });
});

test("plan reviews number on from the highest one, record the verdict, and a job is never filed twice", async (t) => {
	const { jobs, root, ended, commit, home } = await load(t, { steps: [{ message: "The plan holds.\n\nPASS\n" }] });
	writeFileSync(join(root, PLAN), "# plan\n");
	writeFileSync(join(root, FOLDER, "plan-review-1.md"), "one\n");
	writeFileSync(join(root, FOLDER, "plan-review-3.md"), "three\n");
	commit("plan and two reviews");
	const review = await jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan-review" });
	checkPrompt(home, review.id);
	await ended(review.id);
	assert.equal(jobs.file("AC0001", review.id), `${FOLDER}/plan-review-4.md`);
	assert.equal(
		readFileSync(join(root, FOLDER, "plan-review-4.md"), "utf8"),
		`# AC0001 - Plan review 4\n\n- Job: ${review.id}\n- Plan reviewed: ${PLAN} at ${review.base}\n- Verdict: PASS\n\nThe plan holds.\n\nPASS`,
	);
	assert.throws(() => jobs.file("AC0001", review.id), { message: `${review.id} is already filed as ${FOLDER}/plan-review-4.md` });
	assert.equal(readFileSync(join(root, FOLDER, "plan-review-3.md"), "utf8"), "three\n");
});

test("a plan review without a bare verdict on its last line is resumed once, then ends failed: no verdict, and is never filed", async (t) => {
	const { jobs, root, ended, commit, home } = await load(t, { steps: [{ message: "Looks fine.\n**PASS**" }] });
	writeFileSync(join(root, PLAN), "# plan\n");
	commit("plan");
	const review = await jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan-review" });
	await ended(review.id);
	const reason = "failed: no verdict: the last line of its final message is not PASS or FAIL alone";
	assert.equal(readFileSync(join(home, "jobs", review.id, "reason"), "utf8"), reason);
	assert.match(readFileSync(join(home, "jobs", review.id, "log"), "utf8"), new RegExp(`\\] resume: ${reason}; the run resumes once\\n`));
	assert.throws(() => jobs.file("AC0001", review.id), { message: `${review.id} ended ended (${reason}), not finished: its result is unfinished and is never filed; prune it` });
	assert.deepEqual(readdirSync(join(root, FOLDER)).sort(), ["plan.md", "ticket.md"]);
});

test("a worker on a Plan: yes ticket needs its plan.md committed, approved by the owner for this plan.md, and on its Plan: line", async (t) => {
	const { jobs, root, commit, approve } = await load(t);
	const task = `Ticket: ${TICKET}\nPlan: ${PLAN}`;
	await assert.rejects(jobs.spawn({ task }), {
		message: `refused by orchestration: AC0001 says "- Plan: yes" and has no committed plan.md; plan it first: arthur spawn --kind plan 'Ticket: ${TICKET}', then the owner's ok`,
	});
	writeFileSync(join(root, PLAN), "# plan one\n");
	const filed = commit("plan one");
	const unapproved = /^refused by orchestration: AC0001: its plan\.md at HEAD is not one the owner approved: /;
	await assert.rejects(jobs.spawn({ task }), { message: unapproved });
	await approve(filed);
	commit("approved");
	await assert.rejects(jobs.spawn({ task: `Ticket: ${TICKET}` }), { message: `refused by orchestration: AC0001: the task needs the line Plan: ${PLAN}, so the worker follows the approved plan` });
	const worker = await jobs.spawn({ task });
	assert.equal(worker.kind, "worker");
	// Planned again after the approval: the approval names the earlier plan.md, so the next worker waits for a new one.
	writeFileSync(join(root, PLAN), "# plan two\n");
	commit("plan two");
	await assert.rejects(jobs.spawn({ task }), { message: unapproved });
});

test("a worker's continue refused for its plan is one no wait lifts, as refusal.lasting answers delivery's hand-back: a plan.md changed since the approval, or a Plan line its task lacks; at maxAgents it is none", async (t) => {
	const { jobs, fake, root, commit, approve, ended, home } = await load(t, undefined, { maxAgents: 1 });
	const lasting = async (id: string, refusal: RegExp) => {
		const reason = await jobs.continue(id, "Fix the findings.").then(() => "", (error: Error) => error.message);
		assert.match(reason, refusal);
		return fake.collect("refusal.lasting", reason.replace(/^refused by orchestration: /, ""));
	};
	writeFileSync(join(root, PLAN), "# plan one\n");
	await approve(commit("plan one"));
	commit("approved");
	const worker = await jobs.spawn({ task: `Ticket: ${TICKET}\nPlan: ${PLAN}` });
	await ended(worker.id);
	assert.deepEqual(fake.collect("refusal.lasting", "its plan"), [false], "nothing refused yet");
	const running = join(home, "jobs", "2026-01-01-worker-0000000a");
	mkdirSync(running, { recursive: true });
	for (const [name, text] of Object.entries({ kind: "worker", project: "acme", state: "working" })) writeFileSync(join(running, name), text);
	assert.deepEqual(await lasting(worker.id, /^refused by orchestration: maxAgents is 1 and 1 job is in a run/), [false]);
	writeFileSync(join(running, "state"), "ended");
	writeFileSync(join(root, PLAN), "# plan two\n");
	commit("plan two");
	assert.deepEqual(await lasting(worker.id, /^refused by orchestration: AC0001: its plan\.md at HEAD is not one the owner approved: /), [true]);
	writeFileSync(join(root, PLAN), "# plan one\n");
	commit("plan one again");
	writeFileSync(join(home, "jobs", worker.id, "task"), `Ticket: ${TICKET}`);
	assert.deepEqual(await lasting(worker.id, /^refused by orchestration: AC0001: the task needs the line Plan: /), [true]);
});

test("a plan approval counts only as the owner's own answer, in his message, to a plan question of the ticket picking option 1 and approving that commit: a line by hand, or naming another decision, is refused (AR0665, AR0688)", async (t) => {
	const { jobs, root, commit, approve, decision } = await load(t);
	const task = `Ticket: ${TICKET}\nPlan: ${PLAN}`;
	writeFileSync(join(root, PLAN), "# plan one\n");
	const filed = commit("plan one");
	const question = await approve(filed, "question");
	const other = await approve(filed, "plan", "AC0002");
	const stale = await approve("0000000");
	// AR0688: the decided line approves, but his pick does not: none, or option 2.
	const [unpicked, second] = [await approve(filed, "plan", "AC0001", []), await approve(filed, "plan", "AC0001", ["--picked", "2"])];
	const unproved = await decision("ask", "--kind", "plan", "--ticket", "AC0001", "--question", "Approve the plan of AC0001?", "--option", "Approve");
	const log = join(root, "spec/decisions.jsonl");
	// An answer as one recorded before AR0664 holds it: no owner's message behind it.
	writeFileSync(log, `${readFileSync(log, "utf8")}${JSON.stringify({ record: "answer", id: unproved, time: "2026-01-02T00:00:00+00:00", decided: `Plan approved by the owner: plan.md at ${filed}`, words: "ok" })}\n`);
	const proved = await approve(filed);
	const line = (id?: string) => `- 2026-01-01: Plan approved by the owner: plan.md at ${filed}; the owner: "ok"${id === undefined ? "" : ` (${id})`}\n`;
	const refused = (ids: string) =>
		`refused by orchestration: AC0001: the approval of its plan.md (${ids}) is no plan decision of AC0001 in the decision log that the owner answered in his own message, picking option 1 and approving that commit; ask him: arthur decision ask --kind plan --ticket AC0001 --budget <usd>`;
	for (const [decisions, ids] of [
		[line(), "no decision id"],
		[line("AC-D99"), "AC-D99"],
		[line(question), question],
		[line(other), other],
		[line(stale), stale],
		[line(unproved), unproved],
		[line(unpicked), unpicked],
		[line(second), second],
		[`${line(question)}${line(unproved)}`, `${question}, ${unproved}`],
	]) {
		writeFileSync(join(root, TICKET), ticketText(decisions));
		commit(`approved by ${ids}`);
		await assert.rejects(jobs.spawn({ task }), { message: refused(ids ?? "") }, ids);
	}
	// The line of a long answer, its words cut (decision-log.ts), names its decision too; a line of another decision is no approval.
	writeFileSync(join(root, TICKET), ticketText(`- 2026-01-01: Split from AC0002; the owner: "yes" (AC-D1)\n${line(question)}- 2026-01-01: Plan approved by the owner: plan.md at ${filed}; the owner: "ok…" (${proved}, cut: arthur decisions ${proved} prints it whole)\n`));
	commit("approved");
	assert.equal((await jobs.spawn({ task })).kind, "worker", "one proved approval among them");
	// The owner's later answer counts: the plan to be done again, his approval is gone.
	await decision("answer", proved, "--decided", "Plan the ticket again: smaller", "smaller please");
	writeFileSync(join(root, TICKET), ticketText(line(proved)));
	commit("answered again");
	await assert.rejects(jobs.spawn({ task }), { message: refused(proved) });
	// His later answer's pick counts, not his first: option 2 under the approval's words refuses; option 1 again starts the worker.
	await decision("answer", proved, "--decided", `Plan approved by the owner: plan.md at ${filed}`, "--picked", "2", "not yet");
	await assert.rejects(jobs.spawn({ task }), { message: refused(proved) });
	await decision("answer", proved, "--decided", `Plan approved by the owner: plan.md at ${filed}`, "--picked", "1", "ok, go now");
	assert.equal((await jobs.spawn({ task })).kind, "worker");
});

test("the plan guard reads only the Goal: a Plan: yes line elsewhere, a ticket without it, and other kinds are not checked", async (t) => {
	const { jobs, root, commit } = await load(t);
	writeFileSync(join(root, TICKET), "# AC0001\n\n## Goal\n\n- Kind: feature\n\n## Description\n\n- Plan: yes\n");
	commit("plan line outside the goal");
	assert.equal((await jobs.spawn({ task: `Ticket: ${TICKET}` })).kind, "worker");
	assert.equal((await jobs.spawn({ task: "Ticket: spec/features/AC0002-small/ticket.md" })).kind, "worker");
	assert.equal((await jobs.spawn({ task: "No ticket at all." })).kind, "worker");
});

test("a Plan line under the Goal that is not exactly - Plan: yes is refused, whatever its spelling, case or language", async (t) => {
	const { jobs, root, commit } = await load(t);
	const lines = ["- Plan: tak", "- Plan: Yes", "- Plan: no", "- Plan:", "- plan: yes", "* Plan: yes", "+ Plan: yes", "– Plan: yes", "1. Plan: yes", "2) Plan: yes"];
	for (const line of [...lines, "- **Plan**: yes", "  -  Plan : yes"]) {
		writeFileSync(join(root, TICKET), ticketText().replace("- Plan: yes", line));
		commit(line);
		await assert.rejects(jobs.spawn({ task: `Ticket: ${TICKET}\nPlan: ${PLAN}` }), {
			message: `refused by orchestration: AC0001: its Goal line "${line.trim()}" is not "- Plan: yes", the one accepted form`,
		});
	}
	// A second Plan line beside the accepted one still refuses; a ticket without a Plan line under its Goal is unchanged.
	writeFileSync(join(root, TICKET), ticketText().replace("- Plan: yes", "- Plan: yes \n- Plan: tak"));
	commit("both");
	await assert.rejects(jobs.spawn({ task: `Ticket: ${TICKET}` }), { message: /AC0001: its Goal line "- Plan: tak" is not/ });
	writeFileSync(join(root, TICKET), ticketText().replace("- Plan: yes\n", "- Planning: later\n"));
	commit("no plan line");
	assert.equal((await jobs.spawn({ task: `Ticket: ${TICKET}` })).kind, "worker");
});

test("a worker or a continue on a pre-approved ticket needs a budget above 0 and at most the recorded one; a line written by hand, whatever it says, raises nothing (AR0726)", async (t) => {
	const { jobs, fake, root, commit, ended } = await load(t);
	const small = "spec/features/AC0002-small/ticket.md";
	const task = `Ticket: ${small}`;
	const decisions = "## Decisions\n\n- 2026-01-01: Source: F1 of AC0001\n- 2026-01-02: Pre-approved by policy: bug from F1 of AC0001, 1 Scope file, budget $1.5 of the $3 cap\n";
	writeFileSync(join(root, small), `# AC0002\n\n## Goal\n\n- Kind: bug\n\n${decisions}`);
	commit("pre-approved");
	const over = (got: string) => ({ message: `refused by orchestration: AC0002 is pre-approved by policy; its worker gets at most $1.5, above 0, not $${got}: --budget 1.5, or the owner's recorded and committed budget decision, its option 1 naming the new total: arthur decision ask --kind budget --ticket AC0002 --question '<why>' --option 'Raise to $<total>' --option 'Not yet'` });
	await assert.rejects(jobs.spawn({ task }), over("2"), "the jobs' default budget");
	await assert.rejects(jobs.spawn({ task: "Ticket: ./spec/features/x/../AC0002-small/ticket.md" }), over("2"), "a path with .. that leads to it (AR0930)");
	await assert.rejects(jobs.spawn({ task, budgetUsd: 1.51 }), over("1.51"));
	await assert.rejects(jobs.spawn({ task, budgetUsd: 0 }), over("0 (no limit)"));
	assert.equal((await jobs.spawn({ task, budgetUsd: 1 })).budgetUsd, 1, "$1 is below the recorded budget");
	const worker = await jobs.spawn({ task, budgetUsd: 1.5 });
	await ended(worker.id);
	await assert.rejects(fake.host.jobs.continue(worker.id, "Go on.", 10), over("10"));
	for (const line of ["The owner approved this at $10.", 'Raise it to $10; the owner: "AC-D1 yes" (AC-D1)']) {
		writeFileSync(join(root, small), `# AC0002\n\n## Goal\n\n- Kind: bug\n\n${decisions}- 2026-01-03: ${line}\n`);
		commit("by hand");
		await assert.rejects(jobs.spawn({ task, budgetUsd: 10 }), over("10"), line);
	}
});

// Ticket AC0002 pre-approved with $1.5, and the owner's answers to `budget` questions, each of which writes its line under the ticket's Decisions.
async function preApproved(t: TestContext) {
	const loaded = await load(t);
	const { root, fake, commit, decision } = loaded;
	const small = "spec/features/AC0002-small/ticket.md";
	const file = join(root, small);
	const record = "- 2026-01-02: Pre-approved by policy: bug from F1 of AC0001, 1 Scope file, budget $1.5 of the $3 cap";
	const write = (...lines: string[]) => {
		writeFileSync(file, `# AC0002\n\n## Goal\n\n- Kind: bug\n\n## Decisions\n\n${lines.join("\n")}\n`);
		commit("decisions");
	};
	write(record);
	const ask = (option: string, kind = "budget", ticket = "AC0002") => decision("ask", "--kind", kind, "--ticket", ticket, "--question", "More money, from $1.5 to $99?", "--option", option, "--option", "Not yet");
	// Its line, as the command wrote it, committed.
	const answer = async (id: string, pick = ["--picked", "1"], ticket = small) => {
		await decision("answer", id, "--decided", "Go on with it", ...pick, "ok, go");
		commit(`answer to ${id}`);
		return readFileSync(join(root, ticket), "utf8").trimEnd().split("\n").at(-1) ?? "";
	};
	const held = () => fake.collect("ticket.preApproved", { project: "acme", tickets: [small] })[0];
	return { ...loaded, task: `Ticket: ${small}`, record, write, ask, answer, held };
}

test("the owner's budget answer picking option 1 lifts a pre-approved ticket's cap up to the total it names, for a spawn and a continue, whatever --decided says (AR0726)", async (t) => {
	const { jobs, fake, task, ended, ask, answer, held, decision, commit } = await preApproved(t);
	const worker = await jobs.spawn({ task, budgetUsd: 1.5 });
	await ended(worker.id);
	const id = await ask("Raise to $6");
	await assert.rejects(jobs.spawn({ task, budgetUsd: 6 }), /at most \$1\.5, above 0, not \$6: /, "asked, not answered");
	await decision("answer", id, "--decided", "Go on with it", "--picked", "1", "ok, go");
	assert.equal(held(), 1.5, "its line is not committed yet");
	commit("answered");
	assert.equal(held(), 6, "delivery's hand-back gets the raise too");
	assert.equal(await fake.host.jobs.continue(worker.id, "Go on.", 6), undefined);
	await ended(worker.id);
	assert.equal((await jobs.spawn({ task, budgetUsd: 6 })).budgetUsd, 6);
	const over = /AC0002 is pre-approved by policy; its worker gets at most \$6, above 0, not \$6\.01: --budget 6, or the owner's/;
	await assert.rejects(jobs.spawn({ task, budgetUsd: 6.01 }), over);
	await assert.rejects(fake.host.jobs.continue(worker.id, "Go on.", 6.01), over);
	await assert.rejects(jobs.spawn({ task, budgetUsd: 0 }), /at most \$6, above 0, not \$0 \(no limit\)/);
	// The later answer to the question counts.
	await answer(id, ["--picked", "2"]);
	assert.equal(held(), 1.5, "taken back");
	await answer(id);
	assert.equal(held(), 6);
});

test("the cap of a pre-approved ticket stays for a budget answer picking option 2 or none, another ticket's or kind's, one without the owner's message, and a line before the record, copied or edited by hand (AR0726)", async (t) => {
	const { root, jobs, task, record, write, ask, answer, held } = await preApproved(t);
	const kept = async (why: string) => {
		assert.equal(held(), 1.5, why);
		await assert.rejects(jobs.spawn({ task, budgetUsd: 6 }), /at most \$1\.5, above 0, not \$6: .*arthur decision ask --kind budget --ticket AC0002 /, why);
	};
	await answer(await ask("Raise to $6"), ["--picked", "2"]);
	await kept("option 2");
	await answer(await ask("Raise to $6"), []);
	await kept("no option");
	await answer(await ask("Raise to $6", "question"));
	await kept("a question");
	const other = await answer(await ask("Raise to $6", "budget", "AC0001"), undefined, TICKET);
	write(record, other);
	await kept("AC0001's, its line copied");
	const id = await ask("Raise to $6");
	const log = join(root, "spec/decisions.jsonl");
	const line = '- 2026-01-02: Go on with it; the owner: "ok"';
	writeFileSync(log, `${readFileSync(log, "utf8")}${JSON.stringify({ record: "answer", id, time: "2026-01-02T00:00:00+00:00", decided: "Go on with it", picked: 1, words: "ok" })}\n`);
	write(record, `${line} (${id})`);
	await kept("no message of the owner");
	const raise = await answer(await ask("Raise to $6"));
	assert.equal(held(), 6);
	write(raise, record);
	await kept("before the record");
	write(record, raise.replace("Go on", "Goes on"));
	await kept("edited by hand");
	write(record, raise);
	assert.equal(held(), 6);
});

test("the total a budget answer raises a pre-approved ticket to is option 1's first dollar amount but one after from; no limit without one lifts it whole; neither, or a lower one, leaves the pre-approved budget (AR0726)", async (t) => {
	const { root, jobs, task, record, write, ask, answer, held } = await preApproved(t);
	for (const [option, total] of [
		["Raise to $6.25 total", 6.25],
		["Raise from $3 to $6", 6],
		["From $3 to $7", 7],
		["$16", 16],
		["Cap at $8 (it spent $20)", 8],
		["No limit instead of $9", 9],
		["Cap at $1", 1.5],
		["Raise it", 1.5],
		["Raise core to 6228", 1.5],
		["Pass --budget 0.5", 1.5],
		["Pass --budget 05", 1.5],
		["No limit", undefined],
		["No budget limit", undefined],
		["Run with --budget 0", undefined],
	] as const) {
		// Only its own line: the next `arthur decision` writes the earlier answers' lines back.
		write(record, `- 2026-01-02: Asked for ${option}`, await answer(await ask(option)));
		assert.equal(held(), total, option);
	}
	assert.equal((await jobs.spawn({ task, budgetUsd: 50 })).budgetUsd, 50, "no limit");
	// Of several raises the last counts; a later budget answer that names no total, such as a package's line budget, takes none back.
	write(record, await answer(await ask("Raise to $10")), await answer(await ask("Raise to $5")), await answer(await ask("Raise core to 6228")));
	assert.equal(held(), 5);
	const log = join(root, "spec/decisions.jsonl");
	writeFileSync(log, `${readFileSync(log, "utf8")}by hand\n`);
	await assert.rejects(jobs.spawn({ task, budgetUsd: 5 }), /decisions\.jsonl line \d+ is not a decision record/);
});

test("the pre-approved budget delivery's hand-back asks for is the one the spawn check holds: the last line's, the lowest of the tickets, a line by hand changing nothing", async (t) => {
	const { fake, root, commit } = await load(t);
	const [big, small] = [TICKET, "spec/features/AC0002-small/ticket.md"];
	const held = (tickets: readonly string[], project = "acme") => fake.collect("ticket.preApproved", { project, tickets })[0];
	const line = (budget: string) => `- 2026-01-02: Pre-approved by policy: bug from F1 of AC0001, 1 Scope file, budget $${budget} of the $3 cap`;
	const write = (path: string, ...lines: string[]) => writeFileSync(join(root, path), `# A ticket\n\n## Decisions\n\n${lines.join("\n")}\n`);
	assert.equal(held([small]), undefined, "not pre-approved");
	write(small, line("1.5"));
	assert.equal(held([small]), undefined, "not committed yet, as the spawn check reads HEAD");
	commit("pre-approved");
	assert.equal(held([small]), 1.5);
	assert.equal(held([big, small]), 1.5, "a ticket with none holds no budget");
	assert.equal(held([big]), undefined);
	assert.equal(held([]), undefined);
	assert.equal(held([small], "other"), undefined, "a project not on the list is not read from the folder arthur runs in");
	write(big, line("2"), line("2.5"));
	commit("two lines");
	assert.equal(held([big]), 2.5);
	assert.equal(held([big, small]), 1.5);
	assert.equal(held([small, big]), 1.5);
	write(small, line("1.5"), "- 2026-01-03: The owner approved this at $10.");
	commit("by hand after");
	assert.equal(held([small]), 1.5);
	write(small, line("0.5"));
	commit("under a dollar");
	assert.equal(held([small]), 0.5);
	// The record right under the heading is read.
	writeFileSync(join(root, small), `# A ticket\n\n## Decisions\n${line("1.5")}\n`);
	commit("first line");
	assert.equal(held([small]), 1.5);
});

test("the cap of a pre-approved ticket holds for a continue on another machine whose project left the list, read in the folder arthur runs in; its Plan line is not checked", async (t) => {
	const { root, jobs, home, commit, ended } = await load(t);
	const text = ticketText("- 2026-01-02: Pre-approved by policy: bug from F1 of AC0002, 1 Scope file, budget $1.5 of the $3 cap\n");
	writeFileSync(join(root, TICKET), text.replace("- Plan: yes\n", ""));
	commit("no plan line");
	const worker = await jobs.spawn({ task: `Ticket: ${TICKET}`, budgetUsd: 1 });
	await ended(worker.id);
	writeFileSync(join(root, TICKET), text);
	commit("a plan line");
	// The core refuses a job of an unknown project here by itself, one of another machine not; the check comes before any ssh.
	jobs.registerMachine({ name: "mac", ssh: "mac-mini", home: "/Users/test/.arthur", labels: {} });
	writeFileSync(join(home, "jobs", worker.id, "machine"), "mac");
	writeFileSync(join(home, "jobs", worker.id, "project"), "gone");
	const cwd = process.cwd();
	process.chdir(root);
	t.after(() => process.chdir(cwd));
	await assert.rejects(jobs.continue(worker.id, "Go on.", 2), { message: /^refused by orchestration: AC0001 is pre-approved by policy; its worker gets at most \$1\.5, above 0, not \$2: / });
});

test("a worker or a continue on a pre-approved ticket on a free model starts with its budget of 0; a paid one with 0 stays refused", async (t) => {
	const { jobs, fake, root, commit, ended } = await load(t);
	const small = "spec/features/AC0002-small/ticket.md";
	writeFileSync(join(root, small), "# AC0002\n\n## Goal\n\n- Kind: bug\n\n## Decisions\n\n- 2026-01-02: Pre-approved by policy: bug from F1 of AC0001, 1 Scope file, budget $1.5 of the $3 cap\n");
	commit("pre-approved");
	// The models plugin's answer: a provider model costs nothing, a built-in one does.
	fake.provide("models.pick", (list: readonly string[]) => ({ model: list[0], why: `using ${list[0]}`, free: list[0] === "mac/qwen3" }));
	const worker = await jobs.spawn({ task: `Ticket: ${small}`, model: "mac/qwen3", budgetUsd: 2 });
	assert.deepEqual([worker.budgetUsd, worker.free, worker.failed], [0, true, undefined]);
	await ended(worker.id);
	assert.equal(await fake.host.jobs.continue(worker.id, "Go on."), undefined, "its record's budget of 0 on its free model");
	await ended(worker.id);
	const refused = /^refused by orchestration: AC0002 is pre-approved by policy; its worker gets at most \$1\.5, above 0, not \$0 \(no limit\)/;
	await assert.rejects(jobs.spawn({ task: `Ticket: ${small}`, model: "anthropic/opus", budgetUsd: 0 }), { message: refused });
});

test("a plan job carries its ticket, so placement reads the ticket's labels and the job goes to the ticket's machine", async (t) => {
	const { jobs, fake, root } = await load(t);
	// A fake ssh that notes where it was sent and fails, as an unreachable machine does.
	const bin = temporaryFolder();
	const log = join(bin, "ssh.log");
	writeFileSync(join(bin, "ssh"), `#!/bin/sh\necho "$@" >> '${log}'\necho 'ssh: no route' >&2\nexit 255\n`, { mode: 0o755 });
	process.env.PATH = `${bin}${delimiter}${process.env.PATH}`;
	jobs.registerMachine({ name: "mac", ssh: "mac-mini", home: "/Users/test/.arthur", labels: { os: "macos" } });
	// Placement as the machines plugin does it: the ticket's `requires` from the ticket a `Ticket:` path names, else local.
	const asked: unknown[] = [];
	fake.provide("jobs.place", (spawn: { readonly tickets: readonly string[] }) => {
		asked.push(spawn.tickets);
		const [path] = spawn.tickets;
		if (path === undefined) return "local";
		const json = /```json\n([\s\S]*?)\n```/.exec(readFileSync(join(root, path), "utf8"))?.[1] ?? "{}";
		return JSON.parse(json).requires?.os === "macos" ? "mac" : "local";
	});
	await assert.rejects(jobs.spawn({ task: `Ticket: ${TICKET}`, kind: "plan" }));
	assert.deepEqual(asked, [[TICKET]]);
	assert.match(readFileSync(log, "utf8"), / mac-mini 'arthur' 'version'\n/);
});

test("the wake of a plan or plan review carries the procedure; another kind's carries none", async (t) => {
	const { fake } = await load(t);
	const procedure = readFileSync(new URL("../roles/coordinator/plan-ended.md", import.meta.url), "utf8").trim();
	// The decision log's line (decision-hooks.ts) is only for a run blocked on the owner.
	const lines = (kind: string) => fake.collect("coordinator.wake", { id: "x", kind, state: "ended" }).filter((line) => line !== undefined);
	for (const kind of ["plan", "plan-review"]) assert.deepEqual(lines(kind), [procedure], kind);
	assert.deepEqual(lines("worker"), []);
	assert.match(procedure, /arthur ticket file <ticket id> <job id>/);
});

test("/plan: the status and plan.md, or no plan; the id as 1, AC1 or AC0001", async (t) => {
	const { fake, root } = await load(t);
	const { route } = fake.host.commands;
	assert.equal(await route("/plan 1"), `AC0001: no plan (${PLAN} does not exist)`);
	writeFileSync(join(root, PLAN), "# AC0001 - Plan\n\nSmall.\n");
	for (const id of ["1", "AC1", "ac0001"]) assert.equal(await route(`/plan ${id}`), "AC0001 planned\n# AC0001 - Plan\n\nSmall.\n", id);
	assert.equal(await route("/plan"), "usage: /plan <id>");
});

test("a replacement under refs/replace changes neither the ticket nor the plan.md the plan guard reads (AR0397)", async (t) => {
	const { jobs, root, git, commit } = await load(t);
	const task = `Ticket: ${TICKET}\nPlan: ${PLAN}`;
	writeFileSync(join(root, TICKET), "# AC0001\n\n## Goal\n\n- Kind: feature\n");
	const plain = commit("no plan line");
	writeFileSync(join(root, TICKET), ticketText());
	commit("plan line back");
	// HEAD read as the commit whose ticket has no Plan: yes line.
	git("replace", git("rev-parse", "HEAD"), plain);
	await assert.rejects(jobs.spawn({ task }), { message: /AC0001 says "- Plan: yes" and has no committed plan\.md/ });
	writeFileSync(join(root, PLAN), "# plan one\n");
	const approved = commit("plan one");
	writeFileSync(join(root, TICKET), ticketText(`- 2026-01-01: Plan approved by the owner: plan.md at ${approved}\n`));
	writeFileSync(join(root, PLAN), "# plan two\n");
	commit("plan two");
	// The approved commit read as HEAD: its plan.md would be the one at HEAD.
	git("replace", git("rev-parse", approved), "HEAD");
	await assert.rejects(jobs.spawn({ task }), { message: /AC0001: its plan\.md at HEAD is not one the owner approved/ });
});
