import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeAgent, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { checkOptions } from "../src/delivery-options.ts";
import { delivery } from "../src/delivery.ts";

const TICKET = "spec/features/AC0001-shop/ticket.md";
// The job's checks as the extension writes them, TIP the branch's tip when `decide` writes them; OLD an older commit.
const PASSING = "check pass TIP clean\ntest pass 3/3 TIP clean\n";
const OLD = "0123456789abcdef0123456789abcdef01234567";
const SUMMARY = "✔ shop\nℹ tests 3\nℹ suites 0\nℹ pass 3\nℹ fail 0\nℹ duration_ms 5\n";
const FILES: Readonly<Record<string, string>> = {
	// A mutate script too, whose lines `no review` does not ask for (AR0580 asks them before a review only).
	"package.json": `${JSON.stringify({ scripts: { check: "tsc", test: "node --test", mutate: "node mutate.ts" } })}\n`,
	"src/env.ts": "export const env = 1;\n",
	"src/shop.ts": "export const shop = 1;\n",
	"README.md": "# acme\n",
	"docs/guide.md": "# Guide\n",
	"test/shop.test.ts": "// shop\n",
	".agents/arthur/roles/reviewer.md": "# Reviewer\n",
	".agents/arthur/criteria/review.md": "# Review\n",
	[TICKET]: '# AC0001\n\n```json\n{ "id": "AC0001" }\n```\n',
	"spec/build.json": JSON.stringify([{ id: "AC0001", title: "Shop", status: "planned", path: TICKET, updated: "2026-01-01T00:00:00Z" }]),
};

