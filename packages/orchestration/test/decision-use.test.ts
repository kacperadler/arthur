import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeAgent, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { orchestration } from "../src/orchestration.ts";
import { ownerSaid } from "./owner-said.ts";

// AR0355: `arthur merge --unreviewed` (delivery's `decision.owner` call) and `--budget 0` of a spawn on a paid model (the
// spawn's `decision`) go on only with the owner's own decision of their kind, for the job's ticket, used once; a merge flag
// only with a decision that names it (AR0533).

const PATH = process.env.PATH ?? "";
const ONE = "spec/features/AC0001-one/ticket.md";
const TWO = "spec/features/AC0002-two/ticket.md";
const JOB = "2026-03-04-worker-0000abcd";

// The repository `acme` (AC) with AC0001 and AC0002 planned and committed, the plugin set up on the fake host outside any job,
// and the fake agent on PATH for the spawns.
async function setup(t: TestContext) {
	const saved = process.env.ARTHUR_JOB;
	delete process.env.ARTHUR_JOB;
	const root = join(temporaryFolder(), "acme");
	const entry = (id: string, path: string) => ({ id, title: id, status: "planned", path, updated: "2026-01-01T00:00:00Z" });
	for (const [path, text] of [[ONE, "# AC0001 - One\n"], [TWO, "# AC0002 - Two\n"], ["spec/build.json", JSON.stringify([entry("AC0001", ONE), entry("AC0002", TWO)])]]) {
		mkdirSync(dirname(join(root, path ?? "")), { recursive: true });
		writeFileSync(join(root, path ?? ""), text ?? "");
	}
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: root, encoding: "utf8" });
	git("init", "--quiet", "--initial-branch=main");
	git("add", "--all");
	git("commit", "--quiet", "-m", "first");
	process.env.PATH = `${dirname(fakeAgent({ steps: [{ message: "Done." }] }))}${delimiter}${PATH}`;
	t.after(() => {
		process.env.PATH = PATH;
		if (saved === undefined) delete process.env.ARTHUR_JOB;
		else process.env.ARTHUR_JOB = saved;
	});
	const fake = fakeHost({ name: "orchestration", root, timeZone: "UTC", now: new Date("2026-03-04T08:00:00Z") });
	const projects = [{ name: "acme", path: root, prefix: "AC" }];
	fake.provide("projects", () => projects);
	await fake.setup(orchestration());
	const printed: string[] = [];
	t.mock.method(console, "log", (text: string) => void printed.push(text));
	t.mock.method(console, "error", (text: string) => void printed.push(text));
	// `arthur decision <args>`; its first line, the id an `ask` printed. An answer comes with the owner's own message holding its
	// words and id (AR0664).
	let said = 0;
	const decision = async (...args: string[]) => {
		printed.length = 0;
		if (args[0] === "answer") ownerSaid(fake.host.folder, ++said, args.join(" "));
		const code = await fake.commands.find((command) => command.name === "decision")?.run({ args, project: undefined });
		assert.equal(code ?? 0, 0, printed.join("\n"));
		return printed.join("\n").split("\n")[0] ?? "";
	};
	// A question of `kind` the owner answered, of `--ticket <id>` or `--job <id>` when given, picking option 1, its approval.
	const owners = async (kind: string, ...of: string[]) => {
		const id = await decision("ask", "--kind", kind, "--question", `May it go on, ${kind}?`, "--option", "Go on", "--option", "Not yet", ...of);
		await decision("answer", id, "--decided", "It may", "--picked", "1", `${id} tak`);
		return id;
	};
	const used = (id: string) => (existsSync(join(fake.host.folder, "used", id)) ? readFileSync(join(fake.host.folder, "used", id), "utf8") : undefined);
	return { fake, root, projects, printed, decision, owners, used, call: (asked: object) => fake.host.call<string>("decision.owner", { what: "--unreviewed", kind: "merge", use: `merge ${JOB}`, ...asked }) };
}

