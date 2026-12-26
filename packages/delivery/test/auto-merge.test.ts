import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { type AgentRun, fakeAgent, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { ciWaits } from "../src/ci-wait.ts";
import { delivery } from "../src/delivery.ts";
import { saveReview } from "../src/review-records.ts";
import { fakeNpm } from "./fake-npm.ts";

const PATH = process.env.PATH ?? "";
const TEST_JS = 'console.log("ℹ tests 1\\nℹ pass 1");\n';
const PACKAGE = JSON.stringify({ scripts: { check: 'node -e ""', test: "node test.js" } });
const T0 = "2026-01-01T00:00:00Z";
const TICKETS = 9;

// The run that built a branch as `github.ci` answers it (the github plugin's Run of GitHub's "List workflow runs for a
// workflow", every field, with `below`).
type CiRun = { id: number; attempt: number; sha: string; branch: string; status: string; conclusion: string | null; url: string; startedAt: string | null; below: number };
const ciRun = (sha: string, branch: string, more: Partial<CiRun> = {}): CiRun => ({ id: 7, attempt: 1, sha, branch, status: "completed", conclusion: "success", url: "https://github.com/acme/shop/actions/runs/7", startedAt: T0, below: 0, ...more });

// The repository `acme` (prefix AC), tickets AC0001 to AC0009 planned, its vision, a CI workflow and package.json with its
// checks, and `project` as more keys of its entry in the list (`autoMerge` on by default), which `set` replaces. With `github`,
// the test provides `github.ci`, answering `ci` (an Error rejects), and `github.cancel`, answering `cancelled`; each request
// noted. `worker(n, files)` runs a worker on AC000n that commits `files`; `review(job, message)` a review ending on `message`;
// `merge(...args)` runs `arthur merge` as the CLI does.
async function load(t: TestContext, github = true) {
	const root = join(temporaryFolder(), "acme");
	const files: Record<string, string> = { "package.json": PACKAGE, "test.js": TEST_JS, "README.md": "# acme\n", "spec/vision.md": "# Acme\n", ".github/workflows/ci.yml": "on: push\n" };
	const ids = Array.from({ length: TICKETS }, (_, at) => `AC000${at + 1}`);
	for (const id of ids) files[`spec/features/${id}-t/ticket.md`] = `# ${id} - T\n\n\`\`\`json\n{ "id": "${id}" }\n\`\`\`\n`;
	files["spec/build.json"] = JSON.stringify(ids.map((id) => ({ id, title: `T ${id}`, status: "planned", path: `spec/features/${id}-t/ticket.md`, updated: T0 })));
	const git = (at: string, ...args: string[]) => execFileSync("git", ["-C", at, ...args], { encoding: "utf8" }).trim();
	const write = (at: string, changes: Readonly<Record<string, string>>) => {
		for (const [path, text] of Object.entries(changes)) {
			mkdirSync(dirname(join(at, path)), { recursive: true });
			writeFileSync(join(at, path), text);
		}
	};
	write(root, files);
	git(root, "init", "--quiet", "--initial-branch=main");
	// Repo-local, so `arthur merge`'s own `git merge` has an identity on a runner with no global one.
	git(root, "config", "user.name", "t");
	git(root, "config", "user.email", "t@example.com");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "first");
	// A merge, so no commit has code since one (`arthur merge --help`, AR0361).
	git(root, "merge", "--quiet", "--no-ff", "-m", "Take main as it is", git(root, "commit-tree", "-p", "HEAD", "-m", "main as it is", "HEAD^{tree}"));
	t.after(() => {
		process.env.PATH = PATH;
	});
	const fake = fakeHost({ name: "delivery", root });
	let project: Record<string, unknown> = { autoMerge: true };
	// `autoMerge` is the project's piece, `delivery.project({ autoMerge })`; the rest is the project's own.
	fake.provide("projects", () => [(({ autoMerge, ...own }) => ({ name: "acme", path: root, prefix: "AC", ...own, pieces: autoMerge === undefined ? {} : delivery.project({ autoMerge: autoMerge as boolean }) }))(project)]);
	fake.provide("projects.install", () => "");
	// The owner's decision of a plain merge, AC-D1 alone, each request noted; `--auto` never asks it.
	const owner: unknown[] = [];
	fake.provide("decision.owner", (asked: { readonly id: string }) => (owner.push(asked), asked.id === "AC-D1" ? "" : `${asked.id} is not the owner's`));
	const asked: unknown[] = [];
	const cancels: unknown[] = [];
	const answers: { ci: CiRun | undefined | Error; cancelled: string | Error } = { ci: undefined, cancelled: "github: cancel of run 7 of acme/shop asked" };
	if (github) {
		fake.provide("github.ci", async (request: unknown) => {
			asked.push(request);
			if (answers.ci instanceof Error) throw answers.ci;
			return answers.ci;
		});
		fake.provide("github.cancel", async (request: unknown) => {
			cancels.push(request);
			if (answers.cancelled instanceof Error) throw answers.cancelled;
			return answers.cancelled;
		});
	}
	const plugin = delivery();
	await fake.setup(plugin);
	t.after(() => plugin.stop?.());
	const home = dirname(fake.host.folder);
	const ended = async (id: string) => {
		const state = join(home, "jobs", id, "state");
		await until(`${id} to end`, () => existsSync(state) && readFileSync(state, "utf8") === "ended");
		fake.emit("job-ended", { id, state: "ended" });
	};
	// The checks on main run through the fake `npm` of fake-npm.ts, `npm()` its calls.
	const bin = temporaryFolder();
	const npm = fakeNpm(bin);
	const agent = (run: AgentRun) => {
		process.env.PATH = [dirname(fakeAgent(run)), bin, PATH].join(delimiter);
	};
	const commit = (worktree: string, changes: Readonly<Record<string, string>>, ...rename: string[]) => {
		write(worktree, changes);
		if (rename.length > 0) git(worktree, "mv", ...rename);
		git(worktree, "add", "--all");
		git(worktree, "commit", "--quiet", "-m", `change ${[...Object.keys(changes), ...rename].join(" ")}`);
		return git(worktree, "rev-parse", "HEAD");
	};
	const worker = async (ticket: number, changes: Readonly<Record<string, string>> = { [`shop${ticket}.ts`]: "export const shop = 1;\n" }, ...rename: string[]) => {
		agent({ steps: [{ message: "Done." }] });
		const job = await fake.host.jobs.spawn({ task: `Ticket: spec/features/AC000${ticket}-t/ticket.md` });
		await ended(job.id);
		return { id: job.id, branch: job.branch ?? "", worktree: job.worktree, tip: commit(job.worktree, changes, ...rename) };
	};
	const run = async (name: string, args: readonly string[]) => {
		const [out, err] = [[] as string[], [] as string[]];
		t.mock.method(console, "log", (text: string) => out.push(text));
		t.mock.method(console, "error", (text: string) => err.push(text));
		const code = await Promise.try(() => fake.commands.find((each) => each.name === name)?.run({ args, project: undefined })).catch((error: Error) => (err.push(`arthur ${name}: ${error.message}`), 1));
		t.mock.restoreAll();
		return { code, out: out.join("\n"), err: err.join("\n") };
	};
	const review = async (job: string, message: string) => {
		// The worker's checks passed on its tip, as delivery's extension records them, so a review starts (AR0580).
		const tip = git(root, "rev-parse", `arthur/${job}`);
		mkdirSync(join(fake.host.folder, job), { recursive: true });
		writeFileSync(join(fake.host.folder, job, "checks"), `check pass ${tip} clean\ntest pass 1/1 ${tip} clean\n`);
		agent({ steps: [{ message }] });
		const { out } = await run("review", [job]);
		await ended(out);
		return out;
	};
	const messages = () => fake.emitted.filter((event) => event.name === "coordinator-message").map((event) => (event.data as { readonly text: string }).text);
	// The project each names, so the project's lead gets one whose job has no owner (orchestration, roadmap 86 and 117).
	const projects = () => fake.emitted.filter((event) => event.name === "coordinator-message").map((event) => (event.data as { readonly project?: string }).project);
	// The job each names, so its owner's inbox gets it (orchestration, roadmap 117).
	const jobs = () => fake.emitted.filter((event) => event.name === "coordinator-message").map((event) => (event.data as { readonly job?: string }).job);
	const waiting = (id: string) => existsSync(join(fake.host.folder, id, "ci-wait"));
	return {
		...{ root, fake, plugin, git, commit, worker, review, run, merge: (...args: string[]) => run("merge", args), messages, projects, jobs, waiting, asked, cancels, answers, owner, npm },
		head: () => git(root, "rev-parse", "HEAD"),
		set: (next: Record<string, unknown>) => void (project = next),
	};
}

