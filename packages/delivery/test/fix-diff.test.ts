import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fakeHost, gitRepository, temporaryFolder } from "@arthur/core/testing";
import { delivery } from "../src/delivery.ts";
import { FIX_SINCE, fixNote, fullRound } from "../src/fix-diff.ts";
import { recheckOf } from "../src/review-records.ts";

// Which fix of a FAIL gets a short check (AR0910): the reviewer's line, then the fix's diff, each rule on real Git.

test("the line right above the verdict says what the next review checks: exactly Recheck: fix is the fix alone, anything else or nothing a full round", () => {
	for (const [message, recheck] of [
		["A test is missing.\n\nRecheck: fix\nFAIL", "fix"],
		["A test is missing.\n\n  Recheck: fix  \n\n\nFAIL\n\n", "fix"],
		["Recheck: full\nFAIL", "full"],
		["A test is missing.\n\nFAIL", "full"],
		["FAIL", "full"],
		["", "full"],
		["Recheck: fix\n\nOne more thing.\n\nFAIL", "full"],
		["Recheck: fix\nRecheck: full\nFAIL", "full"],
		["**Recheck: fix**\nFAIL", "full"],
		["`Recheck: fix`\nFAIL", "full"],
		["Recheck: fix.\nFAIL", "full"],
		["recheck: fix\nFAIL", "full"],
		["Recheck:fix\nFAIL", "full"],
		["- Recheck: fix\nFAIL", "full"],
		["FAIL\nRecheck: fix", "full"],
	] as const)
		assert.equal(recheckOf(message), recheck, JSON.stringify(message));
});

// A repository whose commit `from` a FAIL reviewed; `fix(change)` commits what `change` does to its files on top, answers why that fix
// needs a full round, and puts the branch back. `rule` holds held.ts and public.md.
const CODE = "// Adds tax.\nexport const tax = 1;\n\t// Rounds.\nexport const round = 2;\n";
const TEST = '// The tax.\ntest("tax", () => {\n\tassert.equal(tax, 1);\n});\n';
function repository() {
	const root = gitRepository({ "src/shop.ts": CODE, "src/held.ts": CODE, "test/shop.test.ts": TEST, "packages/a/test/deep.test.ts": TEST, "test/notes.md": "One.\n", "docs/shop.md": "Old.\n", "docs/public.md": "Old.\n", "AGENTS.md": "Old.\n", "packages/a/CLAUDE.md": "Old.\n", "style.css": "a {}\n" });
	// Git's answer whatever its exit, as `branchOf` reads it.
	const git = (...args: string[]) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-C", root, ...args], { encoding: "utf8" }).stdout.trim();
	const from = git("rev-parse", "HEAD");
	const write = (path: string, text: string | Uint8Array) => (mkdirSync(dirname(join(root, path)), { recursive: true }), writeFileSync(join(root, path), text));
	const rule = (path: string) => (/held\.ts$/.test(path) ? "on the list" : /public\.md$/.test(path) ? "a published page" : undefined);
	const why = () => fullRound(git, from, git("rev-parse", "HEAD"), rule);
	const fix = (change: () => void) => {
		change();
		git("add", "--all");
		git("commit", "--quiet", "--allow-empty", "-m", "fix");
		const said = why();
		git("reset", "--quiet", "--hard", from);
		return said;
	};
	return { root, git, from, write, fix, why };
}

test("a fix of nothing but docs, added test lines and whole // lines gets a short check", () => {
	const { root, write, fix } = repository();
	const fixes: Readonly<Record<string, () => void>> = {
		"no file": () => undefined,
		"a doc changed": () => write("docs/shop.md", "New.\n"),
		"a doc added": () => write("docs/new.md", "New.\n"),
		"a doc whose name begins like an agent's": () => write("docs/AGENTS-guide.md", "New.\n"),
		"a doc whose name ends like an agent's": () => write("docs/OUR-AGENTS.md", "New.\n"),
		"lines added to a test": () => write("test/shop.test.ts", `${TEST}test("zero", () => {});\n`),
		"lines added to a test deeper in": () => write("packages/a/test/deep.test.ts", `import a from "a";\n${TEST}`),
		"a test added": () => write("packages/b/test/new.test.ts", TEST),
		"an executable test added": () => (write("test/run.sh", "#!/bin/sh\n"), chmodSync(join(root, "test/run.sh"), 0o755)),
		"// lines changed, added and removed": () => write("src/shop.ts", "// Adds the tax.\n// Twice.\nexport const tax = 1;\nexport const round = 2;\n"),
		"a // line with a Windows line end": () => write("src/shop.ts", `${CODE}  // Ends.\r\n`),
		"a source file of // lines added": () => write("src/note.ts", "// Nothing yet.\n"),
		"a // line in a file whose name Git reads as a pattern that is not itself": () => write("src/[a].ts", "// Nothing yet.\n"),
		"all at once": () => (write("docs/shop.md", "New.\n"), write("test/new.test.ts", TEST), write("src/shop.ts", `// Head.\n${CODE}`)),
	};
	for (const [name, change] of Object.entries(fixes)) assert.equal(fix(change), undefined, name);
});