test("--unreviewed goes on only with the owner's merge decision of its ticket, else of its job; each refusal names why", async (t) => {
	const { decision, owners, call, used } = await setup(t);
	const how = (of: string) => `--unreviewed needs the owner's decision: arthur decision ask --kind merge --what --unreviewed --question '<what he decides>' --option '<the approval>' ${of}, his answer recorded with arthur decision answer <its id> --picked 1, then --unreviewed --decision <its id>`;
	assert.equal(call({ id: "", ticket: "AC0001", job: JOB }), how("--ticket AC0001"));
	assert.equal(call({ id: "", job: JOB }), how(`--job ${JOB}`));
	assert.equal(call({ id: "AC-D9", ticket: "AC0001", job: JOB }), "AC-D9 is not in the decision log of project acme");
	assert.equal(call({ id: "ZZ-D1", ticket: "AC0001", job: JOB }), "ZZ-D1: no project has the prefix ZZ; prefixes: AC");
	assert.equal(call({ id: "yes", ticket: "AC0001", job: JOB }), "YES is no decision id: <prefix>-D<number>, as arthur decision ask printed it");
	const plan = await owners("plan", "--ticket", "AC0001");
	assert.equal(call({ id: plan, ticket: "AC0001", job: JOB }), `${plan} is a plan question, not merge: --unreviewed takes a merge decision`);
	const open = await decision("ask", "--kind", "merge", "--question", "Merge AC0001 unreviewed?", "--option", "Merge", "--ticket", "AC0001");
	assert.equal(call({ id: open, ticket: "AC0001", job: JOB }), `${open} is open, not answered by the owner`);
	await decision("close", open, "asked again");
	assert.equal(call({ id: open, ticket: "AC0001", job: JOB }), `${open} is closed, not answered by the owner`);
	const two = await owners("merge", "--ticket", "AC0002");
	assert.equal(call({ id: two, ticket: "AC0001", job: JOB }), `${two} is of ticket AC0002, not of ticket AC0001`);
	assert.equal(call({ id: two, job: JOB }), `${two} is of ticket AC0002, not of job ${JOB}`);
	const other = await owners("merge", "--job", "2026-03-04-worker-0000ffff");
	assert.equal(call({ id: other, job: JOB }), `${other} is of job 2026-03-04-worker-0000ffff, not of job ${JOB}`);
	assert.equal(call({ id: other, ticket: "AC0001", job: "2026-03-04-worker-0000ffff" }), `${other} is of job 2026-03-04-worker-0000ffff, not of ticket AC0001`);
	assert.deepEqual([used(plan), used(open), used(two), used(other)], [undefined, undefined, undefined, undefined], "a refusal uses no decision");
	const one = await owners("merge", "--ticket", "AC0001", "--what", "--unreviewed");
	assert.equal(call({ id: one.toLowerCase(), ticket: "AC0001", job: JOB }), "", "the owner's, its id in any case");
	assert.equal(used(one), `merge ${JOB}`);
	assert.equal(call({ id: one, ticket: "AC0001", job: JOB }), "", "the same merge tried again, after a conflict or a failed check");
	assert.equal(call({ id: one, ticket: "AC0001", job: "2026-03-04-worker-0000eeee", use: "merge 2026-03-04-worker-0000eeee" }), `${one} was used already (merge ${JOB}); ask the owner again`);
	const mine = await owners("merge", "--job", JOB, "--what", "--unreviewed");
	assert.equal(call({ id: mine, job: JOB }), "", "a job of no ticket: the owner's of that job");
});

test("--unreviewed refuses a decision a class answered by policy; the owner's later answer to it counts", async (t) => {
	const { decision, call, root } = await setup(t);
	// A merge class and its answer by policy, as a log from before AR0779 holds them: no class answers a merge question now,
	// and class propose refuses the kind, but the old records still let nothing through.
	const time = "2026-03-04T08:00:00+00:00";
	writeFileSync(join(root, "spec/decisions.jsonl"), `${[
		{ record: "ask", id: "AC-D1", time, project: "acme", kind: "class", question: 'Pre-approve a class: merge questions naming "go on" -> It may, by policy, without asking you?', options: ["Approve the class", "Refuse it"], recommend: 1, class: { kind: "merge", match: "go on", decided: "It may", backedBy: ["AC-D9"], agreed: 1, scored: 1 } },
		{ record: "answer", id: "AC-D1", time, decided: "Pre-approve unreviewed merges", picked: 1, words: "AC-D1 zawsze", message: 1 },
		{ record: "ask", id: "AC-D2", time, project: "acme", kind: "merge", question: "May it go on unreviewed?", options: ["Go on"], ticket: "AC0001", what: ["--unreviewed"] },
		{ record: "answer", id: "AC-D2", time, decided: "It may", words: "by policy: AC-D1" },
	].map((each) => JSON.stringify(each)).join("\n")}\n`);
	assert.equal(call({ id: "AC-D2", ticket: "AC0001", job: JOB }), "AC-D2 was answered by policy (AC-D1), not by the owner");
	await decision("answer", "AC-D2", "--decided", "It may", "--picked", "1", "tak, sam");
	assert.equal(call({ id: "AC-D2", ticket: "AC0001", job: JOB }), "");
});

