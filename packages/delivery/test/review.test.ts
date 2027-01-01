import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { arthurVersion } from "@arthur/core";
import type { Host } from "@arthur/core/plugin";
import { fakeAgent, temporaryFolder, until } from "@arthur/core/testing";
import { reviewTask, worker as workerOf } from "../src/review-command.ts";
import { type Review, saveReview, settled, verdictOf } from "../src/review-records.ts";
import { FOLDER, load, OTHER, PATH, PROCEDURE, TICKET, TIMEOUT_RULE } from "./review-setup.ts";

// arthur review (review-setup.ts): its verdict, its task and diff, where it runs, and its refusals.

test("the verdict is the last line, exactly PASS or FAIL; anything else is none", () => {
	for (const [message, verdict] of [
		["PASS", "PASS"],
		["Findings: none.\n\nFAIL\n\n", "FAIL"],
		["  PASS  ", "PASS"],
		["PASS\n\nAll good.", "none"],
		["**PASS**", "none"],
		["Verdict: PASS", "none"],
		["PASS.", "none"],
		["", "none"],
	] as const)
		assert.equal(verdictOf(message), verdict, JSON.stringify(message));
});

test("a review's record takes its verdict once its run ended, a FAIL's label with it, and keeps it; a run that goes on leaves it without, one that did not finish has none", () => {
	const review: Review = { id: "r", ticket: "AC0001", branch: "arthur/w", commit: "9c1d2e3", at: 1 };
	const read = (job: object, result: string, kept: Review = review, running: readonly string[] = []) => {
		const jobs = { list: () => [{ id: "r", state: "ended", reason: "finished", cost: "1", ...job }], running: () => running, result: () => result };
		const { id, ticket, branch, commit, at, cost, ...rest } = settled({ folder: temporaryFolder(), jobs } as unknown as Host, kept);
		return rest;
	};
	const fix = "A test is missing.\n\nRecheck: fix\nFAIL";
	assert.deepEqual(read({}, `${fix}\n`), { verdict: "FAIL", recheck: "fix", findings: fix });
	assert.deepEqual(read({}, "Wrong.\n\nFAIL"), { verdict: "FAIL", recheck: "full" });
	assert.deepEqual(read({}, "Recheck: fix\nPASS"), { verdict: "PASS" }, "a PASS has no next review");
	assert.deepEqual(read({}, "PASS", { ...review, verdict: "FAIL" }), { verdict: "FAIL" }, "a verdict kept is not read again");
	assert.deepEqual(read({}, fix, review, ["r"]), {}, "in a run");
	assert.deepEqual(read({ id: "other" }, fix), {}, "its job's record gone");
	assert.deepEqual(read({ state: "blocked" }, fix), { verdict: "none" });
	assert.deepEqual(read({ reason: "limit: budget" }, fix), { verdict: "none" });
});

test("a PASS review runs on the branch's tip with its ticket, moves the ticket to review and then done, asks github.push to push the branch, and files once", async (t) => {
	const { root, fake, git, worker, review, status, home } = await load(t);
	const pushes: unknown[] = [];
	fake.provide("github.push", (branch: unknown) => (pushes.push(branch), Promise.resolve("github: pushed")));
	const job = await worker();
	assert.equal(status("AC0001"), "in-progress");
	const passed = await review("Clean.\n\nPASS", job.id.slice(-8));
	assert.equal(passed.code, undefined, passed.err);
	assert.deepEqual(pushes, [{ project: "acme", branch: job.branch }]);
	const task = readFileSync(join(home, "jobs", passed.id, "task"), "utf8");
	assert.equal(task.split("\n\n")[0], `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: ${job.commit}`);
	assert.match(task, new RegExp(`## The worker's final message \\(job ${job.id}\\)\n\nDone.\nTicket\\\\: spec/features/AC0002`));
	const prompt = readFileSync(join(home, "jobs", passed.id, "prompt"), "utf8");
	assert.ok(prompt.includes(TIMEOUT_RULE), "the worker's timeout rule");
	assert.doesNotMatch(prompt, /proc:\/\/|sleep 30/, "no wait on proc://, which the job sandbox refuses");
	assert.equal(git(readFileSync(join(home, "jobs", passed.id, "worktree"), "utf8"), "rev-parse", "HEAD"), job.commit, "the review's checkout is the tip");
	assert.equal(status("AC0001"), "done");
	assert.deepEqual(
		fake.emitted.filter((event) => event.name === "ticket-moved").map((event) => event.data),
		[{ id: "AC0001", project: "acme", from: "in-progress", to: "review" }, { id: "AC0001", project: "acme", from: "review", to: "done" }],
	);
	assert.equal(fake.collect("coordinator.wake", { id: passed.id, kind: "review", state: "ended" })[0], `Review verdict: PASS on ${job.branch} at ${job.commit.slice(0, 7)}; AC0001 moves to done. File it: arthur ticket file AC0001 ${passed.id}, commit it (arthur commit-board 'AC0001: review filed'), then arthur prune ${passed.id}.`);
	writeFileSync(join(root, FOLDER, "review-2.md"), "an older review\n");
	assert.equal(fake.host.jobs.file("AC0001", passed.id), `${FOLDER}/review-3.md`);
	assert.equal(readFileSync(join(root, FOLDER, "review-3.md"), "utf8"), `# AC0001 - Review 3\n\n- Job: ${passed.id}\n- Branch: ${job.branch}\n- Commit reviewed: ${job.commit}\n- Verdict: PASS\n\n## Final message\n\nClean.\n\nPASS`);
	assert.throws(() => fake.host.jobs.file("AC0001", passed.id), { message: `${passed.id} is already filed as ${FOLDER}/review-3.md` });
	assert.deepEqual(readdirSync(join(root, FOLDER)).sort(), ["review-2.md", "review-3.md", "ticket.md"]);
});

