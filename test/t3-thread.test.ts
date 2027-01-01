import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "@arthur/core/testing";

// AR0896: the t3code plugin beside the real plugins. In a T3 Code thread the real CLI runs what a job may run and refuses the
// rest, a command's own refusals inside a job included; a ticket it hands over (AR0899) is never pre-approved; and no role's prompt
// says a word of T3 Code, with the plugin or without. AR0928: the Effort lines it refuses in a goal are those orchestration refuses.

const PACKAGES = join(import.meta.dirname, "..", "packages");
const PLUGINS = ["orchestration", "projects", "delivery", "develop", "findings", "github", "machines", "manage", "models", "resources", "schedule", "session", "stats"];
const config = (t3code: string) => `${[...PLUGINS, "t3code"].map((name) => `import { ${name} } from ${JSON.stringify(join(PACKAGES, name, "src", `${name}.ts`))};`).join("\n")}
const prompts = { name: "prompts", setup(host) {
	host.commands.register({ name: "prompts", doc: new URL("./doc.md", import.meta.url), inJob: true, run({ args }) { for (const role of args) console.log(host.jobs.prompt(role).prompt); } });
} };
export default { plugins: [orchestration({}), projects({ folders: ["projects/shop"] }), delivery({}), develop({}), findings({}), github({ instances: [{ tokenEnv: "ARTHUR_GITHUB_TOKEN" }] }),
	machines({}), manage({}), models({}), resources({}), schedule({ file: ".arthur/schedule.json" }), session({}), stats(), prompts, ${t3code}].filter(Boolean) };
`;

function shop(t3code: string): string {
	const folder = temporaryFolder();
	const board = [{ id: "SH0001", title: "Shop", status: "planned", path: "spec/features/SH0001-shop/ticket.md", updated: "2026-10-21T08:00:00Z" }];
	for (const [path, text] of Object.entries({ "arthur.config.ts": config(t3code), "doc.md": "# prompts\n", "projects/shop/project.config.ts": 'export default [{ projects: { prefix: "SH", path: "../.." } }];\n', "spec/features/SH0001-shop/ticket.md": "# SH0001 - Shop\n", "spec/build.json": JSON.stringify(board) })) {
		mkdirSync(dirname(join(folder, path)), { recursive: true });
		writeFileSync(join(folder, path), text);
	}
	execFileSync("git", ["init", "--quiet", "--initial-branch=main"], { cwd: folder });
	return folder;
}

const THREAD = { T3CODE_THREAD_ID: "8e37eafb" };
const arthur = (folder: string, ...args: string[]) => started(folder, THREAD, "", ...args);
function started(folder: string, more: Readonly<Record<string, string>>, input: string, ...args: string[]) {
	const env = { PATH: process.env.PATH ?? "", HOME: folder, XDG_CONFIG_HOME: join(folder, ".config"), NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE, ARTHUR_GITHUB_TOKEN: "t", ...more };
	return spawnSync(process.execPath, [join(PACKAGES, "core", "src", "cli.ts"), ...args], { cwd: folder, encoding: "utf8", input, env });
}

test("in a T3 thread the commands that change Arthur's state are refused, whole or by their own refusal inside a job, and those that read run", () => {
	const folder = shop("t3code()");
	const whole = /^arthur [a-z-]+: refused in a process started from T3 Code: /;
	const own = /refused inside a job t3code-thread: /;
	const job = "2026-10-23-worker-00000001";
	for (const [refusal, ...args] of [
		[whole, "spawn", "Fix it."],
		[whole, "merge", job],
		[whole, "decision", "answer", "SH-D1", "--decided", "Yes", "yes"],
		[whole, "ticket", "status", "SH0001", "dropped"],
		[whole, "stop", job],
		[whole, "restart"],
		[own, "schedule", "add", "nightly", "03:00", "--task", "Audit."],
		[own, "ci", "main", "--rerun"],
		[own, "github", "issue", "close", "1"],
		[own, "remote-job", "prune", join(folder, ".arthur"), job, ""],
	] as const) {
		const run = arthur(folder, ...args);
		assert.deepEqual([run.status, run.stdout], [1, ""], args.join(" "));
		assert.match(run.stderr, refusal, args.join(" "));
	}
	assert.match(arthur(folder, "board").stdout, /^SH0001 planned /);
	assert.equal(arthur(folder, "jobs").stdout, "no jobs\n");
	assert.equal(JSON.parse(readFileSync(join(folder, "spec", "build.json"), "utf8"))[0].status, "planned");
});