// The grant never answers a merge or a budget question (silent.ts); a record of one, as a hand left it, still lets nothing through.
test("take-main, --unreviewed and --budget 0 refuse a decision answered by recommendation, the owner's grant", async (t) => {
	const { decision, call, fake } = await setup(t);
	const granted = async (...ask: string[]) => {
		const id = await decision("ask", "--question", "Go?", "--option", "Go", ...ask);
		await decision("answer", id, "--decided", "Go", "by recommendation: G7");
		return id;
	};
	const take = await granted("--kind", "merge");
	assert.equal(fake.host.call<string>("decision.owner", { id: take, what: "arthur take-main", kind: "merge", use: "take-main acme 0000abcd" }), `${take} was answered by recommendation (G7), the owner's grant, not by the owner`);
	const unreviewed = await granted("--kind", "merge", "--ticket", "AC0001", "--what", "--unreviewed");
	assert.equal(call({ id: unreviewed, ticket: "AC0001", job: JOB }), `${unreviewed} was answered by recommendation (G7), the owner's grant, not by the owner`);
	const budget = await granted("--kind", "budget", "--ticket", "AC0001");
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${ONE}`, budgetUsd: 0, decision: budget }), { message: `refused by orchestration: ${budget} was answered by recommendation (G7), the owner's grant, not by the owner` });
});