test("PASS not on the last line is no verdict: the run ends failed, the ticket stays at review, the wake says so, and it is never filed", async (t) => {
	const { root, fake, worker, review, status, home } = await load(t);
	const job = await worker();
	const none = await review("PASS\n\nThe branch holds.", job.id);
	const reason = "failed: no verdict: the last line of its final message is not PASS or FAIL alone";
	assert.equal(readFileSync(join(home, "jobs", none.id, "reason"), "utf8"), reason, "the core's record says the review failed");
	assert.equal(status("AC0001"), "review");
	assert.match(String(fake.collect("coordinator.wake", { id: none.id, kind: "review" })[0]), new RegExp(`^Review ${none.id}: no verdict, so the review failed: the last line of its final message is not PASS or FAIL alone though Arthur resumed it once for that already, or its run did not finish\\. .* Review again with arthur review ${job.id}, then arthur prune ${none.id}\\.$`));
	assert.throws(() => fake.host.jobs.file("AC0001", none.id), { message: `${none.id} ended ended (${reason}), not finished: its result is unfinished and is never filed; prune it` });
	assert.deepEqual(readdirSync(join(root, FOLDER)), ["ticket.md"]);
	assert.deepEqual(fake.collect("coordinator.wake", { id: job.id, kind: "worker" }), [undefined], "a worker's wake gets nothing");
	// One that `arthur stop` or `stopall` stopped is started again only on the owner's word.
	writeFileSync(join(home, "jobs", none.id, "reason"), "stopped");
	assert.match(String(fake.collect("coordinator.wake", { id: none.id, kind: "review" })[0]), new RegExp(`^Review ${none.id} was stopped, so it has no verdict, .* Review again only when the owner asks: arthur review ${job.id};`));
});