test("--auto merges with autoMerge on, a PASS on the tip and CI passed; refused, each naming its rule: autoMerge off or unset, no PASS, a FAIL, a PASS on an older commit", async (t) => {
	const { fake, commit, worker, review, merge, head, set, asked, answers, npm } = await load(t);
	const job = await worker(1);
	const passed = await review(job.id, "PASS");
	const start = head();
	const off = (value: string) => `arthur merge: --auto merges only in a project with autoMerge on; acme has autoMerge ${value}, so its merges wait for the owner: arthur merge ${job.id} --decision <the owner's decision id>; main is unchanged`;
	set({ autoMerge: false });
	assert.deepEqual(await merge(job.id, "--auto"), { code: 1, out: "", err: off("false") });
	assert.doesNotMatch(fake.call<string>("coordinator.wake", { id: passed, kind: "review" }), /--auto/, "no autoMerge, no --auto in the PASS wake");
	set({});
	assert.equal((await merge(job.id, "--auto")).err, off("unset"));
	set({ autoMerge: true });
	assert.match(fake.call<string>("coordinator.wake", { id: passed, kind: "review" }), new RegExp(` acme merges on its own \\(autoMerge\\): delivery runs arthur merge --auto ${job.id}, whose merge files and prunes this review, `));
	const pass = (tip: string, why: string) => `arthur merge: --auto merges only with a PASS on the tip: ${job.branch}'s tip ${tip.slice(0, 7)}: ${why}; review the tip: arthur review ${job.id}; main is unchanged`;
	const tip = commit(job.worktree, { "late.ts": "export const late = 1;\n" });
	assert.equal((await merge(job.id, "--auto")).err, pass(tip, `the last PASS, ${passed}, is on an older commit, ${job.tip.slice(0, 7)}`));
	const failed = await review(job.id, "FAIL");
	assert.equal((await merge(job.id, "--auto")).err, pass(tip, `its newest review, ${failed}, says FAIL`));
	const other = await worker(2);
	assert.equal((await merge(other.id, "--auto")).err, `arthur merge: --auto merges only with a PASS on the tip: ${other.branch}'s tip ${other.tip.slice(0, 7)}: no review of it says PASS; review the tip: arthur review ${other.id}; main is unchanged`);
	assert.deepEqual([head(), asked], [start, []], "nothing merged, CI never asked before the other rules");
	await review(job.id, "PASS");
	answers.ci = ciRun(tip, job.branch);
	const merged = await merge(job.id, "--auto");
	assert.equal(merged.code, undefined, merged.err);
	assert.equal(npm(), "run check\ntest\n", "the checks on main ran through the fake npm, once each");
	assert.match(merged.out, new RegExp(`^merged ${job.branch} into main: [0-9a-f]+\n`));
	assert.equal(fake.host.board.get("AC0001")?.status, "merged");
});