// AR0664: an answer recorded before the proof, or by hand, names no owner's message: it lets nothing through, whatever its use.
test("take-main, --unreviewed and --budget 0 refuse an answer that names no owner's message; a later answer with one counts", async (t) => {
	const { decision, call, fake, root, owners } = await setup(t);
	const log = join(root, "spec/decisions.jsonl");
	const bare = async (...ask: string[]) => {
		const id = await decision("ask", "--question", "Go?", "--option", "Go", ...ask);
		writeFileSync(log, `${readFileSync(log, "utf8")}${JSON.stringify({ record: "answer", id, time: "2026-03-04T08:00:00+00:00", decided: "Go", words: "yes" })}\n`);
		return id;
	};
	const why = (id: string) => `${id} was answered without the owner's message behind it (recorded before AR0664): ask him again`;
	const take = await bare("--kind", "merge");
	assert.equal(fake.host.call<string>("decision.owner", { id: take, what: "arthur take-main", kind: "merge", use: "take-main acme 0000abcd" }), why(take));
	const unreviewed = await bare("--kind", "merge", "--ticket", "AC0001", "--what", "--unreviewed");
	assert.equal(call({ id: unreviewed, ticket: "AC0001", job: JOB }), why(unreviewed));
	const budget = await bare("--kind", "budget", "--ticket", "AC0001");
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${ONE}`, budgetUsd: 0, decision: budget }), { message: `refused by orchestration: ${why(budget)}` });
	await decision("answer", unreviewed, "--decided", "Go", "--picked", "1", `${unreviewed} tak`);
	assert.equal(call({ id: unreviewed, ticket: "AC0001", job: JOB }), "", "the owner's later answer, with his message");
	const proved = await owners("merge", "--ticket", "AC0002", "--what", "--no-ci");
	writeFileSync(log, readFileSync(log, "utf8").replace(/"message":\d+/, '"message":"1"'));
	assert.match(call({ id: proved, ticket: "AC0002", job: JOB, what: "--no-ci" }), /decisions\.jsonl line \d+ is not a decision record \(no decided or words, or picked or message not a number\)/, "a hand-edited message is no number");
});

test("a merge decision lets through only the flags its --what names: one for --unreviewed refuses --no-ci, one for both allows both", async (t) => {
	const { owners, call, used, fake, root, printed } = await setup(t);
	const asked = { ticket: "AC0001", job: JOB };
	const none = await owners("merge", "--ticket", "AC0001");
	assert.equal(call({ ...asked, id: none }), `${none} lets through no merge flag, not --unreviewed: ask the owner for --unreviewed with arthur decision ask --kind merge --what --unreviewed`);
	const unreviewed = await owners("merge", "--ticket", "AC0001", "--what", "--unreviewed");
	assert.equal(call({ ...asked, id: unreviewed, what: "--no-ci" }), `${unreviewed} lets through --unreviewed, not --no-ci: ask the owner for --no-ci with arthur decision ask --kind merge --what --no-ci`);
	assert.deepEqual([used(none), used(unreviewed)], [undefined, undefined], "a refusal uses no decision");
	// As `arthur merge <job> --unreviewed --no-ci --decision <id>` asks: --unreviewed first, then --no-ci for the same merge.
	assert.equal(call({ ...asked, id: unreviewed }), "");
	assert.equal(call({ ...asked, id: unreviewed, what: "--no-ci" }), `${unreviewed} lets through --unreviewed, not --no-ci: ask the owner for --no-ci with arthur decision ask --kind merge --what --no-ci`, "used for --unreviewed on this merge, still not --no-ci");
	const both = await owners("merge", "--job", JOB, "--what", "--no-ci", "--what", "--unreviewed");
	assert.equal(call({ id: both, job: JOB }), "");
	assert.equal(call({ id: both, job: JOB, what: "--no-ci" }), "");
	const ask = async (...args: string[]) => {
		printed.length = 0;
		const code = await fake.commands.find((command) => command.name === "decision")?.run({ args: ["ask", "--question", "Go?", "--ticket", "AC0001", ...args], project: undefined });
		return [code, printed.join("\n").split("\n")[0]];
	};
	const usage = "usage: arthur decision ask --kind <kind> --question <text> [--ticket <id>] [--job <id>] [--what --unreviewed|--no-ci|<key>]... [--option <text>]... [--recommend <n or text>]";
	assert.deepEqual(await ask("--kind", "merge", "--what", "--no-ci", "--what", "--auto"), [2, usage], "--what names a merge flag");
	assert.deepEqual(await ask("--kind", "budget", "--what", "--no-ci"), [2, usage], "--what only with --kind merge");
	const take = await owners("merge");
	assert.equal(take, "AC-D4", "a refused ask writes nothing");
	assert.equal(fake.host.call<string>("decision.owner", { id: take, what: "arthur take-main", kind: "merge", use: "take-main acme 0000abcd" }), "", "take-main's own decision names no merge flag");
	const log = join(root, "spec/decisions.jsonl");
	writeFileSync(log, `${readFileSync(log, "utf8")}${JSON.stringify({ record: "ask", id: "AC-D5", time: "2026-03-04T08:00:00+00:00", project: "acme", kind: "merge", question: "Go?", options: [], ticket: "AC0001", what: "--no-ci" })}\n`);
	assert.match(call({ ...asked, id: unreviewed }), /decisions\.jsonl line \d+ is not a decision record \(options or what not a list of texts\)/, "a hand-edited what is no list");
});

test("a plain merge takes any owner's merge decision of its ticket, flags or none; a move to planned his plan decision of that ticket, the same move again passing it (AR0665)", async (t) => {
	const { owners, call, used, fake } = await setup(t);
	const plain = { what: `arthur merge ${JOB}`, ticket: "AC0001", job: JOB };
	assert.equal(call({ ...plain, id: "" }), `arthur merge ${JOB} needs the owner's decision: arthur decision ask --kind merge --question '<what he decides>' --option '<the approval>' --ticket AC0001, his answer recorded with arthur decision answer <its id> --picked 1, then arthur merge ${JOB} --decision <its id>`);
	const none = await owners("merge", "--ticket", "AC0001");
	assert.equal(call({ ...plain, id: none }), "", "a merge decision without --what");
	const flagged = await owners("merge", "--ticket", "AC0001", "--what", "--no-ci");
	assert.equal(call({ ...plain, id: flagged }), "", "one for --no-ci lets the merge with CI through too");
	assert.equal(used(none), `merge ${JOB}`);
	const planned = (id: string, ticket = "AC0001") => fake.host.call<string>("decision.owner", { id, what: `arthur ticket status ${ticket} planned`, kind: "plan", ticket, use: `planned ${ticket}` });
	assert.equal(planned(""), "arthur ticket status AC0001 planned needs the owner's decision: arthur decision ask --kind plan --question '<what he decides>' --option '<the approval>' --ticket AC0001, his answer recorded with arthur decision answer <its id> --picked 1, then arthur ticket status AC0001 planned --decision <its id>");
	const question = await owners("question", "--ticket", "AC0001");
	assert.equal(planned(question), `${question} is a question question, not plan: arthur ticket status AC0001 planned takes a plan decision`);
	const approval = await owners("plan", "--ticket", "AC0001");
	assert.equal(planned(approval, "AC0002"), `${approval} is of ticket AC0001, not of ticket AC0002`);
	assert.equal(used(approval), undefined, "a refusal uses no decision");
	assert.equal(planned(approval), "");
	assert.equal(used(approval), "planned AC0001");
	assert.equal(planned(approval), "", "the same move tried again, after the board refused it");
	assert.equal(call({ ...plain, id: none, job: "2026-03-04-worker-0000eeee", use: "merge 2026-03-04-worker-0000eeee" }), `${none} was used already (merge ${JOB}); ask the owner again`);
});