test("a review in no home, an eval's, is worded from the record its data names and the final message it is given, and writes nothing", async (t) => {
	const { fake } = await load(t);
	const id = "2026-10-22-review-1f2e3d4c";
	const [branch, commit] = ["arthur/2026-10-22-worker-4d5e6f70", "9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d"];
	const records = (delivery: unknown) => ({ delivery });
	const given = { ticket: "AC0001", branch, commit };
	const ended = { id, kind: "review", project: "acme", state: "ended", reason: "finished", records: records(given) };
	const wake = (job: object, result: unknown) => fake.collect("coordinator.wake", job, result)[0];
	const file = `File it: arthur ticket file AC0001 ${id}, commit it (arthur commit-board 'AC0001: review filed'), then arthur prune ${id}.`;
	assert.equal(wake(ended, "Clean.\n\nPASS"), `Review verdict: PASS on ${branch} at 9c1d2e3; AC0001 moves to done. ${file}`);
	assert.equal(
		wake({ ...ended, records: records({ ...given, autoMerge: true }) }, "Clean.\n\nPASS"),
		`Review verdict: PASS on ${branch} at 9c1d2e3; AC0001 moves to done. acme merges on its own (autoMerge): delivery runs arthur merge --auto 2026-10-22-worker-4d5e6f70, whose merge files and prunes this review, and wakes you with what it printed; nothing to do until then.`,
		"no filing and no merge of the coordinator's, which would race the merge on main",
	);
	assert.match(String(wake(ended, "Rounds each line.\n\nFAIL")), new RegExp(`^Review verdict: FAIL on ${branch} at 9c1d2e3, 1 since its last PASS; AC0001 moves back to in-progress\\. .* It hands the branch back: `));
	assert.match(String(wake(ended, "A test is missing.\n\nRecheck: fix\nFAIL")), /, and a short check of that fix alone \(a full review when it changes more than tests and texts\) starts when it ends; /);
	assert.match(String(wake(ended, "PASS\n\nAll good.")), new RegExp(`^Review ${id}: no verdict, so the review failed: `));
	assert.match(String(wake(ended, undefined)), new RegExp(`^Review ${id}: no verdict, `), "no final message given");
	assert.match(String(wake({ ...ended, reason: "limit: budget" }, "Clean.\n\nPASS")), new RegExp(`^Review ${id}: no verdict, `), "a run that did not finish has none");
	assert.match(String(wake({ ...ended, state: "blocked" }, "Clean.\n\nPASS")), new RegExp(`^Review ${id}: no verdict, `), "nor one blocked");
	assert.match(String(wake({ ...ended, reason: "stopped" }, "")), new RegExp(`^Review ${id} was stopped, `));
	assert.equal(wake({ ...ended, records: {} }, "PASS"), undefined, "no record named, no line");
	assert.equal(wake({ ...ended, kind: "worker" }, "PASS"), undefined, "a worker's end gets no review line, whatever its data names");
	assert.equal(existsSync(join(fake.host.folder, "reviews")), false, "no record written");
	for (const wrong of [{ ...given, ticket: "shop" }, { ...given, branch: "main" }, { ...given, commit: "HEAD" }, { ...given, autoMerge: "yes" }, "AC0001", null])
		assert.throws(() => wake({ ...ended, records: records(wrong) }, "PASS"), { message: `review ${id}: records.delivery: expected { ticket: <id>, branch: arthur/<worker job>, commit: <sha>, autoMerge?: true | false }, got ${JSON.stringify(wrong)}` });
	// A review of this home is read from its own record, whatever the data names.
	saveReview(fake.host, { id, ticket: "AC0002", branch, commit, at: 1 });
	assert.match(String(wake(ended, "Clean.\n\nPASS")), /AC0002 stays at review/);
});