test("any other fix is a full round, the first file that causes it named", () => {
	const { root, write, fix } = repository();
	const beyond = (path: string) => `changes "${path}" beyond whole // lines`;
	const loosened = (path: string) => `changes or removes a line of "${path}", an existing test file`;
	const fixes: readonly (readonly [string, () => void, string])[] = [
		["a code line changed", () => write("src/shop.ts", CODE.replace("tax = 1", "tax = 2")), beyond("src/shop.ts")],
		["a code line removed", () => write("src/shop.ts", CODE.replace("export const tax = 1;\n", "")), beyond("src/shop.ts")],
		["code put in a comment", () => write("src/shop.ts", CODE.replace("export const tax", "// export const tax")), beyond("src/shop.ts")],
		["a comment after code", () => write("src/shop.ts", CODE.replace("tax = 1;", "tax = 1; // Tax.")), beyond("src/shop.ts")],
		["a /* comment", () => write("src/shop.ts", `/* Head. */\n${CODE}`), beyond("src/shop.ts")],
		["a blank line", () => write("src/shop.ts", `${CODE}\n`), beyond("src/shop.ts")],
		["code after a lone carriage return", () => write("src/shop.ts", `${CODE}// Ends.\rtax();\n`), beyond("src/shop.ts")],
		["code after a line separator", () => write("src/shop.ts", `${CODE}// Ends.\u2028tax();\n`), beyond("src/shop.ts")],
		["a # comment", () => write("run.sh", "# Runs.\n"), beyond("run.sh")],
		["an empty source file", () => write("src/empty.ts", ""), beyond("src/empty.ts")],
		["a doc of another ending", () => write("docs/shop.MD", "New.\n"), beyond("docs/shop.MD")],
		["a name that only begins like a folder of tests", () => write("testing/a.ts", "a();\n"), beyond("testing/a.ts")],
		["a folder whose name only ends like one of tests", () => write("src/latest/pay.ts", "a();\n"), beyond("src/latest/pay.ts")],
		["such a folder at the top", () => write("contest/pay.ts", "a();\n"), beyond("contest/pay.ts")],
		["a test outside test/", () => write("src/shop.test.ts", TEST), beyond("src/shop.test.ts")],
		["a file named test", () => write("src/test", "a();\n"), beyond("src/test")],
		// Without `:(literal)` Git reads `:/shop.ts` as shop.ts from the top, and shows that file's lines in its place.
		["a path Git reads as another's", () => (write(":/shop.ts", "a();\n"), write("shop.ts", "// Sells.\n")), beyond(":/shop.ts")],
		["a binary file", () => write("logo.png", Uint8Array.of(0, 1, 2)), beyond("logo.png")],
		["a test line changed", () => write("test/shop.test.ts", TEST.replace("tax, 1", "tax, 2")), loosened("test/shop.test.ts")],
		["a test line removed", () => write("test/shop.test.ts", TEST.replace("\tassert.equal(tax, 1);\n", "")), loosened("test/shop.test.ts")],
		["a test's comment changed", () => write("test/shop.test.ts", TEST.replace("The tax", "Tax")), loosened("test/shop.test.ts")],
		["a test deeper in changed", () => write("packages/a/test/deep.test.ts", TEST.replace("tax, 1", "tax, 2")), loosened("packages/a/test/deep.test.ts")],
		["a test's *.md fixture changed", () => write("test/notes.md", "Two.\n"), loosened("test/notes.md")],
		["a doc deleted", () => rmSync(join(root, "docs/shop.md")), 'deletes "docs/shop.md"'],
		["a test deleted", () => rmSync(join(root, "test/shop.test.ts")), 'deletes "test/shop.test.ts"'],
		["a doc renamed", () => renameSync(join(root, "docs/shop.md"), join(root, "docs/store.md")), 'deletes "docs/shop.md"'],
		["a doc made executable", () => chmodSync(join(root, "docs/shop.md"), 0o755), 'changes the type or mode of "docs/shop.md"'],
		["a doc made a symlink", () => (rmSync(join(root, "docs/shop.md")), symlinkSync("../src/shop.ts", join(root, "docs/shop.md"))), 'changes the type or mode of "docs/shop.md"'],
		["a symlink added under test/", () => symlinkSync("../src", join(root, "test/src")), 'changes the type or mode of "test/src"'],
		["AGENTS.md", () => write("AGENTS.md", "New.\n"), 'changes "AGENTS.md", which instructs agents'],
		["CLAUDE.md in a folder", () => write("packages/a/CLAUDE.md", "New.\n"), 'changes "packages/a/CLAUDE.md", which instructs agents'],
		["an agents.md added under test/", () => write("test/agents.md", "New.\n"), 'changes "test/agents.md", which instructs agents'],
		["a published page", () => write("docs/public.md", "New.\n"), 'changes "docs/public.md", a published page'],
		["a published page under test/", () => write("test/public.md", "New.\n"), 'changes "test/public.md", a published page'],
		["a // line of a file on the list", () => write("src/held.ts", `// Head.\n${CODE}`), 'changes "src/held.ts", on the list'],
		["code beside a doc and a test", () => (write("docs/shop.md", "New.\n"), write("src/shop.ts", "a();\n"), write("test/new.test.ts", TEST)), beyond("src/shop.ts")],
	];
	for (const [name, change, why] of fixes) assert.equal(fix(change), why, name);
});