// AR0677: the gate reads what the owner picked, not only that he answered: a "no", or a --decided line alone, lets nothing through.
test("a plan or merge decision lets its use through only when the owner's later answer picked option 1, its approval; a budget one needs no pick", async (t) => {
	const { decision, call, used, fake, root } = await setup(t);
	const planned = (id: string) => fake.host.call<string>("decision.owner", { id, what: "arthur ticket status AC0001 planned", kind: "plan", ticket: "AC0001", use: "planned AC0001" });
	const take = (id: string) => fake.host.call<string>("decision.owner", { id, what: "arthur take-main", kind: "merge", use: "take-main acme 0000abcd" });
	const merge = (id: string) => call({ id, what: `arthur merge ${JOB}`, ticket: "AC0001", job: JOB });
	const flag = (id: string) => call({ id, ticket: "AC0001", job: JOB });
	const asked = (...args: string[]) => decision("ask", "--question", "Go?", "--option", "Approve", "--option", "Not yet", ...args);
	const ids = [await asked("--kind", "plan", "--ticket", "AC0001"), await asked("--kind", "merge", "--ticket", "AC0001"), await asked("--kind", "merge", "--ticket", "AC0001", "--what", "--unreviewed"), await asked("--kind", "merge")];
	const uses = [planned, merge, flag, take];
	const answer = (id: string, ...picked: string[]) => decision("answer", id, "--decided", "Not yet", ...picked, `${id} not yet`);
	const refused = (id: string, picked: string) => `${id} picked option ${picked}, not option 1, its approval "Approve"`;
	for (const id of ids) await answer(id);
	ids.forEach((id, at) => assert.equal(uses[at]?.(id), refused(id, "none"), `${id}: --decided alone`));
	for (const id of ids) await answer(id, "--picked", "2");
	ids.forEach((id, at) => assert.equal(uses[at]?.(id), refused(id, "2"), `${id}: another option`));
	assert.deepEqual(ids.map(used), [undefined, undefined, undefined, undefined], "a refusal uses no decision");
	// His approval, then his no: the later answer counts.
	const plain = ids[1] ?? "";
	await decision("answer", plain, "--decided", "Merge it", "--picked", "1", `${plain} merge it`);
	await answer(plain, "--picked", "2");
	assert.equal(merge(plain), refused(plain, "2"));
	for (const id of ids) await decision("answer", id, "--decided", "Go", "--picked", "1", `${id} go on`);
	ids.forEach((id, at) => assert.equal(uses[at]?.(id), "", `${id}: option 1, his approval`));
	// A question asked before AR0677, with no option: no answer picks its approval.
	const log = join(root, "spec/decisions.jsonl");
	const old = [{ record: "ask", id: "AC-D9", time: "2026-03-04T08:00:00+00:00", project: "acme", kind: "plan", question: "Go?", options: [], ticket: "AC0001" }, { record: "answer", id: "AC-D9", time: "2026-03-04T08:00:00+00:00", decided: "Go", words: "AC-D9 yes", message: 1 }];
	writeFileSync(log, `${readFileSync(log, "utf8")}${old.map((each) => `${JSON.stringify(each)}\n`).join("")}`);
	assert.equal(planned("AC-D9"), 'AC-D9 picked option none, not option 1, its approval ""');
	const budget = await decision("ask", "--kind", "budget", "--question", "No limit?", "--ticket", "AC0001");
	await decision("answer", budget, "--decided", "No limit", `${budget} no limit`);
	assert.equal((await fake.host.jobs.spawn({ task: `Ticket: ${ONE}`, budgetUsd: 0, decision: budget })).budgetUsd, 0, "a budget decision needs no pick");
});