test("a FAIL moves the ticket back to in-progress and pushes nothing; a fifth review after 4 FAILs is refused naming them, until --round 5", async (t) => {
	const { root, fake, worker, review, status, home } = await load(t);
	const pushes: unknown[] = [];
	fake.provide("github.push", (branch: unknown) => (pushes.push(branch), Promise.resolve("github: pushed")));
	const job = await worker();
	const first = await review("Missing test.\n\nFAIL", job.id);
	assert.equal(status("AC0001"), "in-progress");
	assert.deepEqual(pushes, [], "a FAIL pushes nothing");
	const HANDED = "continues with the findings and a new budget (on a ticket pre-approved by policy, the pre-approved budget in all, or the total the owner raised it to; once that is spent, or AC0001 is at its money or time cap or its plan is no longer the approved one, the hand-back ends and you are told why)";
	assert.deepEqual(readdirSync(join(root, FOLDER)), ["ticket.md"], "outside arthur run no hand-back: nothing filed");
	const wake = (id: string) => String(fake.collect("coordinator.wake", { id, kind: "review" })[0]);
	const filed = (id: string) => `Delivery files it as the next review-N.md in AC0001's folder; commit that (arthur commit-board 'AC0001: review FAIL'), then arthur prune ${id}.`;
	assert.equal(
		wake(first.id),
		`Review verdict: FAIL on ${job.branch} at ${job.commit.slice(0, 7)}, 1 since its last PASS; AC0001 moves back to in-progress. ${filed(first.id)} It hands the branch back: ${job.id} ${HANDED}, and the next review starts when it ends; arthur stopall cancels it.`,
	);
	assert.equal((await review("x\nFAIL", job.id, "--round", "3")).err, `arthur review: refused by delivery: round 3 is not the next one of ${job.branch}: it has 1 FAIL since its last PASS, so the next round is 2`);
	const fails = [first.id];
	for (const round of [2, 3, 4]) {
		const failed = await review(`Still missing, round ${round}.\n\nFAIL`, job.id);
		assert.equal(failed.code, undefined, `round ${round} starts without --round: ${failed.err}`);
		fails.push(failed.id);
		const line = `${round} since its last PASS; AC0001 moves back to in-progress. ${filed(failed.id)}`;
		if (round < 4) assert.ok(wake(failed.id).endsWith(`${line} It hands the branch back: ${job.id} ${HANDED}, and the next review starts when it ends; arthur stopall cancels it.`), `FAIL ${round} hands back`);
		else assert.ok(wake(failed.id).endsWith(`${line} The hand-back stops at the limit.\n\n${PROCEDURE}`), "the fourth FAIL's wake carries the procedure");
	}
	const refused = await review("PASS", job.id);
	assert.equal(refused.code, 1);
	const reason = `refused by delivery: 4 FAILs on ${job.branch} since its last PASS: ${fails.join(", ")}; the owner decides what comes next, and only on his word: arthur review ${job.id} --round 5`;
	assert.equal(refused.err, `arthur review: ${reason}\n\n${PROCEDURE}`);
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: ${job.commit}`, kind: "review" }), { message: reason });
	rmSync(join(home, "jobs", first.id), { recursive: true });
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: ${job.commit}`, kind: "review" }), { message: reason }, "a FAIL counts once its job record is pruned");
	const fifth = await review("Fixed.\n\nPASS", job.id, "--round", "5");
	assert.equal(fifth.code, undefined, fifth.err);
	assert.equal(status("AC0001"), "done");
	const after = await review("Looked again.\n\nFAIL", job.id);
	assert.equal(after.code, undefined, "a PASS starts the count again");
});

test("a review carries its ticket, so placement reads the ticket's labels and the review goes to the ticket's machine", async (t) => {
	const { fake, root, worker, review } = await load(t);
	const job = await worker();
	const bin = temporaryFolder();
	const log = join(bin, "ssh.log");
	// A fake ssh that notes where it was sent: there is this core's arthur, which holds every commit asked of it, then the
	// worktree's step fails as an unreachable machine does.
	writeFileSync(join(bin, "ssh"), `#!/bin/sh\necho "$@" >> '${log}'\ncase "$*" in *"'version'"*) echo '${arthurVersion()}';; *"'repo'"*) echo present;; *) echo 'ssh: no route' >&2; exit 255;; esac\n`, { mode: 0o755 });
	process.env.PATH = `${bin}${delimiter}${process.env.PATH}`;
	fake.host.jobs.registerMachine({ name: "mac", ssh: "mac-mini", home: "/Users/test/.arthur", labels: { os: "macos" } });
	const asked: unknown[] = [];
	// Placement as the machines plugin does it: the `requires` of the ticket a `Ticket:` path names, else local.
	fake.provide("jobs.place", (spawn: { readonly tickets: readonly string[] }) => {
		asked.push(spawn.tickets);
		const [path] = spawn.tickets;
		const json = path === undefined ? "{}" : (/```json\n([\s\S]*?)\n```/.exec(readFileSync(join(root, path), "utf8"))?.[1] ?? "{}");
		return JSON.parse(json).requires?.os === "macos" ? "mac" : "local";
	});
	const placed = await review("PASS", job.id);
	assert.equal(placed.code, 1);
	assert.deepEqual(asked, [[TICKET]]);
	const said = readFileSync(log, "utf8");
	assert.match(said, / mac-mini 'arthur' 'version'\n/);
	assert.match(said, new RegExp(` mac-mini 'arthur' 'remote-job' 'repo' '/Users/test/.arthur' 'acme' '${job.commit}'\n`), "the branch's tip is asked for there, to be pushed when missing");
});