test("a submodule, a name that is not UTF-8, and a file the worktree's config or .gitattributes would hide are full rounds", { skip: process.platform !== "linux" && "a file name of any bytes is Linux's" }, () => {
	const { root, git, from, write, fix } = repository();
	assert.equal(fix(() => writeFileSync(Buffer.concat([Buffer.from(`${root}/src/`), Buffer.from([0xff]), Buffer.from(".ts")]), "a();\n")), 'changes "src/\ufffd.ts" beyond whole // lines');
	git("config", "diff.ignoreSubmodules", "all");
	git("update-index", "--add", "--cacheinfo", `160000,${from},test/vendor`);
	git("commit", "--quiet", "-m", "fix");
	assert.equal(fullRound(git, from, git("rev-parse", "HEAD")), 'changes the type or mode of "test/vendor"');
	git("reset", "--quiet", "--hard", from);
	for (const [key, value] of [["color.ui", "always"], ["diff.noprefix", "true"], ["diff.external", "true"], ["diff.renames", "copies"], ["diff.hide.textconv", "true"], ["diff.hide.command", "true"]] as const) git("config", key, value);
	writeFileSync(join(root, ".git/info/attributes"), "*.ts diff=hide\n*.css -diff\n");
	assert.equal(fix(() => write("src/shop.ts", "a();\n")), 'changes "src/shop.ts" beyond whole // lines');
	assert.equal(fix(() => write("style.css", "b {}\n")), 'changes "style.css" beyond whole // lines');
	assert.equal(fix(() => write("test/shop.test.ts", "a();\n")), 'changes or removes a line of "test/shop.test.ts", an existing test file');
	assert.equal(fix(() => write("src/shop.ts", `// Head.\n${CODE}`)), undefined);
});

test("a fix with a merge commit, or not built on the commit reviewed, is a full round", () => {
	const { git, from, write, why } = repository();
	git("checkout", "--quiet", "-b", "main2");
	write("docs/main.md", "Main.\n");
	git("add", "--all");
	git("commit", "--quiet", "-m", "main");
	git("checkout", "--quiet", "-b", "branch", from);
	git("commit", "--quiet", "--allow-empty", "-m", "fix");
	git("merge", "--quiet", "--no-edit", "main2");
	const merge = git("rev-parse", "HEAD");
	git("commit", "--quiet", "--allow-empty", "-m", "after");
	assert.equal(why(), `holds the merge commit ${merge.slice(0, 7)}`);
	git("checkout", "--quiet", "--orphan", "other");
	git("commit", "--quiet", "-m", "rewritten");
	assert.equal(why(), "is not built on it");
});

test("the commit the worker's instruction names is the one the extension reads back", () => {
	const commit = "0123456789abcdef0123456789abcdef01234567";
	assert.equal(FIX_SINCE.exec(`Review r says FAIL. ${fixNote(commit)}`)?.[1], commit);
	assert.equal(fixNote(commit).includes("\n"), false, "on the instruction's first line");
});

test("a project's piece may name its published pages, a list of glob patterns from its root; anything else is refused before the setup", async () => {
	const load = async (piece: unknown) => {
		const fake = fakeHost({ name: "delivery" });
		fake.provide("projects", () => [{ name: "acme", path: temporaryFolder(), prefix: "AC", pieces: { delivery: piece } }]);
		await fake.setup(delivery());
	};
	for (const published of [[], ["README.md", "docs/**"]]) await load({ autoMerge: false, published });
	const message = 'project acme: delivery.project(...): published: expected a list of glob patterns from a project\'s root, such as "**/env.ts"';
	for (const published of ["docs/**", null, [""], ["/docs/**"], [1], {}]) await assert.rejects(load({ autoMerge: true, published }), { message }, JSON.stringify(published));
	await assert.rejects(load({ published: ["docs/**"] }), { message: "project acme: delivery.project(...): expected { autoMerge }, true or false" });
});