test("--budget 0 on a paid spawn starts only with the owner's budget decision of its ticket, or of no ticket for a spawn of none, once", async (t) => {
	const { fake, owners, used } = await setup(t);
	const spawn = (task: string, decision: string) => fake.host.jobs.spawn({ task, budgetUsd: 0, decision });
	const refused = (why: string) => ({ message: `refused by orchestration: ${why}` });
	await assert.rejects(spawn(`Ticket: ${ONE}`, ""), refused("--budget 0 needs the owner's decision: arthur decision ask --kind budget --question '<what he decides>' --ticket AC0001, his answer recorded with arthur decision answer, then --budget 0 --decision <its id>"));
	await assert.rejects(spawn("Go.", ""), refused("--budget 0 needs the owner's decision: arthur decision ask --kind budget --question '<what he decides>', his answer recorded with arthur decision answer, then --budget 0 --decision <its id>"));
	const merge = await owners("merge", "--ticket", "AC0001");
	await assert.rejects(spawn(`Ticket: ${ONE}`, merge), refused(`${merge} is a merge question, not budget: --budget 0 takes a budget decision`));
	const two = await owners("budget", "--ticket", "AC0002");
	await assert.rejects(spawn(`Ticket: ${ONE}`, two), refused(`${two} is of ticket AC0002, not of ticket AC0001`));
	await assert.rejects(spawn("Go.", two), refused(`${two} is of ticket AC0002, not of a spawn of no ticket`));
	const one = await owners("budget", "--ticket", "AC0001");
	const worker = await spawn(`Ticket: ${ONE}`, one);
	assert.deepEqual([worker.budgetUsd, used(one)], [0, "spawn"]);
	const loose = await owners("budget");
	assert.equal((await spawn("Go.", loose)).budgetUsd, 0);
	await assert.rejects(spawn("Go again.", loose), refused(`${loose} was used already (spawn); ask the owner again`));
	assert.equal((await fake.host.jobs.spawn({ task: "Go cheaply.", budgetUsd: 0 })).budgetUsd, 0, "a plugin's own spawn names no decision: no check");
});

test("--budget 0 on a continue of a job of no ticket goes on only with the owner's budget decision of that job, used once", async (t) => {
	const { fake, owners, used } = await setup(t);
	const job = await fake.host.jobs.spawn({ task: "Go." });
	const ended = async () => {
		const state = join(dirname(fake.host.folder), "jobs", job.id, "state");
		await until(`${job.id} to end`, () => existsSync(state) && readFileSync(state, "utf8") === "ended");
	};
	await ended();
	const go = (decision: string) => fake.host.jobs.continue(job.id, "Go on.", 0, decision);
	const refused = (why: string) => ({ message: `refused by orchestration: ${why}` });
	await assert.rejects(go(""), refused(`--budget 0 needs the owner's decision: arthur decision ask --kind budget --question '<what he decides>' --job ${job.id}, his answer recorded with arthur decision answer, then --budget 0 --decision <its id>`));
	const loose = await owners("budget");
	await assert.rejects(go(loose), refused(`${loose} is of no ticket and no job, not of job ${job.id}`));
	const other = await owners("budget", "--job", "2026-03-04-worker-0000ffff");
	await assert.rejects(go(other), refused(`${other} is of job 2026-03-04-worker-0000ffff, not of job ${job.id}`));
	assert.deepEqual([used(loose), used(other)], [undefined, undefined]);
	const mine = await owners("budget", "--job", job.id);
	assert.equal(await go(mine), undefined);
	assert.equal(used(mine), `continue ${job.id}`);
	await ended();
	await assert.rejects(go(mine), refused(`${mine} was used already (continue ${job.id}); ask the owner again`));
});

// AR0786: the mark waits until every plugin's check passed, so a spawn or continue another check refuses (the restart
// guard, a cap) spends no budget decision: the same command with the same --decision starts the job once the refusal is gone.
test("a --budget 0 spawn or continue another plugin's check refuses leaves the decision unused; the same decision then starts the job, once", async (t) => {
	const { fake, owners, used } = await setup(t);
	let held: string | undefined = "maxAgents 1 reached";
	fake.beforeSpawn(() => held);
	const one = await owners("budget", "--ticket", "AC0001");
	const spawn = () => fake.host.jobs.spawn({ task: `Ticket: ${ONE}`, budgetUsd: 0, decision: one });
	await assert.rejects(spawn(), { message: "refused by test: maxAgents 1 reached" });
	assert.equal(used(one), undefined, "the refused spawn spent nothing");
	held = undefined;
	const worker = await spawn();
	assert.deepEqual([worker.budgetUsd, used(one)], [0, "spawn"], "the spawn that starts spends it once");
	await assert.rejects(spawn(), { message: `refused by orchestration: ${one} was used already (spawn); ask the owner again` });
	const state = join(dirname(fake.host.folder), "jobs", worker.id, "state");
	await until(`${worker.id} to end`, () => existsSync(state) && readFileSync(state, "utf8") === "ended");
	const two = await owners("budget", "--ticket", "AC0001");
	held = "restart due: AC0001";
	const go = () => fake.host.jobs.continue(worker.id, "Go on.", 0, two);
	await assert.rejects(go(), { message: "refused by test: restart due: AC0001" });
	assert.equal(used(two), undefined, "the refused continue spent nothing");
	held = undefined;
	assert.equal(await go(), undefined);
	assert.equal(used(two), `continue ${worker.id}`);
});