test("--auto takes arthur review-needed's no review for the tip as its PASS; not for an older tip, nor beside a review of the tip that runs, has no verdict or says FAIL, nor a review answer", async (t) => {
	const { fake, commit, worker, run, merge, answers, head } = await load(t);
	const docs = (n: number) => `no review: ${n} file${n === 1 ? "" : "s"}, all docs (*.md)\nAC0001 moves to done.\nacme merges on its own (autoMerge): arthur run runs arthur merge --auto `;
	const job = await worker(1, { "notes.md": "# Notes\n" });
	assert.ok((await run("review-needed", [job.id])).out.startsWith(docs(1)));
	const tip = commit(job.worktree, { "more.md": "# More\n" });
	answers.ci = ciRun(tip, job.branch);
	const start = head();
	const refused = (why: string) => `arthur merge: --auto merges only with a PASS on the tip: ${job.branch}'s tip ${tip.slice(0, 7)}: ${why}; review the tip: arthur review ${job.id}; main is unchanged`;
	assert.equal((await merge(job.id, "--auto")).err, refused("no review of it says PASS"), "the no review of an older tip");
	assert.ok((await run("review-needed", [job.id])).out.startsWith(docs(2)));
	// A review of the tip still in its run (no verdict, no core record ended), then one that ended with none: no merge meanwhile.
	const pending = { id: "2026-01-01-review-0000beef", ticket: "AC0001", branch: job.branch, commit: tip, at: 1 };
	saveReview(fake.host, pending);
	assert.equal((await merge(job.id, "--auto")).err, refused(`its review ${pending.id} has no verdict`), "a review that runs");
	saveReview(fake.host, { ...pending, verdict: "none" });
	assert.equal((await merge(job.id, "--auto")).err, refused(`its review ${pending.id} has no verdict`), "a review that ended with no verdict");
	// arthur review refuses a tip with a no review (AR0630); a review that exists anyway, as a hand-back's, still outranks it.
	const failed = { ...pending, id: "2026-01-01-review-0000cafe", at: 2, verdict: "FAIL" as const };
	saveReview(fake.host, failed);
	assert.equal((await merge(job.id, "--auto")).err, refused(`its newest review, ${failed.id}, says FAIL`));
	assert.equal(head(), start);
	const other = await worker(2, { "notes.md": "# Notes\n" });
	await run("review-needed", [other.id]);
	answers.ci = ciRun(other.tip, other.branch);
	const merged = await merge(other.id, "--auto");
	assert.equal(merged.code, undefined, merged.err);
	assert.match(merged.out, new RegExp(`^merged ${other.branch} into main: [0-9a-f]+\n`));
	// review-needed's `review` for the tip is no PASS.
	const code = await worker(3);
	assert.match((await run("review-needed", [code.id])).out, /^review: /);
	answers.ci = ciRun(code.tip, code.branch);
	assert.equal((await merge(code.id, "--auto")).err, `arthur merge: --auto merges only with a PASS on the tip: ${code.branch}'s tip ${code.tip.slice(0, 7)}: no review of it says PASS; review the tip: arthur review ${code.id}; main is unchanged`);
});