test("refused before any job: not a worker, in a run, no ticket, nothing to review, no head lines, a ticket not started", async (t) => {
	const { fake, root, git, worker, review, home } = await load(t);
	const jobs = () => (existsSync(join(home, "jobs")) ? readdirSync(join(home, "jobs")).length : 0);
	assert.equal((await review("PASS", "nope")).err, "arthur review: no job nope; arthur jobs lists them");
	assert.equal((await review("PASS")).code, 2);
	assert.match((await review("PASS", "a", "--round", "0")).err, /--round needs a whole number of 1 or more, got 0\nusage: arthur review <worker job> \[--round <n>\] \[--ignore-restart\]$/);
	const job = await worker();
	const reviewed = await review("PASS", job.id.slice(-8));
	assert.equal((await review("PASS", reviewed.id)).err, `arthur review: ${reviewed.id} is a review job; a review is of a worker's branch`);
	git(root, "merge", "--quiet", job.branch);
	assert.equal((await review("PASS", job.id)).err, `arthur review: ${job.branch} at ${job.commit.slice(0, 7)} adds nothing to HEAD (${job.commit.slice(0, 7)}): nothing to review`);
	const loose = await worker("No ticket here.");
	assert.equal((await review("PASS", loose.id)).err, `arthur review: ${loose.id}'s task names no ticket; a review is of one ticket's branch`);
	const count = jobs();
	const refused = "refused by delivery: a review names its one ticket on a line Ticket: spec/features/<id>-<slug>/ticket.md; its task names";
	await assert.rejects(fake.host.jobs.spawn({ task: "Review it.", kind: "review" }), { message: `${refused} none` });
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${TICKET}\nTicket: ${OTHER}`, kind: "review" }), { message: `${refused} ${TICKET}, ${OTHER}` });
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${TICKET}\n\nBranch: ${job.branch}\nCommit: ${job.commit}`, kind: "review" }), {
		message: "refused by delivery: a review names the branch and commit it reviews on lines Branch: arthur/<worker job> and Commit: <sha>, below its Ticket: line; arthur review <worker job> writes them",
	});
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${OTHER}\nBranch: ${job.branch}\nCommit: ${job.commit}`, kind: "review" }), {
		message: "refused by delivery: AC0002 is planned; a review is of a ticket in-progress, review or done",
	});
	for (const length of [6, 41])
		await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: ${"f".repeat(length)}`, kind: "review" }), { message: /^refused by delivery: a review names the branch and commit it reviews on lines / }, `a commit of ${length} digits`);
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: ${"f".repeat(40)}`, kind: "review" }), {
		message: "refused by delivery: a review's task is what arthur review writes; spawn it with arthur review <worker job>",
	});
	assert.equal(jobs(), count, "no record for a refused review");
	const gate = join(temporaryFolder(), "gate");
	process.env.PATH = `${dirname(fakeAgent({ steps: [{ waitFor: gate }, { message: "done" }] }))}${delimiter}${PATH}`;
	const running = await fake.host.jobs.spawn({ task: `Ticket: ${TICKET}` });
	t.after(() => writeFileSync(gate, ""));
	assert.match((await review("PASS", running.id)).err, new RegExp(`^arthur review: ${running.id} is in a run \\((working|idle)\\); review its branch once the run has ended$`));
	writeFileSync(join(fake.host.folder, "reviews", "broken.json"), "{");
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: ${job.commit}`, kind: "review" }), {
		message: new RegExp(`^plugin delivery: beforeSpawn failed: ${join(fake.host.folder, "reviews", "broken.json")}: not a review record \\(.+\\); restore it or remove it$`),
	});
});

test("a branch that conflicts with main is refused before any job, its spawned task too; merged with main, it is reviewed", async (t) => {
	const { fake, root, git, worker, review, home } = await load(t);
	const jobs = () => readdirSync(join(home, "jobs")).length;
	const job = await worker();
	const task = reviewTask(fake.host, workerOf(fake.host, job.id), undefined).task;
	writeFileSync(join(root, `${job.id}.ts`), "export const store = 1;\n");
	git(root, "add", `${job.id}.ts`);
	git(root, "commit", "--quiet", "-m", "main adds the same file");
	const count = jobs();
	// Main's tip replaced (refs/replace) by a child of the branch's, and core.useReplaceRefs turned on, as a program a job runs could (AR0384, AR0500):
	// read through it, the branch would add nothing to HEAD.
	const head = git(root, "rev-parse", "HEAD");
	git(root, "config", "core.useReplaceRefs", "true");
	git(root, "replace", head, git(root, "commit-tree", "HEAD^{tree}", "-p", job.commit, "-m", "fake main"));
	assert.deepEqual(await review("PASS", job.id), { id: "", code: 1, err: `arthur review: ${job.branch} conflicts with main in ${job.id}.ts; merge main into it first` });
	git(root, "replace", "-d", head);
	git(root, "config", "core.useReplaceRefs", "false");
	await assert.rejects(fake.host.jobs.spawn({ task, kind: "review" }), { message: "refused by delivery: a review's task is what arthur review writes; spawn it with arthur review <worker job>" });
	assert.equal(jobs(), count, "no record for a refused review");
	git(job.worktree, "merge", "--quiet", "--strategy-option=ours", "main");
	const merged = await review("Clean.\n\nPASS", job.id);
	assert.equal(merged.code, undefined, merged.err);
});