// The deferred mark still spends once: a mark that appeared between the checks and the start (another process took the
// decision) refuses the spawn instead of counting it spent twice.
test("a decision taken while the checks ran refuses the spawn at its start; nothing spends it twice", async (t) => {
	const { fake, owners, used } = await setup(t);
	const one = await owners("budget", "--ticket", "AC0001");
	fake.beforeSpawn(() => {
		mkdirSync(join(fake.host.folder, "used"), { recursive: true });
		writeFileSync(join(fake.host.folder, "used", one), `merge ${JOB}`);
		return undefined;
	});
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${ONE}`, budgetUsd: 0, decision: one }), {
		message: `plugin orchestration: beforeSpawn failed: ${one} was used already (merge ${JOB}); ask the owner again; the job's worktree and record were removed`,
	});
	assert.deepEqual([used(one), fake.host.jobs.list()], [`merge ${JOB}`, []], "the earlier use keeps the mark; the record the spawn wrote is gone");
});

// Entry 123: a write to Meta goes out only on the owner's recorded `outside` answer whose key is among the ask's
// `--what`, picking the approval, used once; a policy or recommendation answer, another kind, another key (an edited
// draft, another project in the key) or a second use lets nothing through.
test("an outside key lets a Meta write through only on the owner's own yes to that exact key, used once", async (t) => {
	const { fake, decision, owners, used } = await setup(t);
	const key = "meta publish acme/3 3f9a0c1d2b4e";
	const call = (id: string, what = key, use = "meta publish acme/3") => fake.host.call<string>("decision.owner", { id, what, kind: "outside", use });
	assert.equal(
		call(""),
		`${key} needs the owner's decision: arthur decision ask --kind outside --what '${key}' --question '<what he decides>' --option '<the approval>', his answer recorded with arthur decision answer <its id> --picked 1, then ${key} --decision <its id>`,
	);
	const merge = await owners("merge", "--ticket", "AC0001");
	assert.equal(call(merge), `${merge} is a merge question, not outside: ${key} takes an outside decision`);
	const outside = await owners("outside", "--what", key);
	assert.equal(fake.host.call<string>("decision.owner", { id: outside, what: "--unreviewed", kind: "merge", use: `merge ${JOB}` }), `${outside} is an outside question, not merge: --unreviewed takes a merge decision`);
	const open = await decision("ask", "--kind", "outside", "--question", "Publish acme/3?", "--option", "Publish it", "--option", "Not yet", "--what", key);
	assert.equal(call(open), `${open} is open, not answered by the owner`);
	await decision("answer", open, "--decided", "Not yet", "--picked", "2", `${open} nie`);
	assert.equal(call(open), `${open} picked option 2, not option 1, its approval "Publish it"`);
	const edited = "meta publish acme/3 aaaaaaaaaaaa";
	assert.equal(call(outside, edited), `${outside} lets through ${key}, not ${edited}: the draft, time or post changed since his yes; ask the owner again with --what '${edited}'`);
	const elsewhere = "meta publish shop/3 3f9a0c1d2b4e";
	assert.equal(call(outside, elsewhere), `${outside} lets through ${key}, not ${elsewhere}: the draft, time or post changed since his yes; ask the owner again with --what '${elsewhere}'`, "a key of another project never matches");
	assert.deepEqual([used(outside), used(open)], [undefined, undefined], "a refusal uses no decision");
	assert.equal(call(outside), "", "the owner's own yes to this exact key");
	assert.equal(used(outside), "meta publish acme/3");
	assert.equal(call(outside), `${outside} was used already (meta publish acme/3); ask the owner again`, "a retry needs a new yes");
});