test("--auto refuses a held path: a role, the vision, CI, package.json, the always-review list (a lockfile too), a held file renamed away; another path goes in", async (t) => {
	const { worker, review, merge, set, answers, git, root } = await load(t);
	set({ autoMerge: true, prompts: { rolesDir: "agents/roles" } });
	const cases: readonly [Readonly<Record<string, string>>, readonly string[], string, string][] = [
		[{ "agents/roles/worker.md": "Use tabs.\n" }, [], "agents/roles/worker.md", "a role"],
		[{ "packages/shop/roles/coordinator.md": "# Coordinator\n" }, [], "packages/shop/roles/coordinator.md", "a role"],
		[{ "spec/vision.md": "# Acme, again\n" }, [], "spec/vision.md", "the vision"],
		[{ ".github/workflows/ci.yml": "on: pull_request\n" }, [], ".github/workflows/ci.yml", "CI"],
		[{ "packages/shop/package.json": "{}\n" }, [], "packages/shop/package.json", "package.json"],
		[{ "src/env.ts": "export const env = 1;\n" }, [], "src/env.ts", "the always-review list"],
		[{ "packages/shop/pnpm-lock.yaml": "lockfileVersion: '9.0'\n" }, [], "packages/shop/pnpm-lock.yaml", "the always-review list"],
		[{}, [".github/workflows/ci.yml", "ci-old.yml"], ".github/workflows/ci.yml", "CI"],
	];
	for (const [at, [changes, rename, path, rule]] of cases.entries()) {
		const job = await worker(at + 1, changes, ...rename);
		await review(job.id, "PASS");
		answers.ci = ciRun(job.tip, job.branch);
		assert.equal((await merge(job.id, "--auto")).err, `arthur merge: --auto merges no held path: ${job.branch} changes ${path} (${rule}); its merge waits for the owner: arthur merge ${job.id} --decision <the owner's decision id>; main is unchanged`, path);
	}
	const plain = await worker(9, { "docs/roles.md": "# Roles\n", "spec/vision.md.bak": "x\n" });
	await review(plain.id, "PASS");
	answers.ci = ciRun(plain.tip, plain.branch);
	const merged = await merge(plain.id, "--auto");
	assert.equal(merged.code, undefined, merged.err);
	assert.equal(git(root, "log", "-2", "--format=%s"), "spec: AC0009 merged\nMerge AC0009: T AC0009");
});

test("--auto merges a role, criteria or vision file main's ticket names in its Scope before Out:; refuses one named nowhere, in a comment, only under Out: (indented too), after the Scope or in the branch's own ticket, and a named workflow (a non-ASCII one too), package.json, lockfile, code file or other held *.md", async (t) => {
	const { worker, review, merge, answers, git, root } = await load(t);
	const ticket = (n: number, text: string) => writeFileSync(join(root, `spec/features/AC000${n}-t/ticket.md`), `# AC000${n} - T\n\n\`\`\`json\n{ "id": "AC000${n}" }\n\`\`\`\n\n${text}`);
	const prompts = [".agents/arthur/roles/worker.md", ".agents/arthur/criteria/review.md", "packages/shop/roles/coordinator.md", "packages/shop/criteria/review.md", "spec/vision.md"];
	// A heading with trailing blanks, as autopilot's trimEnd reads it; backticks pair within a line, so a stray one names nothing and takes nothing.
	ticket(1, `## Scope \t\n\nIn:\n- a stray \` backtick\n- ${prompts.map((path) => `\`${path}\``).join(", ")}: the new rules.\n\nOut:\n- the code\n\n## Decisions\n`);
	// A comment the rendered ticket hides names nothing, an unclosed one to the end of the file.
	ticket(2, "## Scope\n\nIn:\n- `.agents/arthur/criteria/review.md`\n<!-- `.agents/arthur/roles/worker.md` -->\n- the code <!-- `spec/vision.md`\n");
	const others = ["`.github/workflows/ci.yml`", "`.github/workflows/ż.yml`", "`packages/shop/package.json`", "`packages/shop/pnpm-lock.yaml`", "`.agents/skills/deploy.md`"].join(", ");
	for (const n of [3, 4, 5]) ticket(n, `## Scope\n\nIn:\n- ${others}\n`);
	ticket(6, "## Scope\n\nIn:\n- `packages/shop/roles/auto.ts`\n\n  Out:\n- `spec/vision.md`\n");
	ticket(7, "## Scope\n\nIn:\n- the code\n\nOut:\n- `spec/vision.md`\n");
	ticket(9, "## Scope\n\nIn:\n- the code\n\n## Decisions\n\n- `spec/vision.md` may change\n");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "spec: scopes");
	const cases: readonly [number, Readonly<Record<string, string>>, string, string][] = [
		[2, { ".agents/arthur/criteria/review.md": "Small.\n", ".agents/arthur/roles/worker.md": "Use tabs.\n" }, ".agents/arthur/roles/worker.md", "a role"],
		[3, { ".github/workflows/ci.yml": "on: pull_request\n" }, ".github/workflows/ci.yml", "CI"],
		[4, { "packages/shop/package.json": "{}\n" }, "packages/shop/package.json", "package.json"],
		[5, { "packages/shop/pnpm-lock.yaml": "lockfileVersion: '9.0'\n" }, "packages/shop/pnpm-lock.yaml", "the always-review list"],
		[6, { "packages/shop/roles/auto.ts": "export const auto = 1;\n" }, "packages/shop/roles/auto.ts", "a role"],
		[7, { "spec/vision.md": "# Acme, again\n" }, "spec/vision.md", "the vision"],
		[8, { ".agents/arthur/roles/worker.md": "Use tabs.\n", "spec/features/AC0008-t/ticket.md": "# AC0008 - T\n\n## Scope\n\nIn:\n- `.agents/arthur/roles/worker.md`\n" }, ".agents/arthur/roles/worker.md", "a role"],
		[9, { "spec/vision.md": "# Acme, again\n" }, "spec/vision.md", "the vision"],
		// Again: a held *.md that is no role, criteria or vision file, a workflow git would quote without -z, a path under an
		// indented Out:, one in an unclosed comment.
		[3, { ".agents/skills/deploy.md": "# Deploy\n" }, ".agents/skills/deploy.md", "the always-review list"],
		[4, { ".github/workflows/ż.yml": "on: push\n" }, ".github/workflows/ż.yml", "CI"],
		[6, { "spec/vision.md": "# Acme, again\n" }, "spec/vision.md", "the vision"],
		[2, { "spec/vision.md": "# Acme, again\n" }, "spec/vision.md", "the vision"],
	];
	for (const [n, changes, path, rule] of cases) {
		const job = await worker(n, changes);
		await review(job.id, "PASS");
		answers.ci = ciRun(job.tip, job.branch);
		assert.equal((await merge(job.id, "--auto")).err, `arthur merge: --auto merges no held path: ${job.branch} changes ${path} (${rule}); its merge waits for the owner: arthur merge ${job.id} --decision <the owner's decision id>; main is unchanged`, `AC000${n}`);
	}
	const named = await worker(1, { ...Object.fromEntries(prompts.map((path) => [path, "# New rules\n"])), "shop1.ts": "export const shop = 1;\n" });
	await review(named.id, "PASS");
	answers.ci = ciRun(named.tip, named.branch);
	const merged = await merge(named.id, "--auto");
	assert.equal(merged.code, undefined, merged.err);
	assert.equal(git(root, "log", "-2", "--format=%s"), "spec: AC0001 merged\nMerge AC0001: T AC0001");
});