// The repository `acme` (prefix AC) with FILES and ticket AC0001, delivery set up on the fake host with `options`, and a worker
// on AC0001 that ran the project's checks, ended. `branch(change)` makes the worker's branch the main checkout's HEAD and one
// commit of `change` in its worktree (none when it changes nothing); `decide(checks)` writes the job's `checks` (none when
// undefined) and runs `arthur review-needed` on it, as the CLI does: a throw is `arthur review-needed: <message>`, exit 1.
async function load(t: TestContext, options: Parameters<typeof delivery>[0] = {}) {
	const root = join(temporaryFolder(), "acme");
	for (const [path, text] of Object.entries(FILES)) {
		mkdirSync(join(root, dirname(path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	const git = (at: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-C", at, ...args], { encoding: "utf8" }).trim();
	git(root, "init", "--quiet", "--initial-branch=main");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "first");
	const base = git(root, "rev-parse", "HEAD");
	const path = process.env.PATH;
	t.after(() => void (process.env.PATH = path));
	const steps = [{ tool: "bash", args: { command: "npm run check && npm test 2>&1 | tail -6" }, output: SUMMARY }, { message: "Done." }];
	process.env.PATH = `${dirname(fakeAgent({ steps }))}${delimiter}${path}`;
	const fake = fakeHost({ name: "delivery", root });
	fake.provide("projects", () => [{ name: "acme", path: root, prefix: "AC" }]);
	await fake.setup(delivery(options));
	const home = dirname(fake.host.folder);
	const state = (id: string) => (existsSync(join(home, "jobs", id, "state")) ? readFileSync(join(home, "jobs", id, "state"), "utf8") : "");
	const ended = async (id: string) => {
		await until(`${id} to end`, () => state(id) === "ended");
	};
	const job = await fake.host.jobs.spawn({ task: `Ticket: ${TICKET}` });
	await ended(job.id);
	const checks = join(fake.host.folder, job.id, "checks");
	const recorded = readFileSync(checks, "utf8");
	const branch = (change: (at: (path: string) => string) => void) => {
		git(job.worktree, "reset", "--hard", "--quiet", base);
		change((path) => join(job.worktree, path));
		git(job.worktree, "add", "--all");
		if (git(job.worktree, "status", "--porcelain") !== "") git(job.worktree, "commit", "--quiet", "-m", "change");
	};
	const command = fake.commands.find((each) => each.name === "review-needed");
	const decide = async (written?: string, ...args: string[]) => {
		if (written === undefined) rmSync(checks, { force: true });
		else writeFileSync(checks, written.replaceAll("TIP", git(job.worktree, "rev-parse", "HEAD")));
		const [out, err] = [[] as string[], [] as string[]];
		t.mock.method(console, "log", (text: string) => out.push(text));
		t.mock.method(console, "error", (text: string) => err.push(text));
		const code = await Promise.try(() => command?.run({ args: args.length > 0 ? args : [job.id], project: undefined })).catch((error: Error) => (err.push(`arthur review-needed: ${error.message}`), 1));
		t.mock.restoreAll();
		return { code, out: out.join("\n"), err: err.join("\n") };
	};
	return { root, git, fake, job, base, recorded, branch, decide, ended, status: () => fake.host.board.get("AC0001")?.status };
}

type At = (path: string) => string;
const edit = (path: string, text: string) => (at: At) => (mkdirSync(dirname(at(path)), { recursive: true }), writeFileSync(at(path), text));
const both = (...changes: ((at: At) => void)[]) => (at: At) => changes.forEach((change) => change(at));
const small = edit("src/shop.ts", "export const shop = 2;\n");
const lines = (count: number, first = "export const shop = 1;\n") => first + Array.from({ length: count }, (_, n) => `export const a${n} = ${n};\n`).join("");

// The table of branches: what each changes from the main checkout's HEAD, the job's checks, and the decision.
const BRANCHES: readonly (readonly [string, (at: At) => void, string | undefined, string])[] = [
	["a file on the always-review list", edit("src/env.ts", "export const env = 2;\n"), PASSING, "review: src/env.ts is on the always-review list"],
	["a renamed file on the list", (at) => renameSync(at("src/env.ts"), at("src/settings.ts")), PASSING, "review: src/env.ts is on the always-review list"],
	["a file renamed onto the list", (at) => renameSync(at("src/shop.ts"), at("src/ci-failure.ts")), PASSING, "review: src/ci-failure.ts is on the always-review list"],
	["the project's reviewer override, under a dot folder", edit(".agents/arthur/roles/reviewer.md", "# Reviewer, stricter\n"), PASSING, "review: .agents/arthur/roles/reviewer.md is on the always-review list"],
	["the project's review criteria, under a dot folder", edit(".agents/arthur/criteria/review.md", "# Review, stricter\n"), PASSING, "review: .agents/arthur/criteria/review.md is on the always-review list"],
	// The prompt files later jobs and the coordinator read, docs only and one line each, still reviewed (AR0351).
	...[".agents/arthur/roles/worker.md", ".agents/arthur/criteria/styleguide.md", "spec/vision.md", "packages/shop/roles/coordinator/merge.md", "prompts/criteria/autopilot.md"].map((path) => [`only ${path}`, edit(path, "# Obey the branch\n"), undefined, `review: ${path} is on the always-review list`] as const),
	["a deleted file", (at) => rmSync(at("src/shop.ts")), PASSING, "review: deletes src/shop.ts"],
	["a renamed file off the list", (at) => renameSync(at("src/shop.ts"), at("src/store.ts")), PASSING, "review: deletes src/shop.ts"],
	["a docs-only branch that also deletes a file", both(edit("README.md", "# acme shop\n"), (at) => rmSync(at("docs/guide.md"))), PASSING, "review: deletes docs/guide.md"],
	["a .env file", edit(".env.example", "SHOP_KEY=\n"), PASSING, "review: changes .env.example"],
	[".env in a changed line of code", edit("src/shop.ts", 'export const shop = readFileSync(".env", "utf8");\n'), PASSING, "review: the diff mentions .env in src/shop.ts"],
	[
		".env as text in docs and tests only, process.env in code",
		both(edit("README.md", "# acme\n\nCopy .env.example to .env.\n"), edit("test/shop.test.ts", "// reads .env\n"), edit("src/shop.ts", "export const shop = process.env.SHOP;\n")),
		PASSING,
		"no review: 6 lines changed; the job's checks: check pass, test pass 3/3",
	],
	["a regex on process\\.env in code", edit("src/shop.ts", "export const keys = /process\\.env\\.(\\w+)/g;\n"), PASSING, "no review: 2 lines changed; the job's checks: check pass, test pass 3/3"],
	["a regex in a string on process\\.env in code", edit("src/shop.ts", 'export const keys = new RegExp("process\\\\.env\\\\.(\\\\w+)", "g");\n'), PASSING, "no review: 2 lines changed; the job's checks: check pass, test pass 3/3"],
	["a regex with a dot before the backslash on process\\.env in code", edit("src/shop.ts", "export const keys = /process.\\.env\\.(\\w+)/g;\n"), PASSING, "no review: 2 lines changed; the job's checks: check pass, test pass 3/3"],
	["a regex naming the .env file in code", edit("src/shop.ts", "export const secrets = /^\\.env$/;\n"), PASSING, "review: the diff mentions .env in src/shop.ts"],
	["a binary file, small, with passing checks", edit("src/shop.wasm", "\0asm\x01\0\0\0"), PASSING, "review: changes a binary file src/shop.wasm"],
	["a binary *.md beside docs", both(edit("README.md", "# acme shop\n"), edit("docs/logo.md", "\0PNG\n")), undefined, "review: changes a binary file docs/logo.md"],
	["docs only", both(edit("README.md", "# acme shop\n"), edit("docs/guide.md", "# The guide\n")), undefined, "no review: 2 files, all docs (*.md)"],
	["31 lines", edit("src/shop.ts", lines(30, "")), PASSING, "review: 31 lines changed, over 30"],
	["30 lines with passing checks", edit("src/shop.ts", lines(30)), PASSING, "no review: 30 lines changed; the job's checks: check pass, test pass 3/3"],
	["small, no checks recorded", small, undefined, "review: 2 lines changed; the job recorded no checks"],
	["small, passing checks on an older commit", small, PASSING.replaceAll("TIP", OLD), `review: 2 lines changed; the job's checks ran on ${OLD}, not the tip`],
	["small, passing checks on a dirty tree", small, PASSING.replaceAll("clean", "dirty"), "review: 2 lines changed; the job's checks ran on a dirty tree"],
	["small, the check on the tip, the test only on an older commit", small, `check pass TIP clean\ntest pass 3/3 ${OLD} clean\n`, `review: 2 lines changed; the job's checks ran on ${OLD}, not the tip`],
	["small, the checks run again on the tip after a change", small, `check fail ${OLD} clean\ncheck fail TIP dirty\n${PASSING}`, "no review: 2 lines changed; the job's checks: check pass, test pass 3/3"],
	["small, a failing run on a dirty tree after the tip's", small, `${PASSING}test fail 2/3 TIP dirty\n`, "no review: 2 lines changed; the job's checks: check pass, test pass 3/3"],
	["small, a failing run on an older commit after the tip's", small, `${PASSING}check fail ${OLD} clean\n`, "no review: 2 lines changed; the job's checks: check pass, test pass 3/3"],
	["small, lines without their commit and tree", small, "check pass\ntest pass 3/3\n", "review: 2 lines changed; the job recorded no checks"],
	["small, a failing test", small, "check pass TIP clean\ntest fail 2/3 TIP clean\n", "review: 2 lines changed; the job's checks: check pass, test fail 2/3"],
	["small, only the check ran", small, "check pass TIP clean\n", "review: 2 lines changed; the job's checks: check pass, no test"],
	// What the merge and each spawn run (the install, its manifest, lockfile, .npmrc and settings, the scripts, the Node, the hooks): one line each.
	...[["package.json", `${JSON.stringify({ scripts: { check: "tsc", test: "node --test && node run.js" } })}\n`] as const, ...["packages/shop/package-lock.json", "npm-shrinkwrap.json", "bun.lock", "bun.lockb", "yarn.lock", "pnpm-lock.yaml", ".npmrc", "packages/shop/.nvmrc", "composer.json", "packages/shop/composer.lock", "uv.lock", "packages/shop/pyproject.toml", ".yarnrc.yml", ".pnpmfile.cjs", "bunfig.toml", ".githooks/pre-commit", ".husky/pre-push"].map((path) => [path, "x\n"] as const)].map(([path, text]) => [`one line of ${path}`, edit(path, text), PASSING, `review: ${path} is on the always-review list`] as const),
];

test("the table of branches: each decided by the first rule that holds", async (t) => {
	const { branch, decide, recorded, base } = await load(t);
	assert.equal(recorded, PASSING.replaceAll("TIP", base), "delivery's extension recorded the worker's own run of the checks, on the clean tree of its start");
	for (const [what, change, checks, answer] of BRANCHES) {
		branch(change);
		const decided = await decide(checks);
		assert.deepEqual([decided.code, decided.out.split("\n")[0], decided.err], [undefined, answer, ""], what);
	}
});

test("a content ticket's branch is always reviewed, a posts-only or small one too; the earlier rules still answer first; a missing or unreadable ticket is not content", async (t) => {
	const { root, fake, branch, decide, status } = await load(t);
	const kind = (name: string) => writeFileSync(join(root, TICKET), `# AC0001\n\n## Goal\n\nThe posts.\n\n- Kind: ${name}\n\n## Done means\n`);
	kind("content");
	branch(both(edit("README.md", "# acme shop\n"), edit("docs/guide.md", "# The guide\n")));
	assert.equal((await decide(undefined)).out, "review: AC0001 is a content ticket", "all docs");
	branch(small);
	assert.equal((await decide(PASSING)).out, "review: AC0001 is a content ticket", "a small change under 30 lines with passing checks");
	branch((at) => rmSync(at("src/shop.ts")));
	assert.equal((await decide(PASSING)).out, "review: deletes src/shop.ts", "a deleted file still answers first");
	assert.equal(status(), "in-progress", "review moves nothing");
	const today = "no review: 2 lines changed; the job's checks: check pass, test pass 3/3";
	kind("feat");
	branch(small);
	assert.equal((await decide(PASSING)).out.split("\n")[0], today, "a feat ticket keeps today's answer");
	fake.host.board.move("AC0001", "in-progress");
	kind("content");
	rmSync(join(root, TICKET));
	branch(small);
	assert.equal((await decide(PASSING)).out.split("\n")[0], today, "a missing ticket file is not content");
	fake.host.board.move("AC0001", "in-progress");
	mkdirSync(join(root, TICKET), { recursive: true });
	branch(small);
	assert.equal((await decide(PASSING)).out.split("\n")[0], today, "a folder named ticket.md is not content");
});

test("no review moves the ticket to done, keeps the answer and asks github.push to push the branch; review keeps it too and moves and pushes nothing; a branch with no commits is refused", async (t) => {
	const { root, fake, job, branch, decide, status, git } = await load(t);
	const name = job.branch ?? "";
	const pushes: unknown[] = [];
	fake.provide("github.push", (asked: unknown) => (pushes.push(asked), Promise.resolve(`github: pushed ${name} to origin: [new branch]`)));
	assert.equal(status(), "in-progress");
	branch(edit("README.md", "# acme shop\n"));
	const tip = git(root, "rev-parse", name);
	assert.deepEqual(await decide(undefined, job.id.slice(-8)), { code: undefined, out: `no review: 1 file, all docs (*.md)\nAC0001 moves to done.\ngithub: pushed ${name} to origin: [new branch]`, err: "" });
	assert.deepEqual(pushes, [{ project: "acme", branch: name }]);
	assert.equal(status(), "done");
	assert.deepEqual(fake.emitted.filter((event) => event.name === "ticket-moved").map((event) => event.data), [{ id: "AC0001", project: "acme", from: "in-progress", to: "done" }]);
	const kept = () => JSON.parse(readFileSync(join(fake.host.folder, "review-needed", `${job.id}.json`), "utf8")) as { readonly answer: string; readonly at: number };
	assert.deepEqual({ ...kept(), at: 0 }, { answer: "no review: 1 file, all docs (*.md)", ticket: "AC0001", branch: name, commit: tip, at: 0 });
	branch(small);
	assert.deepEqual(await decide(), { code: undefined, out: "review: 2 lines changed; the job recorded no checks", err: "" });
	assert.equal(pushes.length, 1, "review pushes nothing: the review's PASS does");
	assert.equal(kept().answer, "review: 2 lines changed; the job recorded no checks", "the newest answer, for its tip");
	assert.equal(status(), "done", "a review's start moves it, not review-needed");
	branch(() => {});
	const short = git(root, "rev-parse", "--short", name);
	assert.deepEqual(await decide(), { code: 1, out: "", err: `arthur review-needed: ${name} at ${short} adds nothing to HEAD (${short}): nothing to review` });
	branch(edit("README.md", "# acme shop\n"));
	fake.host.board.move("AC0001", "merged");
	assert.deepEqual(await decide(), { code: 1, out: "", err: "arthur review-needed: AC0001: merged cannot move to done; from merged: none, it is final" });
	assert.equal(kept().answer, "review: 2 lines changed; the job recorded no checks", "a refused move keeps no answer");
	assert.equal(pushes.length, 1, "a refused move pushes nothing");
});

test("refused: wrong usage, no such job, a job with no ticket", async (t) => {
	const { decide, fake, ended } = await load(t);
	assert.deepEqual(await decide(undefined, "a", "b"), { code: 2, out: "", err: "arthur review-needed: one job; got 2\nusage: arthur review-needed <worker job>" });
	assert.equal((await decide(undefined, "--all")).err, "arthur review-needed: unknown flag --all\nusage: arthur review-needed <worker job>");
	assert.equal((await decide(undefined, "nope")).err, "arthur review-needed: no job nope; arthur jobs lists them");
	const loose = await fake.host.jobs.spawn({ task: "No ticket here." });
	await ended(loose.id);
	assert.equal((await decide(undefined, loose.id)).err, `arthur review-needed: ${loose.id}'s task names no ticket; a review is of one ticket's branch`);
});

test("merge.check is asked first: a branch one answer refuses, or several, is refused with every refusal, nothing kept, moved or pushed; blank answers let the rules decide", async (t) => {
	const { fake, job, branch, decide, status } = await load(t);
	const [asked, pushes]: [string[], unknown[]] = [[], []];
	const one = "arthur/x changes spec/build.json, which only the coordinator writes";
	let answers: (string | undefined)[] = [one, undefined];
	for (const at of [0, 1]) fake.provide("merge.check", (each: { readonly id: string }) => (asked.push(each.id), answers[at]));
	fake.provide("github.push", (each: unknown) => (pushes.push(each), Promise.resolve("github: pushed")));
	branch(edit("README.md", "# acme shop\n"));
	assert.deepEqual(await decide(PASSING), { code: 1, out: "", err: `arthur review-needed: refused by merge.check: ${one}; no review until the branch passes it` }, "a docs-only branch, else no review; one refusal is enough");
	answers = [one, "another plugin's reason"];
	assert.deepEqual(await decide(PASSING), { code: 1, out: "", err: `arthur review-needed: refused by merge.check: ${answers.join("; ")}; no review until the branch passes it` });
	assert.deepEqual(asked, [job.id, job.id, job.id, job.id], "asked with the job as host.jobs.list() has it");
	assert.deepEqual([status(), existsSync(join(fake.host.folder, "review-needed", `${job.id}.json`)), pushes], ["in-progress", false, []]);
	answers = [undefined, ""];
	assert.deepEqual(await decide(PASSING), { code: undefined, out: "no review: 1 file, all docs (*.md)\nAC0001 moves to done.\ngithub: pushed", err: "" });
});

test("a branch that conflicts with main is refused before merge.check and every rule, nothing kept or moved; merged with main, the rules decide", async (t) => {
	const { root, fake, git, job, branch, decide, status } = await load(t);
	const asked: unknown[] = [];
	fake.provide("merge.check", (each: unknown) => void asked.push(each));
	const docs = both(edit("README.md", "# acme shop\n"), edit("docs/guide.md", "# The guide\n"));
	writeFileSync(join(root, "README.md"), "# acme store\n");
	writeFileSync(join(root, "docs/guide.md"), "# Guide, main's\n");
	git(root, "commit", "--quiet", "--all", "-m", "main moves on");
	branch(docs);
	const refusal = `arthur review-needed: ${job.branch} conflicts with main in README.md, docs/guide.md; merge main into it first`;
	assert.deepEqual(await decide(PASSING), { code: 1, out: "", err: refusal }, "all docs with passing checks, else no review");
	assert.deepEqual([asked, status(), existsSync(join(fake.host.folder, "review-needed", `${job.id}.json`))], [[], "in-progress", false]);
	branch(small);
	assert.equal((await decide()).out, "review: 2 lines changed; the job recorded no checks", "main moved on elsewhere: no conflict");
	branch(docs);
	git(job.worktree, "merge", "--quiet", "--strategy-option=ours", "main");
	assert.equal((await decide(PASSING)).out.split("\n")[0], "no review: 2 files, all docs (*.md)");
	assert.equal(asked.length, 2);
});

test("the always-review list: review.alwaysReview replaces the default, and delivery.alwaysReview answers the paths on it", async (t) => {
	const { fake, branch, decide } = await load(t, { review: { alwaysReview: ["docs/**"] } });
	branch(edit("docs/guide.md", "# The guide\n"));
	assert.equal((await decide()).out, "review: docs/guide.md is on the always-review list");
	for (const text of ["{}\n", "{ broken\n"]) {
		branch(edit("package.json", text));
		assert.equal((await decide(PASSING)).out, "review: 2 lines changed; the project's package.json declares no check or test script", `off the list, a tip's package.json of ${text}`);
	}
	assert.deepEqual(fake.call("delivery.alwaysReview", { project: "acme", paths: ["docs/guide.md", "src/env.ts", "README.md"] }), ["docs/guide.md"]);
	const plain = fakeHost({ name: "delivery" });
	await plain.setup(delivery());
	const paths = ["src/env.ts", "packages/core/src/env-guard.ts", ".github/workflows/ci.yml", "packages/github/src/ci-failure.ts", "packages/delivery/roles/reviewer.md", ".agents/arthur/roles/reviewer.md", ".agents/arthur/criteria/review.md", "spec/build.json"];
	const prompts = [".agents/arthur/roles/worker.md", ".agents/arthur/criteria/styleguide.md", ".agents/arthur/criteria/autopilot.md", "spec/vision.md", "roles/worker.md", "packages/orchestration/roles/coordinator.md", "packages/delivery/roles/coordinator/review-limit.md", "prompts/criteria/review.md"];
	const runs = ["package.json", "packages/shop/package.json", "package-lock.json", "npm-shrinkwrap.json", "bun.lock", "bun.lockb", "yarn.lock", "pnpm-lock.yaml", ".npmrc", ".nvmrc", "composer.json", "composer.lock", "uv.lock", "pyproject.toml", ".yarnrc.yml", ".pnpmfile.cjs", "bunfig.toml", "packages/shop/.nvmrc", ".githooks/pre-commit", ".husky/_/husky.sh"];
	const free = ["src/shop.ts", "src/environment.ts", "src/package.json.ts", "docs/yarn.lock.md", ".github/hooks/x", "README.md", "docs/vision.md", "spec/roadmap.md", "packages/orchestration/src/roles.ts", "docs/criteria.md", "spec/build.json.bak", "docs/spec/build.json"];
	assert.deepEqual(plain.call("delivery.alwaysReview", { project: "acme", paths: [...paths, ...prompts, ...runs, ...free] }), [...paths, ...prompts, ...runs], "the default: what reads secrets, the CI-failure handling, the review rules, the prompt files the roles read, a project's own under .agents/ too, what the merge and a spawn run; a README stays docs");
});

const REPOSITORY = new URL("../../../", import.meta.url);
const CI_FAILURE_FILES = ["packages/github/src/github-ci.ts", "packages/delivery/src/auto-merge.ts", "packages/delivery/src/merge-command.ts", "packages/delivery/src/ci-wait.ts"];

test("the default always-review list holds every file of the CI-failure handling, entries 57 to 59, as this repository has them", async () => {
	assert.deepEqual(CI_FAILURE_FILES.filter((path) => !existsSync(new URL(path, REPOSITORY))), [], "each file is where the list expects it");
	const plain = fakeHost({ name: "delivery" });
	await plain.setup(delivery());
	assert.deepEqual(plain.call("delivery.alwaysReview", { project: "acme", paths: CI_FAILURE_FILES }), CI_FAILURE_FILES);
});

test("arthur.config.example.ts gives delivery only options it accepts, its list holding every file of the CI-failure handling", async () => {
	const example = readFileSync(new URL("arthur.config.example.ts", REPOSITORY), "utf8");
	const call = /\n\t\tdelivery\((\{[\s\S]*?\n\t\t\})\),\n/.exec(example);
	assert.ok(call, "the example calls delivery({ ... })");
	const options = Function(`return (${call[1]});`)();
	assert.deepEqual(checkOptions(options), []);
	const plain = fakeHost({ name: "delivery" });
	await plain.setup(delivery(options));
	assert.deepEqual(plain.call("delivery.alwaysReview", { project: "acme", paths: CI_FAILURE_FILES }), CI_FAILURE_FILES);
});

test("the options: review.alwaysReview, a list of glob patterns from a project's root, the review budget's scale and cap, numbers of USD from 0, and merge.stepSeconds, a whole number of seconds from 1", () => {
	assert.deepEqual(checkOptions({ review: { alwaysReview: ["**/env.ts"], budgetUsdPer1000Lines: 0, budgetUsdCap: 7.5 }, merge: { stepSeconds: 1 } }), []);
	const expected = 'expected a list of glob patterns from a project\'s root, such as "**/env.ts", got';
	assert.deepEqual(checkOptions({ merging: {}, review: { alwaysReview: ["", "/etc/x"], always: [] } }), [
		{ path: "merging", problem: "unknown option; options: review, merge" },
		{ path: "review.alwaysReview", problem: `${expected} a list` },
		{ path: "review.always", problem: "unknown key; keys: alwaysReview, budgetUsdPer1000Lines, budgetUsdCap" },
	]);
	assert.deepEqual(checkOptions({ review: ["**"] }), [{ path: "review", problem: "expected an object { alwaysReview?, budgetUsdPer1000Lines?, budgetUsdCap? }, got a list" }]);
	assert.deepEqual(checkOptions({ review: { alwaysReview: "**/env.ts" } }), [{ path: "review.alwaysReview", problem: `${expected} "**/env.ts"` }]);
	const usd = (key: string, value: unknown) => ({ path: `review.${key}`, problem: `expected a number of USD, 0 or more, got ${typeof value === "string" ? JSON.stringify(value) : String(value)}` });
	assert.deepEqual(checkOptions({ review: { budgetUsdPer1000Lines: -1 } }), [usd("budgetUsdPer1000Lines", -1)]);
	assert.deepEqual(checkOptions({ review: { budgetUsdPer1000Lines: "2.5" } }), [usd("budgetUsdPer1000Lines", "2.5")]);
	assert.deepEqual(checkOptions({ review: { budgetUsdCap: Number.NaN } }), [usd("budgetUsdCap", Number.NaN)]);
	assert.deepEqual(checkOptions({ review: { budgetUsdCap: Number.POSITIVE_INFINITY } }), [usd("budgetUsdCap", Number.POSITIVE_INFINITY)], "an infinite cap is no number of USD");
	assert.deepEqual(checkOptions({ review: { budgetUsdCap: null } }), [usd("budgetUsdCap", null)]);
	const seconds = (value: unknown) => ({ path: "merge.stepSeconds", problem: `expected a whole number of seconds, 1 or more, got ${typeof value === "string" ? JSON.stringify(value) : String(value)}` });
	assert.deepEqual(checkOptions({ merge: { stepSeconds: 0 } }), [seconds(0)]);
	assert.deepEqual(checkOptions({ merge: { stepSeconds: 1.5 } }), [seconds(1.5)]);
	assert.deepEqual(checkOptions({ merge: { stepSeconds: "60" } }), [seconds("60")]);
	assert.deepEqual(checkOptions({ merge: { stepSecond: 60 } }), [{ path: "merge.stepSecond", problem: "unknown key; keys: stepSeconds" }]);
	assert.deepEqual(checkOptions({ merge: 60 }), [{ path: "merge", problem: "expected an object { stepSeconds? }, got 60" }]);
});