// AR0779, extended to entry 123's outside kind: an outside question is only ever the owner's word. No class of the
// kind can be proposed, no class answers one by policy (a by-policy record in a log from before lets no write
// through), and his grant's answer by recommendation lets none through either.
test("no class answers an outside question or is proposed for one; policy and recommendation answers let no write through", async (t) => {
	const { fake, decision, printed, root } = await setup(t);
	const key = "meta delete acme/facebook/134895793791914_9";
	const call = (id: string) => fake.host.call<string>("decision.owner", { id, what: key, kind: "outside", use: key });
	// An outside class and its answer by policy, as a log from before could hold them.
	const time = "2026-03-04T08:00:00+00:00";
	writeFileSync(join(root, "spec/decisions.jsonl"), `${[
		{ record: "ask", id: "AC-D1", time, project: "acme", kind: "class", question: 'Pre-approve a class: outside questions naming "go on" -> It may, by policy, without asking you?', options: ["Approve the class", "Refuse it"], recommend: 1, class: { kind: "outside", match: "go on", decided: "It may", backedBy: ["AC-D9"], agreed: 1, scored: 1 } },
		{ record: "answer", id: "AC-D1", time, decided: "Pre-approve Meta writes", picked: 1, words: "AC-D1 zawsze", message: 1 },
		{ record: "ask", id: "AC-D2", time, project: "acme", kind: "outside", question: "May it go on?", options: ["Go on"], what: [key] },
		{ record: "answer", id: "AC-D2", time, decided: "It may", words: "by policy: AC-D1" },
	].map((each) => JSON.stringify(each)).join("\n")}\n`);
	assert.equal(call("AC-D2"), "AC-D2 was answered by policy (AC-D1), not by the owner");
	await decision("answer", "AC-D2", "--decided", "It may", "--picked", "1", "tak, sam");
	assert.equal(call("AC-D2"), "", "the owner's later own answer counts");
	printed.length = 0;
	const code = await fake.commands.find((each) => each.name === "decision")?.run({ args: ["class", "propose", "--kind", "outside", "--match", "go on", "--decided", "It may", "--backed-by", "AC-D2"], project: undefined });
	assert.deepEqual([code, printed.join("\n")], [1, "arthur decision class propose: refused: --kind outside: an outside question is only ever the owner's word (AR-D603, AR0779)"]);
	// An ask of the kind is never answered by a class either: the stale approved class above answers nothing new.
	const open = await decision("ask", "--kind", "outside", "--question", "May it go on again?", "--option", "Go on", "--what", key);
	assert.equal(call(open), `${open} is open, not answered by the owner`);
	const granted = await decision("ask", "--kind", "outside", "--question", "Go?", "--option", "Go", "--what", key);
	await decision("answer", granted, "--decided", "Go", "by recommendation: G7");
	assert.equal(call(granted), `${granted} was answered by recommendation (G7), the owner's grant, not by the owner`);
});

// AR0785: the decision must be in the decision log of the project the write is for: run as the coordinator, who may
// act on every project's decisions, a yes recorded in another project's log whose --what names this project's key
// lets nothing through.
test("an outside write is refused when its decision is not in the log of the project the write is for", async (t) => {
	const { fake, projects, owners, used } = await setup(t);
	const shop = join(temporaryFolder(), "web-shop");
	mkdirSync(join(shop, "spec"), { recursive: true });
	projects.push({ name: "web-shop", path: shop, prefix: "SH" });
	const key = "meta publish acme/3 3f9a0c1d2b4e";
	const time = "2026-03-04T08:00:00+00:00";
	writeFileSync(join(shop, "spec/decisions.jsonl"), `${[
		{ record: "ask", id: "SH-D1", time, project: "web-shop", kind: "outside", question: "Publish acme/3?", options: ["Publish it", "Not yet"], what: [key] },
		{ record: "answer", id: "SH-D1", time, decided: "Publish it", picked: 1, words: "SH-D1 tak", message: 1 },
	].map((each) => JSON.stringify(each)).join("\n")}\n`);
	const call = (id: string, project: string) => fake.host.call<string>("decision.owner", { id, what: key, kind: "outside", use: "meta publish acme/3", project });
	assert.equal(call("SH-D1", "acme"), "SH-D1 is in web-shop's log, not project acme's: ask with --project acme");
	assert.equal(used("SH-D1"), undefined, "a refusal uses no decision");
	const own = await owners("outside", "--what", key);
	assert.equal(call(own, "acme"), "", "a yes recorded in the write's own project's log passes");
	assert.equal(used(own), "meta publish acme/3");
});
