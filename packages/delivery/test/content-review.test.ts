import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { delivery } from "../src/delivery.ts";

// Entry 132: a ticket of Kind content puts the content rubric, then the project's own content rules, into the reviewer's and
// the worker's prompts; any other ticket, role or job gets nothing. The Kind is read in the main checkout; the rules file as
// worker-criteria.ts reads review.md.

const TICKET = "spec/features/AC0007-launch-posts/ticket.md";
const PATH = ".agents/arthur/criteria/content.md";
const RUBRIC = "## The content rubric every piece is judged by (packages/delivery/roles/content-review.md)\n\n# Content review";
const OWN = `## The project's own content rules (${PATH})`;
const WARNING = `${PATH} is a symlink or not a file; the job goes without the project's content rules`;
const ticketOf = (kind: string) => `# AC0007 - Launch posts\n\n## Goal\n\nThe launch posts.\n\n- Kind: ${kind}\n\n## Done means\n\n- Posted.\n`;

// The repository `acme` with `files` committed, and delivery set up on the fake host; `section(role, job)` is what delivery's
// providers answer for a job of acme, by default a local one on TICKET with the main checkout as its worktree. No review.md
// is ever written here, so the one provider that answers is the content section's.
async function load(files: Readonly<Record<string, string>>, others: readonly Readonly<Record<string, unknown>>[] = []) {
	const root = join(temporaryFolder(), "acme");
	const board = JSON.stringify([{ id: "AC0007", title: "Launch posts", status: "planned", path: TICKET, updated: "2026-01-01T00:00:00Z" }]);
	for (const [path, text] of Object.entries({ "README.md": "acme\n", "spec/build.json": board, ...files })) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	for (const args of [["init", "--quiet", "--initial-branch=main"], ["add", "--all"], ["-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "--quiet", "-m", "first"]]) execFileSync("git", ["-C", root, ...args]);
	const fake = fakeHost({ name: "delivery", root });
	fake.provide("projects", () => [...others, { name: "acme", path: root, prefix: "AC" }]);
	await fake.setup(delivery());
	const section = (role: string, job: Readonly<Record<string, unknown>> = {}) =>
		fake.collect<{ readonly text: string; readonly warnings?: string[] } | undefined>("prompt", role, { project: "acme", machine: "local", worktree: root, root, tickets: [TICKET], ...job }).find((each) => each !== undefined);
	return { root, fake, section };
}

test("the content rules come from the job's own project's criteriaDir, never another project's", async () => {
	const folder = temporaryFolder();
	writeFileSync(join(folder, "content.md"), "# Other\n\nWRONG\n");
	const other = { name: "other", path: folder, prefix: "OT", prompts: { criteriaDir: folder } };
	const { section } = await load({ [TICKET]: ticketOf("content"), [PATH]: "# Mine\n" }, [other]);
	const answer = section("worker");
	assert.ok(answer !== undefined && answer.text.endsWith(`${OWN}\n\n# Mine`) && !answer.text.includes("WRONG"), answer?.text);
});

test("the section is in the reviewer's and the worker's prompts on a content ticket, absent on a feat ticket, another role, or a job without a ticket", async () => {
	const { section } = await load({ [TICKET]: ticketOf("content") });
	for (const role of ["reviewer", "worker"]) {
		const answer = section(role);
		assert.ok(answer !== undefined && answer.text.startsWith(RUBRIC), role);
		assert.ok(answer.text.includes("## The verdict"), "the whole rubric file");
		assert.equal("warnings" in answer, false, "no warning without a content.md");
	}
	assert.equal(section("planner"), undefined);
	assert.equal(section("reviewer", { tickets: [] }), undefined);
	const feat = await load({ [TICKET]: ticketOf("feat") });
	assert.equal(feat.section("reviewer"), undefined);
	assert.equal(feat.section("worker"), undefined);
});

test("a content worker's spawned prompt holds the rubric once", async () => {
	const { fake } = await load({ [TICKET]: ticketOf("content") });
	const job = await fake.host.jobs.spawn({ task: `Ticket: ${TICKET}` });
	const prompt = readFileSync(join(dirname(fake.host.folder), "jobs", job.id, "prompt"), "utf8");
	assert.equal(prompt.split(RUBRIC).length, 2, prompt);
});

test("the project's content rules are appended under their heading; missing or empty, the rubric alone; on another machine, the main checkout's", async () => {
	const rules = "# Content\n\nNever a hashtag.\n";
	const { section } = await load({ [TICKET]: ticketOf("content"), [PATH]: rules });
	assert.ok(section("worker")?.text.endsWith(`${OWN}\n\n# Content\n\nNever a hashtag.`));
	assert.ok(section("reviewer", { machine: "mac", worktree: "/srv/remote/worktree" })?.text.endsWith("Never a hashtag."), "a worktree on another machine: the main checkout's");
	const alone: readonly Readonly<Record<string, string>>[] = [{ [TICKET]: ticketOf("content") }, { [TICKET]: ticketOf("content"), [PATH]: " \n\n" }];
	for (const files of alone) {
		const answer = (await load(files)).section("worker");
		assert.ok(answer !== undefined && answer.text.startsWith(RUBRIC) && !answer.text.includes(OWN), "the rubric alone");
	}
});

test("content rules that are a symlink, under a symlinked folder, or a folder are never read: the rubric alone and a warning", async () => {
	const secret = join(temporaryFolder(), "secret.md");
	writeFileSync(secret, "SECRET\n");
	const { root, section } = await load({ [TICKET]: ticketOf("content"), "docs/content.md": "ELSEWHERE\n" });
	mkdirSync(join(root, dirname(PATH)), { recursive: true });
	symlinkSync(secret, join(root, PATH));
	const linked = section("worker");
	assert.deepEqual(linked?.warnings, [WARNING], "a symlinked file");
	assert.ok(linked.text.startsWith(RUBRIC) && !linked.text.includes("SECRET"));
	rmSync(join(root, dirname(PATH)), { recursive: true });
	symlinkSync(join(root, "docs"), join(root, dirname(PATH)));
	const under = section("worker");
	assert.deepEqual(under?.warnings, [WARNING], "a symlinked folder on the way");
	assert.ok(!under.text.includes("ELSEWHERE"));
	rmSync(join(root, dirname(PATH)));
	mkdirSync(join(root, PATH), { recursive: true });
	assert.deepEqual(section("reviewer")?.warnings, [WARNING], "a folder named content.md");
});

test("the Kind is read in the main checkout, and a missing or unreadable ticket is not content", async () => {
	const { root, section } = await load({ [TICKET]: ticketOf("content") });
	const worktree = join(temporaryFolder(), "worktree");
	mkdirSync(join(worktree, dirname(TICKET)), { recursive: true });
	writeFileSync(join(worktree, TICKET), ticketOf("feat"));
	assert.notEqual(section("reviewer", { worktree }), undefined, "the main checkout's content Kind counts, not the worktree's");
	const feat = await load({ [TICKET]: ticketOf("feat") });
	assert.equal(feat.section("reviewer", { worktree: root }), undefined, "the worktree's content Kind does not");
	assert.equal(section("worker", { tickets: ["spec/features/AC0009-gone/ticket.md"] }), undefined, "a missing ticket");
	rmSync(join(root, TICKET));
	mkdirSync(join(root, TICKET), { recursive: true });
	assert.equal(section("worker"), undefined, "a folder named ticket.md");
});