test("a ticket handed over from a T3 thread is not pre-approved, though it meets every other rule of autopilot; without its source line it is", () => {
	const folder = shop("t3code()");
	const values = { title: "Mend it", kind: "fix", description: "d", goal: "g", done_means: "- A test proves it.", scope_in: "- `src/a.ts`: the fix." };
	const call = `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "ticket_new", arguments: values } })}\n`;
	const path = "spec/features/SH0002-mend-it/ticket.md";
	assert.equal(JSON.parse(started(folder, THREAD, call, "mcp").stdout).result.content[0].text, `SH0002 planning ${path}`);
	// As if the coordinator had named a finding as its source too.
	writeFileSync(join(folder, "spec/features/SH0001-shop/findings.md"), "## F1. It broke\n");
	const file = join(folder, path);
	writeFileSync(file, `${readFileSync(file, "utf8")}- 2026-10-21: Source: F1 of SH0001\n`);
	const preApproved = () => started(folder, {}, "", "ticket", "status", "SH0002", "planned", "--autopilot");
	const refused = preApproved();
	assert.deepEqual([refused.status, refused.stdout, refused.stderr], [1, "", "arthur ticket: SH0002: not pre-approved: its Source is a writer outside Arthur: only the owner's word approves it\n"]);
	writeFileSync(file, readFileSync(file, "utf8").replace(/^.*Source: written by .*\n/m, ""));
	const passed = preApproved();
	assert.deepEqual([passed.status, passed.stderr], [0, ""]);
	assert.match(passed.stdout, /^SH0002 planned: Pre-approved by policy: fix from F1 of SH0001, /);
});

test("each Effort line that orchestration refuses at a worker's spawn is refused by ticket_new, and no other but - Effort: high", () => {
	const folder = shop("t3code()");
	const marks = ["", "- ", "* ", "+ ", "• ", "– ", "— ", "1. ", "2) ", "  - ", "-\t", "-", "*", "- [ ] ", "- [x] ", "- **", "- _", "`- ", "> - ", "- > ", "_", "**", "- We judged the ", "No "];
	const words = ["Effort: high", "effort: medium", "EFFORT = low", "Effort high", "Effort** high", "Effort_: high", "Effort level: high", "Effort (money): high", "Effort is small", "Effort", "Effort:", "Efforts: none", "Éffort: high"];
	const lines = marks.flatMap((mark) => words.map((word) => `${mark}${word}`));
	// Orchestration names every ticket it refuses in one refusal of one spawn.
	const at = (index: number) => `spec/features/SH${1000 + index}-e/ticket.md`;
	for (const [index, line] of lines.entries()) {
		mkdirSync(dirname(join(folder, at(index))));
		writeFileSync(join(folder, at(index)), `# SH${1000 + index} - E\n\n## Goal\n\nIt pays.\n\n${line}\n\n- Kind: feat\n\n## Decisions\n`);
	}
	execFileSync("git", ["add", "spec"], { cwd: folder });
	execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", "commit", "--quiet", "-m", "tickets"], { cwd: folder });
	const { stderr } = started(folder, {}, "", "spawn", lines.map((_, index) => `Ticket: ${at(index)}`).join("\n"));
	const spawn = lines.filter((_, index) => stderr.includes(`SH${1000 + index}: its Goal line "`));
	assert.ok(spawn.length > 100 && spawn.length < lines.length - 50, stderr);
	const values = { title: "Mend it", kind: "fix", description: "d", done_means: "- A test proves it.", scope_in: "- `src/a.ts`: the fix." };
	const calls = lines.map((line, id) => `${JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "ticket_new", arguments: { ...values, goal: `It pays.\n\n${line}` } } })}\n`);
	const answers = started(folder, THREAD, calls.join(""), "mcp").stdout.trim().split("\n").map((each) => JSON.parse(each).result.content[0].text as string);
	assert.equal(answers.length, lines.length);
	for (const answer of answers) assert.match(answer, /^SH\d+ planning |^ticket_new: goal: .* a line opens with Effort, /);
	assert.deepEqual(lines.filter((_, index) => answers[index]?.startsWith("ticket_new: ")), lines.filter((line) => spawn.includes(line) || line === "- Effort: high"));
});

test("every role's prompt is the same with t3code, disabled and absent, and names no T3 Code", () => {
	const [on, ...off] = ["t3code()", "t3code({ enabled: false })", "undefined"].map((t3code) => {
		const folder = shop(t3code);
		const roles = [...arthur(folder, "roles").stdout.matchAll(/^([a-z][a-z-]*): /gm)].map((match) => match[1] as string);
		assert.ok(["worker", "reviewer", "planner", "coordinator"].every((role) => roles.includes(role)), roles.join(", "));
		const run = arthur(folder, "prompts", ...roles);
		assert.deepEqual([run.status, run.stderr], [0, ""]);
		return run.stdout.replaceAll(folder, "<folder>");
	});
	for (const each of off) assert.equal(each, on);
	assert.doesNotMatch(on ?? "", /t3/i);
});
