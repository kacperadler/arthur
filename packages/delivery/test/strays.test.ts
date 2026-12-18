import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "@arthur/core/testing";
import { codeCommits } from "../src/strays.ts";

// codeCommits on a real repository; the merge's own cases, through arthur merge, are merge-main.test.ts's.

// A new repository; `commit(files)` commits them and returns the short hash; `code(at, range)` runs codeCommits with Git in the folder `at` of it.
function repository() {
	const root = temporaryFolder();
	const git = (...words: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-C", root, ...words], { encoding: "utf8" }).trim();
	git("init", "--quiet");
	const commit = (files: Readonly<Record<string, string>>) => {
		for (const [path, text] of Object.entries(files)) {
			mkdirSync(dirname(join(root, path)), { recursive: true });
			writeFileSync(join(root, path), text);
		}
		git("add", "--all");
		git("commit", "--quiet", "-m", "change");
		return git("rev-parse", "--short", "HEAD");
	};
	const code = (at: string, range: string) => codeCommits((...words) => spawnSync("git", ["-C", join(root, at), ...words], { encoding: "utf8" }), range);
	return { commit, code };
}

test("in a project that is a subfolder of its repository, only the commits that change code inside it count", () => {
	const { commit, code } = repository();
	const base = commit({ "shop/package.json": '{ "name": "shop" }\n', "other/tool.ts": "export const tool = 1;\n" });
	commit({ "other/tool.ts": "export const tool = 2;\n" });
	const inside = commit({ "shop/cart.ts": "export const cart = 1;\n" });
	commit({ "shop/CHANGELOG.md": "# Changelog\n", "shop/spec/notes.md": "# Notes\n" });
	assert.deepEqual(code("shop", `${base}..HEAD`), [inside]);
	assert.equal(code(".", `${base}..HEAD`).length, 2, "from the top, the other folder's commit counts too");
});

test("the one literal swapped must be the version's: a key renamed into a second version is code; a bump after the same literal as a dependency's is not", () => {
	const { commit, code } = repository();
	// The second "1.0.0", a key, becomes "version": the text is one literal swapped and the version differs, but a key is gone.
	const base = commit({ "a/package.json": '{ "version": "1.0.0", "1.0.0": "version" }\n', "b/package.json": '{ "dependencies": { "acme": "1.0.0" }, "version": "1.0.0" }\n' });
	const renamed = commit({ "a/package.json": '{ "version": "1.0.0", "version": "version" }\n' });
	commit({ "b/package.json": '{ "dependencies": { "acme": "1.0.0" }, "version": "1.0.1" }\n' });
	assert.deepEqual(code(".", `${base}..HEAD`), [renamed]);
});