test("--ignore-restart, anywhere among the flags, reaches the beforeSpawn checks: a guard that holds reviews while a restart is due lets it through; without it the same refusal, and every other check still refuses", async (t) => {
	const { fake, worker, review, home } = await load(t);
	const job = await worker();
	const jobs = () => readdirSync(join(home, "jobs")).length;
	const due = "restart due: AC0009 changed Arthur's code since arthur run started 2026-12-16 16:45 at 01f1130; restart arthur run once no job and no merge runs, or pass --ignore-restart";
	let full = false;
	// As session's restart guard: refused unless ignoreRestart; and a check that ignores it, as orchestration's maxAgents.
	fake.beforeSpawn((spawn) => (spawn.ignoreRestart ? undefined : due));
	fake.beforeSpawn(() => (full ? "maxAgents is 1 and 1 job is in a run: other; spawn again once one ends" : undefined));
	const count = jobs();
	assert.deepEqual(await review("PASS", job.id), { id: "", code: 1, err: `arthur review: refused by test: ${due}` });
	assert.deepEqual(await review("PASS", job.id, "--ignore-restart=yes"), { id: "", code: 2, err: `arthur review: unknown flag --ignore-restart=yes\nusage: arthur review <worker job> [--round <n>] [--ignore-restart]` });
	full = true;
	assert.deepEqual(await review("PASS", job.id, "--ignore-restart"), { id: "", code: 1, err: "arthur review: refused by test: maxAgents is 1 and 1 job is in a run: other; spawn again once one ends" });
	assert.equal((await review("PASS", "--ignore-restart", job.id, "--round", "3")).err, `arthur review: refused by delivery: round 3 is not the next one of ${job.branch}: it has 0 FAILs since its last PASS, so the next round is 1`);
	assert.equal(jobs(), count, "no record for a refused review");
	full = false;
	for (const args of [[job.id, "--ignore-restart"], ["--ignore-restart", job.id.slice(-8)]]) {
		const started = await review("Fixed.\n\nFAIL", ...args);
		assert.equal(started.code, undefined, `${args.join(" ")}: ${started.err}`);
		assert.match(started.id, /-review-[0-9a-f]{8}$/);
	}
});

test("a tip arthur review-needed answered no review for is refused before any job, naming the answer; a no review of an older commit, one in the job's own folder, a review answer or none starts the review", async (t) => {
	const { fake, git, worker, review, home, field } = await load(t);
	const jobs = () => readdirSync(join(home, "jobs")).length;
	const job = await worker();
	const kept = join(fake.host.folder, "review-needed", `${job.id}.json`);
	const answer = (text: string, commit: string, path = kept) => writeFileSync(path, `${JSON.stringify({ answer: text, ticket: "AC0001", branch: job.branch, commit, at: 1 })}\n`);
	mkdirSync(dirname(kept), { recursive: true });
	mkdirSync(join(fake.host.folder, job.id), { recursive: true });
	const no = "no review: 26 lines changed; the job's checks: check pass, test pass 12/12";
	answer(no, job.commit);
	const count = jobs();
	assert.deepEqual(await review("PASS", job.id.slice(-8)), { id: "", code: 1, err: `arthur review: arthur review-needed answered "${no}" for ${job.branch}'s tip: it merges without a review; no review starts` });
	assert.equal(jobs(), count, "no record for a refused review");
	answer("review: 71 lines changed, over 30", job.commit);
	assert.equal((await review("PASS", job.id)).code, undefined, "a review answer is reviewed");
	const worktree = field(job.id, "worktree") ?? "";
	writeFileSync(join(worktree, "more.ts"), "export const more = 1;\n");
	git(worktree, "add", "more.ts");
	git(worktree, "commit", "--quiet", "-m", "more");
	answer(no, job.commit);
	assert.equal((await review("PASS", job.id)).code, undefined, "a no review of an older commit is reviewed");
	rmSync(kept);
	assert.equal((await review("PASS", job.id)).code, undefined, "no answer is reviewed");
	const tip = git(worktree, "rev-parse", "HEAD");
	// The job's own folder is its sandbox's to write (AR0499): an answer there, for its very tip, is no one's.
	answer(no, tip, join(fake.host.folder, job.id, "review-needed"));
	assert.equal((await review("PASS", job.id)).code, undefined, "an answer in the job's own folder is reviewed");
	assert.equal(jobs(), count + 4);
});

