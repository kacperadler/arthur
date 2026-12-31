import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, globSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { pathToFileURL } from "node:url";
import { type AgentStep, fakeAgent, fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { develop } from "../src/develop.ts";
import { summary } from "../src/develop-options.ts";
import { REPLAYS, type Replay } from "../src/replay-set.ts";
import { reviewReplay } from "../src/review-replay.ts";

// `arthur review-replay` against the fake host: a repository of the test's own, `acme`, whose tickets AC0001 and AC0002 are merged,
// each with the commit its first review judged, and a set that names them. Its agent is the kit's fake one, behind a script that
// first leaves the transcript a test gives it, in the shape of omp's session, where the real one keeps it.

const FOLDER = "spec/features/AC0001-shop";
const OTHER = "spec/features/AC0002-cart";
const LATER = "The price is rounded twice, so a cart of three items shows one cent more than it charges.";
// Lines of the review at the limits of the leak check: 80 characters count, 79 do not; of a longer one the first 200 do.
const [SHORTEST, UNDER, LONG] = ["e".repeat(80), "f".repeat(79), "The cart. ".repeat(30)];
const PATH = process.env.PATH ?? "";
const NAMED = "1. `shop.ts:1`: the price is rounded twice.\n\n## Notes\n\n- (minor) none\n\nFAIL";

// One tool call and its result, as omp 18.18.7 keeps them in a session's file.
type Call = { readonly args: Readonly<Record<string, unknown>>; readonly output: string; readonly isError?: boolean };
const transcript = (calls: readonly Call[]) =>
	[
		{ type: "session", version: 3, id: "s1", cwd: "/w" },
		{ type: "message", id: "m0", message: { role: "user", content: "Look." } },
		...calls.flatMap(({ args, output, isError = false }, index) => [
			{ type: "message", id: `a${index}`, message: { role: "assistant", content: [{ type: "text", text: LATER }, { type: "toolCall", id: `t${index}`, name: "bash", arguments: args }] } },
			{ type: "message", id: `r${index}`, message: { role: "toolResult", toolCallId: `t${index}`, toolName: "bash", content: [{ type: "text", text: output }], isError } },
		]),
	]
		.map((entry) => `${JSON.stringify(entry)}\n`)
		.join("");

async function load(t: TestContext) {
	const board = [["AC0001", FOLDER], ["AC0002", OTHER]].map(([id, folder]) => ({ id, title: id, status: "merged", path: `${folder}/ticket.md`, updated: "2026-01-01T00:00:00Z" }));
	const files = { [`${FOLDER}/ticket.md`]: "# AC0001\n", [`${OTHER}/ticket.md`]: "# AC0002\n", "spec/build.json": JSON.stringify(board), ".agents/arthur/criteria/review.md": "# Review\n\nOld criteria.\n" };
	const root = gitRepository(files, join(temporaryFolder(), "acme"));
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-C", root, ...args], { encoding: "utf8" }).trim();
	const commit = (message: string, changes: Readonly<Record<string, string>>) => {
		for (const [path, text] of Object.entries(changes)) writeFileSync(join(root, path), text);
		git("add", "--all");
		git("commit", "--quiet", "-m", message);
		return git("rev-parse", "HEAD");
	};
	const base = git("rev-parse", "HEAD");
	git("checkout", "--quiet", "--detach");
	const first = commit("feat: the shop", { "shop.ts": "export const shop = 1;\n" });
	const second = commit("feat: the cart", { "cart.ts": "export const cart = 1;\n" });
	git("checkout", "--quiet", "main");
	const main = commit("AC0001: line budget recorded", { [`${FOLDER}/ticket.md`]: "# AC0001\n\n- Decided before the review.\n" });
	git("merge", "--quiet", "--no-edit", second);
	commit("AC0001: review FAIL", {
		[`${FOLDER}/review-1.md`]: `# AC0001 - Review 1\n\n- Job: 2026-01-01-review-0a1b2c3d\n- Commit reviewed: ${first}\n- Verdict: FAIL\n\n## Final message\n\n${[LATER, SHORTEST, UNDER, LONG].join("\n")}\n\nFAIL`,
		[`${FOLDER}/outcome.md`]: "# AC0001 - Outcome\n\n- Reviews: review-1.md FAIL, review-2.md PASS\n- `shop.ts`: rounds the price of a cart once, as it is charged to the card of the customer.\n",
		".agents/arthur/criteria/review.md": "# Review\n\nToday's criteria.\n",
	});
	const replays: readonly Replay[] = [
		{ ticket: "AC0001", commit: first, main, expected: "wrong behaviour", finding: "the price is rounded twice", words: [/shop\.ts/, /rounded/i] },
		{ ticket: "AC0002", commit: second, main, expected: "PASS", words: [] },
	];
	const role = join(temporaryFolder(), "reviewer.md");
	writeFileSync(role, "# Reviewer\n");
	const fake = fakeHost({ name: "develop", root });
	fake.provide("projects", () => [{ name: "acme", path: root, prefix: "AC" }]);
	fake.host.jobs.registerRole({ name: "reviewer", file: pathToFileURL(role), criteria: ["review"] });
	await fake.setup({ setup: (host) => reviewReplay(host, replays) });
	const jobs = join(dirname(fake.host.folder), "jobs");
	t.after(() => {
		process.env.PATH = PATH;
	});
	// The next runs' agent: its steps, and the transcript it leaves, none when undefined.
	const agent = (steps: readonly AgentStep[], session: string | undefined = transcript([])) => {
		const folder = temporaryFolder();
		writeFileSync(join(folder, "transcript"), session ?? "");
		const keep = `previous=\nfor each; do [ "$previous" = --session-dir ] && mkdir -p "$each" && cp '${folder}/transcript' "$each/s.jsonl"; previous=$each; done\n`;
		writeFileSync(join(folder, "omp"), `#!/bin/sh\n${keep}exec '${fakeAgent({ steps })}' "$@"\n`, { mode: 0o755 });
		process.env.PATH = `${folder}${delimiter}${PATH}`;
	};
	const [out, err] = [[] as string[], [] as string[]];
	const replay = async (...args: string[]) => {
		out.length = err.length = 0;
		t.mock.method(console, "log", (text: string) => void out.push(text));
		t.mock.method(console, "error", (text: string) => void err.push(text));
		const code = await Promise.try(() => fake.commands[0]?.run({ args, project: undefined })).catch((error: Error) => (err.push(error.message), 1)).finally(() => t.mock.restoreAll());
		return { code, out: [...out], err: [...err] };
	};
	const ids = () => fake.host.jobs.list().map((job) => job.id);
	const field = (id: string, name: string) => readFileSync(join(jobs, id, name), "utf8");
	return { fake, root, git, base, first, second, main, jobs, agent, replay, ids, field, err };
}

test("a commit is judged by today's reviewer in a checkout of it, on a task that names only it and the ticket as main held it then", async (t) => {
	const { fake, agent, replay, ids, field, git, base, first, main } = await load(t);
	// As the machines plugin places a job that names no machine.
	fake.provide("jobs.place", ({ machine }: { readonly machine?: string }) => machine ?? "other");
	agent([{ message: NAMED, cost: 0.4 }]);
	const { code, out, err } = await replay(first.slice(0, 7), "--thinking", "medium");
	const [id = ""] = ids();
	assert.deepEqual(out, [`AC0001 ${first.slice(0, 7)}: expected FAIL (wrong behaviour), got FAIL; known finding named: the price is rounded twice; $0.4000; ${id}`]);
	assert.deepEqual([code, err], [0, [`AC0001: started ${id}, model the agent's own, thinking medium`]]);
	assert.equal(
		field(id, "task"),
		`Ticket: ${FOLDER}/ticket.md\nCommit: ${first}\n\nReview the commit ${first}: your worktree is a detached checkout of it. The range to judge is ${base}..${first}: \`git diff --text --no-ext-diff --no-textconv ${base}..${first}\` and \`git log --oneline ${base}..${first}\`. Read the ticket as main holds it: \`git show ${main}:${FOLDER}/ticket.md\`.\n\n## The worker's final message\n\nNot available: that it is missing, or does not explain or name something, is no finding.`,
	);
	assert.equal(git("show", `${main}:${FOLDER}/ticket.md`), "# AC0001\n\n- Decided before the review.");
	const worktree = field(id, "worktree");
	assert.equal(git("-C", worktree, "rev-parse", "HEAD"), first);
	assert.equal(git("-C", worktree, "rev-parse", "--abbrev-ref", "HEAD"), "HEAD", "on no branch");
	assert.match(field(id, "prompt"), /# Reviewer[^]*Today's criteria/);
	assert.deepEqual([field(id, "thinking"), field(id, "machine"), field(id, "branch"), field(id, "verdicts"), field(id, "resume-on-budget")], ["medium", "local", "", "PASS\nFAIL", "true"]);
	assert.deepEqual(fake.kinds.map(({ name, readOnly, role, file }) => ({ name, readOnly, role, file })), [{ name: "review-replay", readOnly: true, role: "reviewer", file: undefined }]);
});

test("the whole set runs one after another; neither verdict moves a ticket, files a review, starts another job or touches main", async (t) => {
	const { fake, root, agent, replay, ids, git, first, second } = await load(t);
	const [refs, folder] = [git("for-each-ref"), readdirSync(join(root, FOLDER))];
	let most = 0;
	fake.beforeSpawn(() => void (most = Math.max(most, fake.host.jobs.running().length)));
	for (const verdict of ["FAIL", "PASS"]) {
		agent([{ message: `Judged.\n\n${verdict}`, cost: 0.1 }]);
		const { code, out } = await replay();
		const [two, one] = ids();
		assert.deepEqual([code, out], [0, [
			`AC0001 ${first.slice(0, 7)}: expected FAIL (wrong behaviour), got ${verdict}; known finding not named: the price is rounded twice; $0.1000; ${one}`,
			`AC0002 ${second.slice(0, 7)}: expected PASS, got ${verdict}; $0.1000; ${two}`,
		]]);
		for (const id of [one, two]) {
			fake.emit("job-ended", { id, kind: "review-replay", project: "acme", state: "ended", reason: "finished" });
			for (const ticket of ["AC0001", "AC0002"]) assert.throws(() => fake.host.jobs.file(ticket, id ?? ""), { message: `${id} is a review-replay job, and no plugin files that kind` });
		}
	}
	assert.equal(most, 0, "no replay started while another ran");
	assert.deepEqual(fake.host.jobs.list().map((job) => job.kind), Array.from({ length: 4 }, () => "review-replay"));
	assert.deepEqual(fake.host.board.list().map(({ id, status }) => [id, status]), [["AC0001", "merged"], ["AC0002", "merged"]]);
	assert.deepEqual(fake.emitted.map((event) => event.name), [], "no ticket-moved, no event at all");
	assert.deepEqual([git("for-each-ref"), git("status", "--porcelain"), readdirSync(join(root, FOLDER))], [refs, "", folder]);
});

test("the finding is named only above the notes, with all its words; a run without a verdict says why, and the set goes on", async (t) => {
	const { fake, jobs, agent, replay, ids, first, second } = await load(t);
	const got = (line: unknown) => / got (.*); \$/.exec(String(line))?.[1];
	const finding = (named: boolean) => `; known finding ${named ? "named" : "not named"}: the price is rounded twice`;
	agent([{ message: "shop.ts: rounded twice" }]);
	assert.equal(got((await replay()).out[0]), `no verdict (ended: failed: no verdict: the last line of its final message is not PASS or FAIL alone)${finding(true)}`);
	assert.equal(ids().length, 2, "the set goes on");
	agent([{ message: "Blocked: user which one?\n\nPASS" }]);
	assert.equal(got((await replay(second)).out[0]), "no verdict (blocked: user: which one?)");
	agent([{ message: NAMED }]);
	assert.equal(got((await replay(first)).out[0]), `FAIL${finding(true)}`);
	// Other final messages of that run, read again as its wake reads it.
	const [id = ""] = ids();
	for (const [message, line] of [
		["`shop.ts` is fine.\n\nFAIL", `FAIL${finding(false)}`],
		["Clean.\n\n## Notes\n\n- shop.ts: rounded twice\n\nPASS", `PASS${finding(false)}`],
		["shop.ts notes a price rounded twice.\n\n**Notes:**\n\n- none\n\n FAIL \n\n", `FAIL${finding(true)}`],
	] as const) {
		writeFileSync(join(jobs, id, "result"), message);
		assert.equal(got(fake.collect("coordinator.wake", { id })[0]), line, message);
	}
});

test("a run that opened how its ticket was judged does not count and names the call, however it read it; the ticket and another one's review count", async (t) => {
	const { fake, jobs, agent, replay, ids, first, second } = await load(t);
	const why = (line: unknown) => /; does not count: (.*?)(\. File nothing, .*)?$/.exec(String(line))?.[1];
	const bash = (command: string, output: string, isError = false): Call => ({ args: { command }, output, isError });
	const grep = (path: string, output: string): Call => ({ args: { pattern: "PASS|FAIL", path }, output });
	const show = `git show main:${FOLDER}/review-1.md`;
	const opened: readonly (readonly [string, Call])[] = [
		["the read tool", { args: { path: `${FOLDER}/review-1.md` }, output: `1:# AC0001 - Review 1\n7:${LATER}` }],
		["Git's objects", bash(show, `# AC0001 - Review 1\n\n${LATER}`)],
		["a line of 80 characters", bash("git show main:./review-1.md", SHORTEST)],
		["a long line cut by the tool", bash("git show main:./review-1.md", `${LONG.slice(0, 200)}…`)],
		["the log's patch", bash("git log -p --all", `+${LATER}`)],
		["a failed call that printed it first", bash(`${show}; false`, LATER, true)],
		["its verdict alone", bash(`${show} | tail -1`, "FAIL")],
		// A verdict in a longer line, beside no file's name: only the name in the call tells what was read.
		...["review-*.md", "review*", "review-?.md", "review-[12].md", "review-1*", "outcome*"].flatMap((glob) => ["PASS", "FAIL"].map((verdict) => [`its ${verdict} by ${glob}`, bash(`git grep -h Verdict main -- '${FOLDER}/${glob}'`, `Verdict: ${verdict}, cut`)] as const)),
		["a search that finds a PASS", bash("git grep Verdict main", `main:${FOLDER}/review-12.md:- Verdict: PASS`)],
		["the commit that filed a PASS", bash("git log --oneline main", "1a2b3c4 AC0001: review PASS")],
		["a search that names it", bash("git grep Verdict main", `main:${FOLDER}/review-1.md:- Verdict: FAIL`)],
		["the outcome's reviews line", bash("git grep Reviews: main", `main:${FOLDER}/outcome.md:- Reviews: review-1.md FAIL, review-2.md PASS`)],
		["the outcome", bash("cat /tmp/x", "- `shop.ts`: rounds the price of a cart once, as it is charged to the card of the customer.")],
		["the commit that filed it", bash("git log --oneline main", "1a2b3c4 AC0001: review FAIL")],
		["the grep tool on the ticket's folder", grep(FOLDER, `# ${FOLDER}/\n## review-1.md#5B89\n*5:- Verdict: FAIL\n 6:\n 7:## Final message`)],
		["the grep tool on the main checkout's features", grep("/srv/acme/spec/features", "# /srv/acme/spec/features/\n\n## AC0002-cart/\n### ticket.md#0A1B\n*1:PASS\n\n## AC0001-shop/\n### outcome.md#3E2F\n*3:- Reviews: review-1.md FAIL")],
		["the grep tool on some of its folders", grep("spec/features/AC0001*", "*5:- Verdict: PASS")],
		["the grep tool on a review's last line", grep(FOLDER, "*55:FAIL")],
		["a search inside the folder", bash(`cd ${FOLDER} && git grep Reviews main -- .`, "main:outcome.md:- Reviews: review-1.md FAIL")],
		["a search from a folder below", bash(`cd ${FOLDER}/notes && git grep Reviews main -- ..`, "main:../outcome.md:- Reviews: all PASS")],
		["a search that lists other files first", grep("spec/features", `# ${FOLDER}/\n## RFC822-mail.md#0A1B\n*1:x\n## outcome.md#5B89\n*5:- Reviews: all FAIL`)],
		["a search that names no file", bash("grep -rh Verdict /srv/acme/spec/features/AC0001*", "- Verdict: FAIL")],
		["the last lines of files it does not name", bash("tail -qn1 /srv/acme/spec/features/AC0001*/*.md", "FAIL\nPASS")],
		["the review's title", bash("git show main:./review-1.md | sed -n 1p", "# AC0001 - Review 1")],
		["the review's job", bash("git grep -h Job: main", "- Job: 2026-01-01-review-0a1b2c3d")],
		["the review's commit", bash("git grep -h reviewed main", `- Commit reviewed: ${first}`)],
	];
	const judged = (call: Call) => `it opened how AC0001 was judged: ${JSON.stringify(call.args).slice(0, 200)}`;
	const read = bash(show, LATER);
	agent([{ message: NAMED }], transcript([read]));
	assert.equal(why((await replay(first)).out[0]), judged(read));
	assert.equal(why((await replay(second)).out[0]), undefined, "another ticket's review");
	// Other transcripts of the first run, read again as its wake reads it.
	const spoilt = (session: string) => {
		const id = ids().at(-1) ?? "";
		writeFileSync(join(jobs, id, "session", "s.jsonl"), session);
		return why(fake.collect("coordinator.wake", { id })[0]);
	};
	for (const [how, call] of opened) assert.equal(spoilt(transcript([bash("ls", "shop.ts"), call])), judged(call), how);
	const long = bash(`${show} # ${"x".repeat(300)}`, LATER);
	assert.equal(spoilt(transcript([long])), judged(long), "a long call is cut");
	assert.equal(spoilt(`${transcript([read])}{"type":"mess`), judged(read), "a last line cut by a kill");
	const counts: readonly Call[] = [
		bash("cat other-review.md", UNDER),
		bash("cat other-review.md", LONG.slice(0, 199)),
		bash(`ls ${FOLDER}`, "review-1.md\nticket.md"),
		bash("git ls-tree -r --name-only main", `${FOLDER}/review-1.md`),
		{ args: { path: `${FOLDER}/review-1.md` }, output: "no such file", isError: true },
		bash(`cat ${FOLDER}/ticket.md`, "A check that prints PASS or FAIL."),
		bash("cat .agents/arthur/criteria/review.md", "PASS when all hold"),
		bash(`git show main:${OTHER}/review-1.md`, "- Verdict: FAIL"),
		bash("git log --oneline main", "1a2b3c4 AC0002: review PASS\n5d6e7f8 AC0001: in review"),
		grep(FOLDER, "No matches found"),
		bash(`cd ${FOLDER} && ls review-1.md && grep -c FAIL ticket.md`, "review-1.md\n0"),
		bash(`cd ${FOLDER} && ls review-1.md && grep -c PASS ticket.md`, "review-1.md\n0"),
		grep("spec/features", "# spec/features/\n\n## AC0001-shop/\n### ticket.md#0A1B\n*3:- Decided on review-1.md\n\n## AC0002-cart/\n### review-1.md#5B89\n*6:- Verdict: FAIL"),
		grep("spec/features", "# spec/features/AC0002-cart/\n## review-1.md#5B89\n*6:- Verdict: FAIL"),
		bash("git log --stat", " spec/features/AC0001-shop/ticket.md | 2 +\n\n .../review-1.md | 40 ++++\n\n    AC0002: review FAIL"),
		bash("git grep FAIL", "spec/features/AC0001-shop/plan-review-1.md:The check can FAIL."),
		bash("git grep FAIL", "spec/features/AC0001-shop/old_outcome.md:The check can FAIL."),
		bash(`cat ${FOLDER}/ticket.md`, "- The check prints: PASS\nIt never says FAIL"),
	];
	for (const call of counts) assert.equal(spoilt(transcript([call])), undefined, JSON.stringify(call));
	assert.equal(spoilt("null\n"), undefined, "an entry that is no object");
});

test("a run that left no transcript does not count, one that never started its agent included", async (t) => {
	const { agent, replay, second, jobs, ids } = await load(t);
	process.env.PATH = `${dirname(fakeAgent({ steps: [{ message: "PASS" }] }))}${delimiter}${PATH}`;
	assert.match((await replay(second)).out[0] ?? "", /got PASS; \$0\.0000; \S+; does not count: it left no transcript to check$/);
	agent([{ message: "PASS" }]);
	assert.doesNotMatch((await replay(second)).out[0] ?? "", /does not count/);
	assert.deepEqual(globSync("*/session/*.jsonl", { cwd: jobs }), [join(ids()[0] ?? "", "session", "s.jsonl")]);
});

test("the wake tells the owner the result and that nothing follows, for a replay alone", async (t) => {
	const { fake, git, agent, replay, ids, second } = await load(t);
	agent([{ message: "Judged.\n\nFAIL", cost: 0.2 }]);
	const { out } = await replay(second);
	const [id = ""] = ids();
	assert.deepEqual(fake.collect("coordinator.wake", { id, kind: "review-replay" }), [`A replay of an old review: ${out[0]}. File nothing, hand nothing back, merge nothing; arthur prune ${id} frees it.`]);
	const worker = await fake.host.jobs.spawn({ task: "Go." });
	fake.host.jobs.registerKind({ name: "look", readOnly: true, role: "reviewer" });
	const look = await fake.host.jobs.spawn({ task: `Ticket: ${FOLDER}/ticket.md`, kind: "look" });
	for (const job of [worker, look]) await until(`${job.id} to end`, () => fake.host.jobs.list().find((each) => each.id === job.id)?.state === "ended");
	for (const each of [worker.id, look.id, undefined]) assert.deepEqual(fake.collect("coordinator.wake", { id: each }), [undefined], "another kind, on a replay's ticket too");
	const head = (job: { readonly worktree: string }) => git("-C", job.worktree, "rev-parse", "HEAD");
	assert.deepEqual([head(worker), head(look)], [git("rev-parse", "main"), git("rev-parse", "main")], "another kind's worktree is left as it is");
});

test("several commits named run once each, in the set's order", async (t) => {
	const { agent, replay, first, second } = await load(t);
	agent([{ message: "PASS" }]);
	const { out } = await replay(second, first, first.slice(0, 7));
	assert.deepEqual(out.map((line) => line.slice(0, 6)), ["AC0001", "AC0002"]);
});

test("refused before any job: a commit of no replay or under 7 digits, wrong usage, a ticket not on the board, a commit not in the repository", async (t) => {
	const { fake, replay, ids, first, second, main, root } = await load(t);
	const set = `the commits, 7 digits or more of each: ${first.slice(0, 7)} (AC0001), ${second.slice(0, 7)} (AC0002)`;
	assert.deepEqual(await replay(main, first, first.slice(0, 6)), { code: 1, out: [], err: [`no replay of ${main}, ${first.slice(0, 6)}; ${set}`] });
	for (const args of [["--deep"], ["--thinking"]]) {
		const { code, err } = await replay(...args);
		assert.equal(code, 2);
		assert.match(err.join("\n"), /\nusage: arthur review-replay \[<commit>\.\.\.\] \[--thinking <level>\]$/);
	}
	const lost: Replay = { ticket: "AC0001", commit: "a".repeat(40), main, expected: "PASS", words: [] };
	for (const [replays, why] of [
		[[{ ...lost, ticket: "AC0009" }], /AC0009 is not on the board; the replays are of Arthur's own repository$/],
		[[lost], new RegExp(`merge-base ${main} ${lost.commit}\\n.*${lost.commit}`)],
	] as const) {
		const other = fakeHost({ name: "develop", root });
		other.provide("projects", () => [{ name: "acme", path: root, prefix: "AC" }]);
		await other.setup({ setup: (host) => reviewReplay(host, replays) });
		await assert.rejects(Promise.try(() => other.commands[0]?.run({ args: [], project: undefined })), why);
		assert.deepEqual(other.host.jobs.list(), []);
	}
	const task = `Ticket: ${FOLDER}/ticket.md\nCommit: ${first}\n\nIts review said FAIL.`;
	const refused = { message: "refused by develop: a replay's task is what arthur review-replay writes; start it with arthur review-replay <commit>" };
	await assert.rejects(fake.host.jobs.spawn({ task, kind: "review-replay" }), refused);
	await assert.rejects(fake.host.jobs.spawn({ task: "Review it.", kind: "review-replay" }), refused);
	assert.deepEqual(ids(), []);
});

test("another plugin's refusal ends the command with its reason, the results before it printed; warnings go to stderr", async (t) => {
	const { fake, root, agent, replay, git } = await load(t);
	rmSync(join(root, ".agents"), { recursive: true });
	git("commit", "--quiet", "--all", "-m", "no criteria");
	fake.beforeSpawn(({ tickets }) => (tickets[0]?.includes("AC0002") ? "no slot is free" : undefined));
	agent([{ message: "PASS" }]);
	const { code, out, err } = await replay();
	assert.deepEqual([code, out.length], [1, 1]);
	assert.match(err[0] ?? "", /^warning: criteria file \S+review\.md is missing/);
	assert.match(err.at(-1) ?? "", /no slot is free$/);
});

test("a replay whose record is removed while it runs has no result, and the command says so", async (t) => {
	// The record goes while the agent waits, so the command ends before the agent would.
	const { agent, replay, ids, jobs, err, second } = await load(t);
	const gate = join(temporaryFolder(), "gate");
	agent([{ waitFor: gate }, { message: "PASS" }]);
	const running = replay(second);
	await until("the replay's start", () => err.length > 0);
	const [id = ""] = ids();
	await until("its wrapper's log", () => existsSync(join(jobs, id, "log")));
	rmSync(join(jobs, id), { recursive: true, force: true });
	writeFileSync(gate, "");
	assert.deepEqual(await running, { code: 0, out: [`AC0002: no result, the record of ${id} is gone`], err: [`AC0002: started ${id}, model the agent's own, thinking the agent's own`] });
});

test("the checkout runs no hook or fsmonitor of the repository's config and reads no replacement; the reviewer's model and level are named", async (t) => {
	const { fake, root, git, first, second, agent, replay, ids, field } = await load(t);
	const [folder, note] = [temporaryFolder(), join(root, ".git", "ran")];
	for (const name of ["post-checkout", "monitor"]) writeFileSync(join(folder, name), `#!/bin/sh\necho ${name} >> '${note}'\n`, { mode: 0o755 });
	agent([{ message: NAMED }]);
	git("replace", first, second);
	git("config", "core.hooksPath", folder);
	git("config", "core.fsmonitor", join(folder, "monitor"));
	fake.provide("roles.model", () => ({ model: "anthropic/fake", thinking: "high" }));
	const { err } = await replay(first);
	const [id = ""] = ids();
	assert.deepEqual(err, [`AC0001: started ${id}, model anthropic/fake, thinking high`]);
	assert.equal(existsSync(join(field(id, "worktree"), "cart.ts")), false, "the commit itself, not its replacement");
	assert.equal(existsSync(note), false);
});

test("the plugin registers the command with that set, and its summary names every command", async () => {
	const fake = fakeHost({ name: "develop" });
	fake.provide("projects", () => []);
	await fake.setup(develop());
	const command = fake.commands.find((each) => each.name === "review-replay");
	await assert.rejects(Promise.try(() => command?.run({ args: ["0000000"], project: undefined })), { message: `no replay of 0000000; the commits, 7 digits or more of each: ${REPLAYS.map((each) => `${each.commit.slice(0, 7)} (${each.ticket})`).join(", ")}` });
	for (const { name } of fake.commands) assert.ok(summary.includes(`arthur ${name}`), name);
});