test("--auto takes the project's own prompts.rolesDir, prompts.criteriaDir and prompts.vision, which no default glob reaches: a file there the Scope names merges, one it does not name is refused", async (t) => {
	const { worker, review, merge, set, answers, git, root } = await load(t);
	set({ autoMerge: true, prompts: { rolesDir: ".agents/ops/people", criteriaDir: ".agents/ops/rules", vision: "docs/vision.md" } });
	const [role, criteria, vision] = [".agents/ops/people/worker.md", ".agents/ops/rules/review.md", "docs/vision.md"];
	writeFileSync(join(root, "spec/features/AC0001-t/ticket.md"), `# AC0001 - T\n\n\`\`\`json\n{ "id": "AC0001" }\n\`\`\`\n\n## Scope\n\nIn:\n- \`${role}\`\n- \`${criteria}\`\n- \`${vision}\`\n`);
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "spec: scope");
	for (const [n, path, rule] of [[2, role, "a role"], [3, criteria, "the always-review list"], [4, vision, "the vision"]] as const) {
		const job = await worker(n, { [path]: "# Rules\n" });
		await review(job.id, "PASS");
		answers.ci = ciRun(job.tip, job.branch);
		assert.equal((await merge(job.id, "--auto")).err, `arthur merge: --auto merges no held path: ${job.branch} changes ${path} (${rule}); its merge waits for the owner: arthur merge ${job.id} --decision <the owner's decision id>; main is unchanged`, path);
	}
	const named = await worker(1, { [role]: "# Rules\n", [criteria]: "# Rules\n", [vision]: "# Acme\n" });
	await review(named.id, "PASS");
	answers.ci = ciRun(named.tip, named.branch);
	const merged = await merge(named.id, "--auto");
	assert.equal(merged.code, undefined, merged.err);
	assert.equal(git(root, "log", "-2", "--format=%s"), "spec: AC0001 merged\nMerge AC0001: T AC0001");
});

test("--auto reads past a replacement of main's tip under refs/replace: the held path the branch changes still refuses it", async (t) => {
	const { worker, review, merge, answers, git, root } = await load(t);
	const job = await worker(1, { "packages/shop/package.json": "{}\n" });
	await review(job.id, "PASS");
	answers.ci = ciRun(job.tip, job.branch);
	// Main's tip read as a child of the branch's tip, as a job's git replace would write: read through it, the branch changes nothing.
	git(root, "replace", git(root, "rev-parse", "main"), git(root, "commit-tree", "-p", job.tip, "-m", "fake", "main^{tree}"));
	assert.equal((await merge(job.id, "--auto")).err, `arthur merge: --auto merges no held path: ${job.branch} changes packages/shop/package.json (package.json); its merge waits for the owner: arthur merge ${job.id} --decision <the owner's decision id>; main is unchanged`);
});