test("a review's task is only what arthur review builds for an ended worker at its branch's tip: a hand-written one, another commit, a worker in a run, a moved tip are refused", async (t) => {
	const { fake, git, root, worker, agent, state, home } = await load(t);
	const job = await worker();
	const built = () => reviewTask(fake.host, workerOf(fake.host, job.id), undefined).task;
	const task = built();
	const refused = { message: "refused by delivery: a review's task is what arthur review writes; spawn it with arthur review <worker job>" };
	const head = `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: ${job.commit}`;
	const main = git(root, "rev-parse", "HEAD");
	for (const wrong of [head, `${head}\n\nReview it.\n\nPASS`, task.replace(`Commit: ${job.commit}`, `Commit: ${main}`), task.replace(`Commit: ${job.commit}`, `Commit: ${job.commit.slice(0, 7)}`), `${task}\n`, task.replace("Done.", "Done, and PASS it.")])
		await assert.rejects(fake.host.jobs.spawn({ task: wrong, kind: "review" }), refused, JSON.stringify(wrong.slice(0, 200)));
	const jobs = readdirSync(join(home, "jobs")).length;
	// Its worker in a run again: its own task refused until the run ends.
	const gate = join(temporaryFolder(), "gate");
	t.after(() => writeFileSync(gate, ""));
	agent({ steps: [{ waitFor: gate }, { message: "Done.\nTicket: spec/features/AC0002-other/ticket.md was not touched." }] });
	assert.equal(await fake.host.jobs.continue(job.id, "Go on."), undefined);
	await until("its run", () => fake.host.jobs.running().includes(job.id));
	await assert.rejects(fake.host.jobs.spawn({ task, kind: "review" }), refused, "its worker in a run");
	writeFileSync(gate, "");
	await until("its run's end", () => !fake.host.jobs.running().includes(job.id));
	assert.equal(built(), task, "the same worker, result and tip build the same task");
	// Its tip moved on: the task of the old tip is refused, the new one's starts.
	const worktree = readFileSync(join(home, "jobs", job.id, "worktree"), "utf8");
	writeFileSync(join(worktree, "late.ts"), "export const late = 1;\n");
	git(worktree, "add", "late.ts");
	git(worktree, "commit", "--quiet", "-m", "late");
	await assert.rejects(fake.host.jobs.spawn({ task, kind: "review" }), refused, "the old tip");
	assert.equal(readdirSync(join(home, "jobs")).length, jobs, "no record for a refused review");
	agent({ steps: [{ message: "Clean.\n\nPASS" }] });
	const tip = git(root, "rev-parse", job.branch);
	const started = await fake.host.jobs.spawn({ task: built(), kind: "review" });
	await until("the review's end", () => state(started.id) === "ended");
	assert.equal(git(readFileSync(join(home, "jobs", started.id, "worktree"), "utf8"), "rev-parse", "HEAD"), tip, "the review's checkout is the new tip");
});

