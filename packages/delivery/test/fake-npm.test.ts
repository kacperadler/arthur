import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder, until } from "@arthur/core/testing";
import { fakeNpm } from "./fake-npm.ts";

// The merge tests' fake npm (fake-npm.ts), held against the real one on PATH, the SIGTERM case aside: both answer the same to what a merge runs.

// `wait` ends on its own after 10 s, so a failed test leaves no process for long.
const SCRIPTS = {
	check: "echo checked; echo warned >&2",
	test: "echo tested; exit 3",
	"commit-msg": "printf '[%s]'",
	term: "kill -TERM $$",
	wait: "trap 'echo caught; exit 5' TERM; echo ready; n=0; while [ $n -lt 100 ]; do sleep 0.1; n=$((n + 1)); done",
	quoted: `printf '%s' "a \\"test\\":\\"b\\", c\\\\d"`,
};
const banner = (name: keyof typeof SCRIPTS) => `\n> ${name}\n> ${SCRIPTS[name]}\n\n`;
// No "new version of npm" notice on the real one's stderr.
const env = { ...process.env, npm_config_update_notifier: "false" };

// A project with SCRIPTS, its package.json indented by `space`, the fake npm's path, and its calls.
function load(space?: number) {
	const project = temporaryFolder();
	writeFileSync(join(project, "package.json"), JSON.stringify({ scripts: SCRIPTS }, null, space));
	const bin = temporaryFolder();
	return { project, calls: fakeNpm(bin), fake: join(bin, "npm") };
}

test("the fake npm answers as the real one: the script's output after npm's two lines, none of them with --silent, the arguments after -- handed on as they are, the script's exit status, its death by a signal", () => {
	const { project, calls, fake } = load();
	const cases = [
		[["run", "check"], { status: 0, signal: null, stdout: `${banner("check")}checked\n`, stderr: "warned\n" }],
		[["test"], { status: 3, signal: null, stdout: `${banner("test")}tested\n`, stderr: "" }],
		[["run", "--silent", "commit-msg", "--", "a b", "c'd", ""], { status: 0, signal: null, stdout: "[a b][c'd][]", stderr: "" }],
		[["run", "term"], { status: null, signal: "SIGTERM", stdout: banner("term"), stderr: "" }],
		[["run", "quoted"], { status: 0, signal: null, stdout: `${banner("quoted")}a "test":"b", c\\d`, stderr: "" }],
	] as const;
	for (const [args, answer] of cases)
		for (const npm of [fake, "npm"]) {
			const { status, signal, stdout, stderr } = spawnSync(npm, args, { cwd: project, env, encoding: "utf8" });
			assert.deepEqual({ status, signal, stdout, stderr }, answer, `${npm} ${args.join(" ")}`);
		}
	assert.equal(calls(), "run check\ntest\nrun --silent commit-msg -- a b c'd \nrun term\nrun quoted\n", "each call of the fake noted, none of the real one");
});

test("the fake npm reads an indented package.json as one on a line, and fails on a script it does not hold", () => {
	const { project, fake } = load(2);
	const run = (...args: string[]) => {
		const { status, stdout, stderr } = spawnSync(fake, args, { cwd: project, env, encoding: "utf8" });
		return [status, stdout, stderr];
	};
	assert.deepEqual(run("run", "check"), [0, `${banner("check")}checked\n`, "warned\n"]);
	assert.deepEqual(run("run", "--silent", "quoted"), [0, 'a "test":"b", c\\d', ""]);
	assert.deepEqual(run("run", "lint"), [1, "", "fake npm: no script lint in package.json\n"]);
});

// The fake alone: the real npm adds its SIGTERM forwarder only once spawning the script returns (@npmcli/run-script's
// run-script-pkg.js), so the script can print `ready` first and npm die of the signal, the script never sent it (AR0757).
test("a SIGTERM sent to the fake npm while its script runs is the script's to handle, as the real one forwards it: npm ends when the script does, on its status", async (t) => {
	const { project, fake } = load();
	const child = spawn(fake, ["run", "wait"], { cwd: project, env, stdio: ["ignore", "pipe", "inherit"] });
	t.after(() => child.kill("SIGKILL"));
	let out = "";
	child.stdout.on("data", (chunk: Buffer) => (out += chunk));
	await until("the fake npm to run the script", () => out.endsWith("ready\n"));
	child.kill("SIGTERM");
	const [status, signal] = await once(child, "close");
	assert.deepEqual({ status, signal, out }, { status: 5, signal: null, out: `${banner("wait")}ready\ncaught\n` });
});