test("--auto CI: failed refused, pending or no run of the tip waits (one on main, or one github puts on the tip whose commit is not the tip, counts as none; a plain merge keeps it), GitHub's refusal named; github not loaded refused, naming the owner's --no-ci; --auto --no-ci refused", async (t) => {
	const { worker, review, merge, head, answers, waiting, owner } = await load(t);
	const job = await worker(1);
	await review(job.id, "PASS");
	const start = head();
	const rule = (why: string) => `arthur merge: --auto merges only with CI passed on the branch: ${why}; main is unchanged`;
	const waits = "; it waits: when that run ends, the job's owner is woken with its verdict";
	answers.ci = ciRun(job.tip, job.branch, { conclusion: "failure" });
	assert.equal((await merge(job.id, "--auto")).err, rule(`run 7, attempt 1, on ${job.tip.slice(0, 7)}, the tip, ended failure: https://github.com/acme/shop/actions/runs/7; why: arthur ci ${job.branch} --project acme`));
	assert.equal(waiting(job.id), false, "a failed run leaves no wait");
	answers.ci = new Error("instance (unnamed): 401: the token in ARTHUR_GITHUB_TOKEN was refused: Bad credentials");
	assert.equal((await merge(job.id, "--auto")).err, rule("github could not tell: instance (unnamed): 401: the token in ARTHUR_GITHUB_TOKEN was refused: Bad credentials"));
	answers.ci = ciRun(start, "main", { below: 1 });
	assert.equal((await merge(job.id, "--auto")).err, rule(`no run built the tip yet (the nearest, 7, ran on ${start.slice(0, 7)}, 1 below the tip)${waits}`));
	assert.equal(waiting(job.id), true);
	answers.ci = ciRun(start, job.branch);
	assert.equal((await merge(job.id, "--auto")).err, rule(`no run built the tip yet (the nearest, 7, ran on ${start.slice(0, 7)}, not the tip ${job.tip.slice(0, 7)})${waits}`), "github says 0 below the tip, but the run's commit is not the tip delivery read");
	answers.ci = undefined;
	assert.equal((await merge(job.id, "--auto")).err, rule(`no run built the tip yet${waits}`));
	answers.ci = ciRun(job.tip, job.branch, { status: "queued", conclusion: null });
	assert.equal((await merge(job.id, "--auto")).err, rule(`run 7, attempt 1, on ${job.tip.slice(0, 7)}, the tip, is queued${waits}`));
	assert.equal(head(), start);
	answers.ci = ciRun(start, job.branch);
	assert.deepEqual(owner, [], "--auto asks no owner's decision");
	const plain = await merge(job.id, "--decision", "AC-D1");
	assert.equal(plain.code, undefined, `a plain merge keeps github's below 0: ${plain.err}`);
	assert.equal(owner.length, 1);
	assert.notEqual(head(), start);

	const bare = await load(t, false);
	const other = await bare.worker(1);
	await bare.review(other.id, "PASS");
	const before = bare.head();
	const refused = await bare.merge(other.id, "--auto");
	assert.deepEqual([refused.code, refused.err], [1, `arthur merge: --auto asks CI of github, which is not loaded (plugin delivery: call("github.ci"): no plugin provides it); without it, only the owner's decision merges: arthur merge ${other.id} --no-ci --decision <the owner's decision id>; main is unchanged`]);
	const without = await bare.merge(other.id, "--auto", "--no-ci");
	assert.equal(without.code, 2, without.err);
	assert.match(without.err, /^arthur merge: --auto merges only with CI passed, --no-ci without it on the owner's decision: one or the other\n/);
	assert.equal(bare.head(), before);
});

test("CI passed on the tip after a new commit: the run of the old tip no longer counts; a commit with no run waits, the run below it on the branch neither merges nor wakes", async (t) => {
	const { fake, commit, worker, review, merge, answers, waiting, messages } = await load(t);
	const job = await worker(1);
	await review(job.id, "PASS");
	const tip = commit(job.worktree, { "late.ts": "export const late = 1;\n" });
	await review(job.id, "PASS");
	answers.ci = ciRun(tip, job.branch, { id: 8, status: "in_progress", conclusion: null });
	assert.match((await merge(job.id, "--auto")).err, /: run 8, attempt 1, on [0-9a-f]{7}, the tip, is in_progress; it waits: /);
	assert.equal(waiting(job.id), true);
	answers.ci = ciRun(tip, job.branch, { id: 8 });
	const merged = await merge(job.id, "--auto");
	assert.equal(merged.code, undefined, merged.err);
	assert.equal(waiting(job.id), false, "the merge ends the wait");

	const docs = await worker(2);
	const late = commit(docs.worktree, { "notes.md": "# Notes\n" });
	await review(docs.id, "PASS");
	answers.ci = ciRun(docs.tip, docs.branch, { below: 1 });
	assert.notEqual(late, docs.tip);
	const below = await merge(docs.id, "--auto");
	assert.equal(below.err, `arthur merge: --auto merges only with CI passed on the branch: no run built the tip yet (the nearest, 7, ran on ${docs.tip.slice(0, 7)}, 1 below the tip); it waits: when that run ends, the job's owner is woken with its verdict; main is unchanged`);
	assert.equal(waiting(docs.id), true);
	const end = { project: "acme", branch: docs.branch, below: 1, run: ciRun(docs.tip, docs.branch) };
	assert.deepEqual(fake.collect<boolean>("delivery.ciEnded", end), [false], "an end 1 below the tip, on the branch's own commit, wakes nobody");
	assert.deepEqual(messages(), []);
});

test("a run 1 below the tip, on the branch's own commit, that hangs past 30 minutes is cancelled, and its end wakes the job's owner as delivery's cancel, once", async (t) => {
	const { fake, commit, worker, review, merge, answers, cancels, messages } = await load(t);
	const job = await worker(1);
	commit(job.worktree, { "late.ts": "export const late = 1;\n" });
	await review(job.id, "PASS");
	answers.ci = ciRun(job.tip, job.branch, { below: 1, status: "in_progress", conclusion: null, startedAt: T0 });
	assert.match((await merge(job.id, "--auto")).err, /: no run built the tip yet \(the nearest, 7, ran on [0-9a-f]{7}, 1 below the tip\); it waits: /);
	fake.setNow(new Date(Date.parse(T0) + 30 * 60_000));
	await ciWaits(fake.host).round();
	assert.deepEqual(cancels, [{ project: "acme", run: 7 }]);
	const end = () => fake.collect<boolean>("delivery.ciEnded", { project: "acme", branch: job.branch, below: 1, run: ciRun(job.tip, job.branch, { below: 1, conclusion: "cancelled" }) });
	assert.deepEqual(end(), [true], "delivery's to tell, so github's wake leaves it out");
	assert.deepEqual(messages(), [`CI ended cancelled, cancelled by delivery after it ran 30 minutes on ${job.branch} (run 7, attempt 1, on ${job.tip.slice(0, 7)}): https://github.com/acme/shop/actions/runs/7. Not merged; it waits on: the next end of a run on it wakes you again. Why: arthur ci ${job.branch} --project acme; then a failure in the branch's own code goes back to its worker: arthur continue ${job.id} '<the failed step and its lines>'; one that looks transient (a network error, a runner lost, a timeout in a step that passed before) is rerun once: arthur ci ${job.branch} --project acme --rerun`]);
	assert.deepEqual(end(), [true]);
	assert.equal(messages().length, 1, "told once");
	assert.deepEqual(fake.collect<boolean>("delivery.ciEnded", { project: "acme", branch: job.branch, below: 1, run: ciRun(job.tip, job.branch, { attempt: 2, below: 1, conclusion: "failure" }) }), [false], "a rerun delivery did not cancel stays github's");
});

test("a waiting branch's CI end, as github's poll asks delivery.ciEnded, wakes the job's owner with its verdict once per run end, a rerun's end again, and answers true; the poll never wakes on an end; a run on main, another branch or project, or no wait answers false", async (t) => {
	const { fake, worker, review, merge, answers, asked, messages, projects, jobs, waiting, set } = await load(t);
	const job = await worker(1);
	await review(job.id, "PASS");
	answers.ci = ciRun(job.tip, job.branch, { status: "in_progress", conclusion: null });
	assert.equal((await merge(job.id, "--auto")).code, 1);
	const url = "https://github.com/acme/shop/actions/runs/7";
	// What github's poll passes: the project, the branch, how far below its tip the run is, and the run as GitHub listed it.
	const end = (more: Record<string, unknown> = {}, run: Partial<CiRun> = {}) => fake.collect<boolean>("delivery.ciEnded", { project: "acme", branch: job.branch, below: 0, run: ciRun(job.tip, job.branch, { conclusion: "failure", ...run }), ...more });
	assert.deepEqual([end({ below: 1 }), end({ branch: "arthur/other" }), end({ project: "other" })], [[false], [false], [false]], "a run on main, another branch, another project");
	assert.deepEqual(messages(), []);
	answers.ci = ciRun(job.tip, job.branch, { conclusion: "failure" });
	await ciWaits(fake.host).round();
	assert.deepEqual(messages(), [], "the poll leaves a run's end to github's");
	assert.deepEqual(end(), [true]);
	const ci = `arthur ci ${job.branch} --project acme`;
	const where = `${job.branch} (run 7, attempt 1, on ${job.tip.slice(0, 7)}): ${url}`;
	const what = `a failure in the branch's own code goes back to its worker: arthur continue ${job.id} '<the failed step and its lines>'; one that looks transient (a network error, a runner lost, a timeout in a step that passed before) is rerun once: ${ci} --rerun`;
	assert.deepEqual(messages(), [`CI ended failure on ${where}. Not merged; it waits on: the next end of a run on it wakes you again. Why: ${ci}; then ${what}`]);
	assert.deepEqual(end(), [true], "asked again, it still owns that end");
	assert.equal(messages().length, 1, "told once");
	set({ autoMerge: false });
	assert.deepEqual(end({}, { attempt: 2, conclusion: "success" }), [true]);
	assert.deepEqual(messages().slice(1), [`CI passed on ${where.replace("attempt 1", "attempt 2")}. acme no longer merges on its own (autoMerge off): its merge waits for the owner: arthur merge ${job.id} --decision <the owner's decision id>`], "autoMerge off since the wait: the merge is the owner's");
	assert.deepEqual(projects(), ["acme", "acme"]);
	assert.deepEqual(jobs(), [job.id, job.id]);
	set({ autoMerge: true });
	assert.deepEqual(end({}, { attempt: 3, conclusion: "success" }), [true]);
	assert.equal(messages().length, 2, "with autoMerge on delivery runs the merge in arthur run, whose output is the wake (pass-forward.test.ts)");
	answers.ci = ciRun(job.tip, job.branch, { attempt: 3 });
	const merged = await merge(job.id, "--auto");
	assert.equal(merged.code, undefined, merged.err);
	assert.equal(waiting(job.id), false);
	assert.deepEqual(end({}, { attempt: 3 }), [false], "no wait: github's wake tells it");
	const before = asked.length;
	await ciWaits(fake.host).round();
	assert.equal(asked.length, before, "no wait, nothing asked");
});

test("a run that hangs is cancelled 30 minutes after its start, once, across a restart; a refused cancel wakes the job's owner; a new commit or a pruned job ends the wait; a broken wait is said once", async (t) => {
	const { fake, commit, worker, review, merge, answers, cancels, messages, projects, jobs, waiting, git, root } = await load(t);
	const job = await worker(1);
	await review(job.id, "PASS");
	answers.ci = ciRun(job.tip, job.branch, { status: "in_progress", conclusion: null, startedAt: T0 });
	assert.equal((await merge(job.id, "--auto")).code, 1);
	const waits = ciWaits(fake.host);
	fake.setNow(new Date(Date.parse(T0) + 30 * 60_000 - 1));
	await waits.round();
	assert.deepEqual(cancels, [], "not before 30 minutes");
	fake.setNow(new Date(Date.parse(T0) + 30 * 60_000));
	await waits.round();
	await waits.round();
	await ciWaits(fake.host).round();
	assert.deepEqual(cancels, [{ project: "acme", run: 7 }], "once, a restart included");
	const end = (run: CiRun) => fake.collect<boolean>("delivery.ciEnded", { project: "acme", branch: job.branch, below: 0, run });
	assert.deepEqual(end(ciRun(job.tip, job.branch, { conclusion: "cancelled" })), [true]);
	assert.match(messages()[0] ?? "", /^CI ended cancelled, cancelled by delivery after it ran 30 minutes on /);

	answers.ci = ciRun(job.tip, job.branch, { id: 9, status: "queued", conclusion: null, startedAt: "2025-12-31T23:00:00Z", url: "https://github.com/acme/shop/actions/runs/9" });
	answers.cancelled = new Error("instance (unnamed): 403 for run 9 of acme/shop: Resource not accessible by personal access token");
	await waits.round();
	assert.equal(messages()[1], `CI run 9, attempt 1, on ${job.branch} has run 30 minutes and was not cancelled: instance (unnamed): 403 for run 9 of acme/shop: Resource not accessible by personal access token. Cancel it on GitHub: https://github.com/acme/shop/actions/runs/9`);
	assert.deepEqual(projects(), ["acme", "acme"]);
	assert.deepEqual(jobs(), [job.id, job.id]);
	await waits.round();
	assert.equal(cancels.length, 2, "a refused cancel is not asked again");

	// The tip read as a tree through refs/replace, as a job's git could write it (AR0397): the wait still holds on its real tip.
	git(root, "replace", "-f", job.tip, git(root, "rev-parse", `${job.tip}^{tree}`));
	await waits.round();
	assert.equal(waiting(job.id), true, "a replacement does not end the wait");
	git(root, "replace", "-d", job.tip);
	commit(job.worktree, { "late.ts": "export const late = 1;\n" });
	assert.deepEqual(end(ciRun(job.tip, job.branch, { id: 10 })), [false], "its tip moved: no longer delivery's to tell, even before a round ends the wait");
	mkdirSync(join(fake.host.folder, "2026-01-01-worker-0000dead"));
	const gone = { job: "2026-01-01-worker-0000dead", project: "acme", branch: job.branch, tip: job.tip, own: 1 };
	writeFileSync(join(fake.host.folder, gone.job, "ci-wait"), JSON.stringify(gone));
	const logged: string[] = [];
	t.mock.method(console, "log", (text: string) => logged.push(text));
	await waits.round();
	t.mock.restoreAll();
	assert.deepEqual([waiting(job.id), waiting(gone.job)], [false, false]);
	assert.deepEqual(logged.sort(), [`delivery: ${job.branch} waits for CI no more: its job was pruned`, `delivery: ${job.branch} waits for CI no more: its tip is no longer ${job.tip.slice(0, 7)}`]);

	mkdirSync(join(fake.host.folder, "broken"));
	writeFileSync(join(fake.host.folder, "broken", "ci-wait"), "{ broken");
	const said: string[] = [];
	t.mock.method(console, "error", (text: string) => said.push(text));
	await waits.round();
	await waits.round();
	t.mock.restoreAll();
	assert.equal(said.length, 1, said.join("\n"));
	assert.match(said[0] ?? "", /^delivery: .*broken\/ci-wait is no CI wait \(.+\); remove it, and arthur merge --auto broken again$/);
});

test("a project's piece other than { autoMerge: true | false } is refused before the setup, naming the project and the helper", async () => {
	for (const piece of [true, {}, { autoMerge: "yes" }, { autoMerge: true, ci: "ci.yml" }]) {
		const fake = fakeHost({ name: "delivery" });
		fake.provide("projects", () => [{ name: "acme", path: temporaryFolder(), prefix: "AC", pieces: { delivery: piece } }]);
		await assert.rejects(fake.setup(delivery()), { message: "project acme: delivery.project(...): expected { autoMerge }, true or false" }, JSON.stringify(piece));
		assert.deepEqual(fake.commands, [], "no setup ran");
	}
});