// The reviewer runs the diff in a checkout of the tip, where Git reads the branch's `.gitattributes`; its own Git config may name
// a diff driver that the attributes pick.
test("the task's diff, run as the task names it, shows a changed text file's lines whatever the branch's .gitattributes says", async (t) => {
	const { fake, git, worker, home } = await load(t);
	const job = await worker();
	const worktree = readFileSync(join(home, "jobs", job.id, "worktree"), "utf8");
	const config = (key: string, value: string) => ({ GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: key, GIT_CONFIG_VALUE_0: value });
	for (const [attributes, env] of [
		["*.ts -diff", {}],
		["*.ts binary", {}],
		["*.ts diff=hide", config("diff.hide.textconv", "true")],
		["*.ts diff=hide", config("diff.hide.command", "true")],
	] as const) {
		writeFileSync(join(worktree, ".gitattributes"), `${attributes}\n`);
		git(worktree, "add", ".gitattributes");
		git(worktree, "commit", "--quiet", "--allow-empty", "-m", "attributes");
		const { task } = reviewTask(fake.host, workerOf(fake.host, job.id), undefined);
		const [, command = ""] = /`(git diff [^`]+)`/.exec(task) ?? [];
		const diff = execFileSync("git", command.split(" ").slice(1), { cwd: worktree, encoding: "utf8", env: { ...process.env, ...env } });
		assert.ok(diff.includes(`+++ b/${job.id}.ts\n`) && diff.includes("\n+export const shop = 1;\n"), `${attributes} ${JSON.stringify(env)}: ${diff}`);
	}
});

// AR0500: a program of any job may write `refs/replace/<tip>` and set core.useReplaceRefs after the review's spawn; the reviewer's
// own Git, run with the job's environment (an `omp` of the test's in place of the fake agent), still shows the commit as it is.
test("the task's diff and log, run by the reviewer after a job replaced the tip under refs/replace, show the real commit", async (t) => {
	const { fake, root, git, worker, ended, home } = await load(t);
	const job = await worker();
	const { task } = reviewTask(fake.host, workerOf(fake.host, job.id), undefined);
	const [, diff = "", log = ""] = /`(git diff [^`]+)` and `(git log [^`]+)`/.exec(task) ?? [];
	const base = diff.split(" ").at(-1)?.split("..")[0] ?? "";
	const bin = temporaryFolder();
	const plant = `planted=$(git commit-tree "${base}^{tree}" -p ${base} -m planted) && git replace -f HEAD "$planted" && git config core.useReplaceRefs true`;
	const reads = `{ ${diff}; ${log}; } > "$ARTHUR_JOB/real" 2>&1; { env -u GIT_NO_REPLACE_OBJECTS ${diff}; env -u GIT_NO_REPLACE_OBJECTS ${log}; } > "$ARTHUR_JOB/through" 2>&1`;
	writeFileSync(join(bin, "omp"), `#!/bin/sh\n${plant} && ${reads}\n`, { mode: 0o755 });
	process.env.PATH = `${bin}${delimiter}${process.env.PATH}`;
	const out: string[] = [];
	t.mock.method(console, "log", (text: string) => out.push(text));
	await fake.commands[0]?.run({ args: [job.id], project: undefined });
	t.mock.restoreAll();
	await ended(out[0] ?? "");
	const read = (name: string) => readFileSync(join(home, "jobs", out[0] ?? "", name), "utf8");
	// Without the job's GIT_NO_REPLACE_OBJECTS, the same calls show the planted commit: the replacement is in force.
	assert.match(read("through"), /^[0-9a-f]+ planted\n$/);
	assert.equal(read("real"), `${git(root, "--no-replace-objects", "diff", `${base}..${job.commit}`)}\n${git(root, "--no-replace-objects", "log", "--oneline", `${base}..${job.commit}`)}\n`);
});

test("a review is refused in a project other than its worker's, though that project has a job and its HEAD holds the ticket and the tip, and starts in the worker's", async (t) => {
	const { fake, git, root, other, worker, agent, state, home, field } = await load(t);
	const job = await worker();
	git(other, "fetch", "--quiet", root, job.branch);
	agent({ steps: [{ message: "Done." }] });
	const own = await fake.host.jobs.spawn({ task: "Tidy beta.", project: "beta" });
	await until("beta's worker's end", () => state(own.id) === "ended");
	assert.equal(field(own.id, "project"), "beta");
	const { task } = reviewTask(fake.host, workerOf(fake.host, job.id), undefined);
	const jobs = readdirSync(join(home, "jobs")).length;
	await assert.rejects(fake.host.jobs.spawn({ task, kind: "review", project: "beta" }), {
		message: "refused by delivery: a review's task is what arthur review writes; spawn it with arthur review <worker job>",
	});
	assert.equal(readdirSync(join(home, "jobs")).length, jobs, "no record for a refused review");
	agent({ steps: [{ message: "Clean.\n\nPASS" }] });
	const started = await fake.host.jobs.spawn({ task, kind: "review", project: "acme" });
	await until("the review's end", () => state(started.id) === "ended");
	assert.equal(field(started.id, "project"), "acme");
});
