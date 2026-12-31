import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { JOB_SCOPE } from "../src/inside-job.ts";
import { gitRepository, temporaryFolder } from "../src/testing.ts";

const CLI = join(import.meta.dirname, "..", "src", "cli.ts");
const CORE_LIST = "commands: config, continue, doctor, help, jobs, prune, remote-job, roles, run, send, setup, spawn, steer, stop, stopall, ticket, update, version\n";

// A plugin's commands as a config holds them, with the projects `acme` and `shop` in the config's folder: `echo` prints what it
// got and exits 3, `boom` throws, `gone` loses its doc file right after it registered it, before any `--help`.
const CONFIG = `import { rmSync } from "node:fs";
const doc = (name) => new URL("./" + name + ".md", import.meta.url);
export default { plugins: [{ name: "orchestration", setup(host) {
	host.provide("projects", () => [{ name: "acme", path: import.meta.dirname, prefix: "AC" }, { name: "shop", path: import.meta.dirname, prefix: "SH" }]);
	host.commands.register({ name: "echo", doc: doc("echo"), run: ({ args, project }) => { console.log(JSON.stringify({ args, project })); return 3; } });
	host.commands.register({ name: "quiet", doc: doc("quiet"), run: () => {} });
	host.commands.register({ name: "boom", doc: doc("boom"), run: async () => { throw new Error("it broke"); } });
	host.commands.register({ name: "gone", doc: doc("gone"), run: () => {} });
	rmSync(doc("gone"));
} }] };
`;

function project(config: string = CONFIG): string {
	const folder = temporaryFolder();
	writeFileSync(join(folder, "arthur.config.ts"), config);
	for (const name of ["echo", "quiet", "boom"]) writeFileSync(join(folder, `${name}.md`), `# arthur ${name}\n`);
	return folder;
}

function arthur(folder: string, ...args: string[]): { readonly status: number | null; readonly stdout: string; readonly stderr: string } {
	writeFileSync(join(folder, "gone.md"), "# arthur gone\n");
	return spawnSync(process.execPath, [CLI, ...args], { cwd: folder, encoding: "utf8", env: { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE } });
}

const ALL = "commands: boom, config, continue, doctor, echo, gone, help, jobs, prune, quiet, remote-job, roles, run, send, setup, spawn, steer, stop, stopall, ticket, update, version\n";

test("a plugin's command runs with its arguments and exits with its code; --project goes to the command, not its arguments", () => {
	const folder = project();
	const run = arthur(folder, "echo", "a b", "--project", "acme", "-x", "");
	assert.deepEqual([run.status, run.stdout, run.stderr], [3, `${JSON.stringify({ args: ["a b", "-x", ""], project: "acme" })}\n`, ""]);
	const before = arthur(folder, "--project", "acme", "echo");
	assert.deepEqual([before.status, before.stdout], [3, `${JSON.stringify({ args: [], project: "acme" })}\n`]);
	assert.equal(arthur(folder, "echo").stdout, `${JSON.stringify({ args: [] })}\n`);
	assert.deepEqual([arthur(folder, "quiet").status, arthur(folder, "quiet").stdout], [0, ""]);
});

// AR0705: a project agent's session sets ARTHUR_PROJECT, so its commands act on its project unless --project names another.
test("ARTHUR_PROJECT is the default of --project: a command gets it, --project wins over it, an empty one is none, an unknown one is refused", () => {
	const folder = project();
	const run = (value: string, ...args: string[]) => {
		writeFileSync(join(folder, "gone.md"), "# arthur gone\n");
		return spawnSync(process.execPath, [CLI, "echo", ...args], { cwd: folder, encoding: "utf8", env: { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE, ARTHUR_PROJECT: value } });
	};
	assert.deepEqual([run("shop").status, run("shop").stdout], [3, `${JSON.stringify({ args: [], project: "shop" })}\n`]);
	assert.equal(run("shop", "--project", "acme").stdout, `${JSON.stringify({ args: [], project: "acme" })}\n`);
	assert.equal(run("").stdout, `${JSON.stringify({ args: [] })}\n`);
	const unknown = run("blog");
	assert.deepEqual([unknown.status, unknown.stdout, unknown.stderr], [1, "", "arthur echo: unknown project blog; projects: acme, shop\n"]);
});

// AR0882: a command that names no project takes the one of the agent it runs for, which a plugin knows with no variable.
test("without --project or ARTHUR_PROJECT the project is what a plugin answers actor.project, checked like a named one; either of them wins over it", () => {
	const folder = project(CONFIG.replace('rmSync(doc("gone"));', 'host.provide("actor.project", () => readFileSync(new URL("./own", import.meta.url), "utf8") || undefined);').replace("import { rmSync }", "import { readFileSync }"));
	writeFileSync(join(folder, "gone.md"), "# arthur gone\n");
	const run = (own: string, value: string | undefined, ...args: string[]) => {
		writeFileSync(join(folder, "own"), own);
		const done = spawnSync(process.execPath, [CLI, "echo", ...args], { cwd: folder, encoding: "utf8", env: { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE, ...(value === undefined ? {} : { ARTHUR_PROJECT: value }) } });
		return [done.status, done.stdout, done.stderr];
	};
	const ran = (name?: string) => [3, `${JSON.stringify({ args: [], project: name })}\n`, ""];
	assert.deepEqual(run("shop", undefined), ran("shop"));
	assert.deepEqual(run("shop", ""), ran("shop"));
	assert.deepEqual(run("shop", "acme"), ran("acme"));
	assert.deepEqual(run("shop", undefined, "--project", "acme"), ran("acme"));
	assert.deepEqual(run("", undefined), ran(), "no agent's command");
	assert.deepEqual(run("blog", undefined), [1, "", "arthur echo: unknown project blog; projects: acme, shop\n"]);
	const logged = readFileSync(join(folder, ".arthur", "events.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line).data.project);
	assert.deepEqual(logged.slice(0, 2), ["shop", "shop"], "command-ran names it, as the one a variable names");
});

// AR0528: who ran what, after it returned; the config's plugin answers `actor` as the coordinator once `coordinator.md` exists.
// AR0764: `boom` keeps its first word in the log, `quiet` none, `echo`, without loggedWords, every one.
test("each command run logs command-ran with its arguments up to its loggedWords, --project and exit code, stamped with who ran it; an unknown command, --help and a config that does not load log none", () => {
	const own = CONFIG.replace("import { rmSync }", "import { existsSync, rmSync }").replace('name: "boom", doc: doc("boom")', 'name: "boom", doc: doc("boom"), loggedWords: 1').replace('name: "quiet", doc: doc("quiet")', 'name: "quiet", doc: doc("quiet"), loggedWords: 0');
	const folder = project(own.replace('rmSync(doc("gone"));', 'rmSync(doc("gone"));\n\thost.provide("actor", () => (existsSync(doc("coordinator")) ? { actor: "coordinator", on: [7, 9] } : undefined));'));
	assert.equal(arthur(folder, "echo", "a b", "--project", "acme", "c", "s3cr3t").status, 3);
	assert.equal(arthur(folder, "boom", "kept", "s3cr3t").status, 1);
	assert.equal(arthur(folder, "echo", "--project", "blog").status, 1);
	for (const [args, code] of [[["nothing"], 2], [["echo", "--help"], 0], [["--project"], 2]] as const) assert.equal(arthur(folder, ...args).status, code, args.join(" "));
	writeFileSync(join(folder, "coordinator.md"), "");
	assert.equal(arthur(folder, "quiet", "s3cr3t").status, 0);
	const terminal = { actor: `user:terminal:${userInfo().username}` };
	const logged = readFileSync(join(folder, ".arthur", "events.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
	assert.deepEqual(logged.map(({ plugin, by, name, data }) => [plugin, by, name, data]), [
		["core", terminal, "command-ran", { command: "echo", args: ["a b", "c", "s3cr3t"], project: "acme", code: 3 }],
		["core", terminal, "command-ran", { command: "boom", args: ["kept"], code: 1 }],
		["core", terminal, "command-ran", { command: "echo", args: [], project: "blog", code: 1 }],
		["core", { actor: "coordinator", on: [7, 9] }, "command-ran", { command: "quiet", args: [], code: 0 }],
	]);
	const broken = project(CONFIG.replace('"orchestration"', '"schedule"'));
	assert.equal(arthur(broken, "version").status, 0);
	assert.equal(existsSync(join(broken, ".arthur", "events.jsonl")), false, "without the load there is no log to write to");
});

test("--help and arthur help print a command's doc file, the core's and a plugin's", () => {
	const folder = project();
	for (const args of [["echo", "--help"], ["help", "echo"], ["echo", "x", "--help", "--project", "acme"]])
		assert.deepEqual([arthur(folder, ...args).status, arthur(folder, ...args).stdout], [0, "# arthur echo\n"], args.join(" "));
	assert.match(arthur(folder, "help", "help").stdout, /^# arthur help\n/);
	assert.match(arthur(folder, "config", "--help").stdout, /^# arthur config check\n/);
});

// AR0557: a command with groups of verbs has a page per group beside its own, `<doc>-<word>.md`.
test("arthur <command> <word> --help prints the group's page beside the command's doc when it exists, else the command's own", () => {
	const folder = project();
	writeFileSync(join(folder, "echo-pr.md"), "# arthur echo pr\n");
	// A page whose word is not lowercase exists too: only the word's form keeps it out.
	writeFileSync(join(folder, "echo-PR.md"), "# arthur echo PR\n");
	for (const args of [["echo", "pr", "--help"], ["echo", "pr", "list", "--help"], ["--project", "acme", "echo", "pr", "--help"]])
		assert.deepEqual([arthur(folder, ...args).status, arthur(folder, ...args).stdout], [0, "# arthur echo pr\n"], args.join(" "));
	// No page for the word, a word that is no group's name, one that reaches another file, or the word after --help: the command's own.
	for (const args of [["echo", "x", "--help"], ["echo", "PR", "--help"], ["echo", "x/../quiet", "--help"], ["echo", "--help", "pr"], ["help", "echo"]])
		assert.deepEqual([arthur(folder, ...args).status, arthur(folder, ...args).stdout], [0, "# arthur echo\n"], args.join(" "));
});

test("arthur help, arthur --help and arthur alone list every command", () => {
	const folder = project();
	for (const args of [["help"], ["--help"], []]) {
		const run = arthur(folder, ...args);
		assert.deepEqual([run.status, run.stdout.split("\n")[1], run.stderr], [0, ALL.trim(), ""], args.join(" "));
	}
	assert.equal(arthur(folder, "help", "echo", "boom").status, 2);
});

test("an unknown command prints one line on stderr and nothing on stdout; a name differing only in case is unknown", () => {
	const folder = project();
	for (const args of [["nothing"], ["Echo"], ["ECHO", "--help"], ["help", "Echo"]]) {
		const run = arthur(folder, ...args);
		const name = args.at(-1) === "--help" ? args[0] : args.at(-1);
		assert.deepEqual([run.status, run.stdout, run.stderr], [2, "", `arthur: unknown command ${name}; arthur help lists the commands\n`], args.join(" "));
	}
});

// AR0895: two plugins provide `command.refuse`; the first answers what `answer.json` holds for the command (`throw` throws it), and
// notes what it is asked in `asked.jsonl`; the second always answers `second`, for `boom` alone.
test("a plugin's command.refuse is asked before a command runs: a text refuses it with that text, exit 1, any other answer lets it run; --help is not asked", () => {
	const folder = project(`import { appendFileSync, readFileSync } from "node:fs";
${CONFIG.replace('import { rmSync } from "node:fs";\n', "").replace('name: "quiet", doc: doc("quiet")', 'name: "quiet", doc: doc("quiet"), inJob: true').replace('rmSync(doc("gone"));', `host.provide("command.refuse", (asked) => {
		appendFileSync(new URL("./asked.jsonl", import.meta.url), JSON.stringify(asked) + "\\n");
		const answer = JSON.parse(readFileSync(new URL("./answer.json", import.meta.url), "utf8"))[asked.command];
		if (answer?.throw) throw new Error(answer.throw);
		return answer;
	});`).replace("} }] };", '} }, { name: "second", setup(host) { host.provide("command.refuse", ({ command }) => (command === "boom" ? "second" : undefined)); } }] };')}`);
	const answers = (each: Readonly<Record<string, unknown>>) => writeFileSync(join(folder, "answer.json"), JSON.stringify(each));
	const ran = (...args: string[]) => {
		const { status, stdout, stderr } = arthur(folder, ...args);
		return [status, stdout, stderr];
	};
	const echoed = [3, `${JSON.stringify({ args: ["x"] })}\n`, ""];
	answers({ echo: "use another terminal", ticket: "not from here" });
	assert.deepEqual(ran("echo", "x"), [1, "", "arthur echo: use another terminal\n"]);
	assert.deepEqual(ran("echo", "x", "--project", "blog"), [1, "", "arthur echo: use another terminal\n"], "before the project is looked at");
	assert.deepEqual(ran("ticket", "new", "Lost"), [1, "", "arthur ticket: not from here\n"], "a command of the core too");
	assert.equal(existsSync(join(folder, "spec")), false, "the refused command ran nothing");
	assert.deepEqual(ran("quiet"), [0, "", ""], "no text for it");
	assert.deepEqual(ran("boom"), [1, "", "arthur boom: second\n"], "the next plugin's text");
	const asked = readFileSync(join(folder, "asked.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
	assert.deepEqual(asked, [["echo", false], ["echo", false], ["ticket", false], ["quiet", true], ["boom", false]].map(([command, inJob]) => ({ command, inJob })));
	assert.deepEqual(ran("echo", "--help"), [0, "# arthur echo\n", ""]);
	for (const other of [undefined, null, "", true, 7, {}, ["no"]]) {
		answers({ echo: other });
		assert.deepEqual(ran("echo", "x"), echoed, JSON.stringify(other));
	}
	answers({ echo: { throw: "cannot tell" } });
	assert.deepEqual(ran("echo", "x"), [1, "", "arthur echo: cannot tell\n"], "a provider that throws refuses too");
	const logged = readFileSync(join(folder, ".arthur", "events.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line).data);
	assert.deepEqual(logged[0], { command: "echo", args: ["x"], code: 1 }, "a refused command is logged as any other");
});

test("--help on a command whose doc file was deleted after load says so", () => {
	const folder = project();
	const run = arthur(folder, "gone", "--help");
	assert.deepEqual([run.status, run.stdout, run.stderr], [1, "", `arthur gone: its doc file ${join(folder, "gone.md")} was deleted after Arthur loaded\n`]);
	assert.equal(arthur(folder, "help", "gone").status, 1);
	assert.equal(arthur(folder, "gone").status, 0);
});

test("a command that throws prints its message, not a stack, and exits 1", () => {
	const run = arthur(project(), "boom");
	assert.deepEqual([run.status, run.stdout, run.stderr], [1, "", "arthur boom: it broke\n"]);
});

test("--project without a name, or twice, is wrong usage", () => {
	const folder = project();
	for (const [args, problem] of [
		[["echo", "--project"], "--project needs a project name"],
		[["echo", "--project", "--help"], "--project needs a project name"],
		[["--project", "a", "echo", "--project", "b"], "--project given twice: a, b"],
	] as const) {
		const run = arthur(folder, ...args);
		assert.deepEqual([run.status, run.stdout, run.stderr.split("\n")[0]], [2, "", `arthur: ${problem}`], args.join(" "));
	}
});

test("a --project name Arthur does not know is refused before the command runs, naming the known projects", () => {
	const folder = project();
	for (const [args, refusal] of [
		[["echo", "--project", "blog"], "arthur echo: unknown project blog"],
		[["--project", "Acme", "echo"], "arthur echo: unknown project Acme"],
		[["version", "--project", "blog"], "arthur version: unknown project blog"],
	] as const) {
		const run = arthur(folder, ...args);
		assert.deepEqual([run.status, run.stdout, run.stderr], [1, "", `${refusal}; projects: acme, shop\n`], args.join(" "));
	}
	assert.equal(arthur(folder, "echo", "--project", "shop").stdout, `${JSON.stringify({ args: [], project: "shop" })}\n`);
	const unlisted = project(CONFIG.replace(/\thost\.provide\("projects".*\n/, ""));
	const outside = arthur(unlisted, "echo", "--project", "acme");
	assert.deepEqual([outside.status, outside.stdout, outside.stderr], [1, "", `arthur echo: unknown project acme; no plugin provides the project list and ${unlisted} is not in a Git repository\n`]);
	assert.equal(arthur(unlisted, "echo").status, 3);
	gitRepository(null, unlisted);
	const repository = basename(unlisted);
	const other = arthur(unlisted, "echo", "--project", "acme");
	assert.deepEqual([other.status, other.stdout, other.stderr], [1, "", `arthur echo: unknown project acme; the only project is ${repository}\n`]);
	assert.equal(arthur(unlisted, "echo", "--project", repository).status, 3);
});

test("when the config does not load, the core's commands still run and a list of commands says why the others are missing", () => {
	const folder = project(CONFIG.replace('"orchestration"', '"schedule"'));
	const check = arthur(folder, "config", "check");
	const refusal = `${join(folder, "arthur.config.ts")}: plugins: orchestration is required and missing; add orchestration({ ... })`;
	const untyped = `types not checked: typescript is not installed beside ${join(folder, "arthur.config.ts")}; npm ci installs it with the dev dependencies`;
	assert.deepEqual([check.status, check.stdout, check.stderr], [1, `${refusal}\n${untyped}\nno enabled plugin names an env variable\n`, ""]);
	const why = `only the core's commands are listed: arthur.config.ts did not load:\n${refusal}\n`;
	const unknown = arthur(folder, "echo");
	assert.deepEqual([unknown.status, unknown.stdout, unknown.stderr], [2, "", `arthur: unknown command echo; arthur help lists the commands\n${why}`]);
	const help = arthur(folder, "help");
	assert.deepEqual([help.status, help.stdout.split("\n")[1], help.stderr], [0, CORE_LIST.trim(), why]);
	const none = arthur(temporaryFolder(), "echo");
	assert.match(none.stderr, /did not load:\nconfig file not found: .*arthur\.config\.ts\n$/);
});

// Each core command's arguments past its own usage check, so that only the missing load can stop it.
const PAST_USAGE: Readonly<Record<string, readonly string[]>> = {
	config: ["check"], continue: ["x", "go on"], prune: ["--all"], send: ["f"], spawn: ["a task"], steer: ["x", "turn"], stop: ["x"], ticket: ["new", "Lost"],
};

test("arthur help --help names the core's commands as the list prints them without the load, and which of them refuse", () => {
	const folder = temporaryFolder();
	const page = readFileSync(join(import.meta.dirname, "..", "docs", "commands", "help.md"), "utf8");
	const bullet = page.split("\n").find((line) => line.startsWith("- When `arthur.config.ts` or a plugin does not load")) ?? "";
	const names = (text: string) => [...text.matchAll(/`([a-z-]+)`/g)].map(([, name]) => name);
	const [listed = "", rest = ""] = bullet.split(" and listing the commands says why.");
	const [running = "", refusing = ""] = rest.split("the others refuse");
	const list = arthur(folder, "help").stdout.split("\n")[1] ?? "";
	assert.deepEqual([list, `commands: ${names(listed).join(", ")}\n`], [CORE_LIST.trim(), CORE_LIST]);
	const [refuse, run] = [names(refusing), names(running)];
	const commands = list.replace("commands: ", "").split(", ");
	const outcomes = commands.map((name) => {
		const { status, stderr } = arthur(folder, name, ...(name === "remote-job" ? ["records", join(folder, "home"), "x=0:0"] : PAST_USAGE[name] ?? []));
		const refused = new RegExp(`^arthur ${name}: (.+, and )?arthur\\.config\\.ts did not load:\\nconfig file not found`).test(stderr);
		return [name, refused, !refused, refused ? status : status === 2 ? "usage" : "past usage"];
	});
	assert.deepEqual(outcomes, commands.map((name) => [name, refuse.includes(name), run.includes(name), refuse.includes(name) ? 1 : "past usage"]));
});

test("a plugin registering a core command's name refuses the load, and the list says so", () => {
	const folder = project(CONFIG.replace('name: "quiet"', 'name: "config"'));
	const run = arthur(folder, "help");
	assert.match(run.stderr, /plugin orchestration: setup failed: command config: registered by core and by orchestration/);
});

// One project in the config's folder, provided by the required plugin as the projects plugin will, and `board`, which prints
// the whole board through `host.board` as the orchestration plugin's `arthur board all` does.
const BOARD = `export default { plugins: [{ name: "orchestration", setup(host) {
	host.provide("projects", () => [{ name: "demo", path: import.meta.dirname, prefix: "DM" }]);
	host.commands.register({ name: "board", doc: new URL("./quiet.md", import.meta.url), run: () => console.log(host.board.full()) });
} }] };
`;

test("arthur ticket creates, moves and lists tickets on the project's board, and logs each change as the core's event", () => {
	const folder = project(BOARD);
	const path = "spec/features/DM0001-board-from-the-shell/ticket.md";
	const created = arthur(folder, "ticket", "new", "Board", "from the shell");
	assert.deepEqual([created.status, created.stdout, created.stderr], [0, `DM0001 ${path}\n`, ""]);
	assert.match(readFileSync(join(folder, path), "utf8"), /^# DM0001 - Board from the shell\n/);
	// No plugin checks the owner's decision here, so nothing sets a ticket planned.
	const refused = arthur(folder, "ticket", "status", "DM0001", "planned");
	assert.deepEqual([refused.status, refused.stderr], [1, 'arthur ticket: plugin core: call("decision.owner"): no plugin provides it\n']);
	const moved = arthur(folder, "ticket", "status", "DM0001", "dropped");
	assert.deepEqual([moved.status, moved.stdout], [0, "DM0001 dropped\n"]);
	assert.equal(arthur(folder, "ticket", "new", "Next").stdout.split(" ")[0], "DM0002");
	assert.deepEqual(arthur(folder, "board", "all").stdout, "DM0002 planning    -        Next\nDM0001 dropped     -        Board from the shell\n");
	const log = readFileSync(join(folder, ".arthur", "events.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)).filter((event) => event.name !== "command-ran");
	assert.deepEqual(
		log.map(({ plugin, name, data }) => [plugin, name, data.id]),
		[["core", "ticket-created", "DM0001"], ["core", "ticket-moved", "DM0001"], ["core", "ticket-created", "DM0002"]],
	);
	assert.equal(arthur(folder, "ticket", "new", "Elsewhere", "--project", "shop").stderr, "arthur ticket: unknown project shop; projects: demo\n");
});

test("arthur ticket: an empty board, wrong usage, and a config that does not load", () => {
	const folder = project(BOARD);
	assert.deepEqual([arthur(folder, "board", "all").stdout, existsSync(join(folder, "spec"))], ["the board is empty\n", false]);
	for (const args of [[], ["new"], ["status", "DM0001"], ["all"], ["move", "DM0001", "done"], ["after"], ["file"], ["file", "DM0001", "a", "b"]]) {
		const run = arthur(folder, "ticket", ...args);
		assert.deepEqual([run.status, run.stderr], [2, "usage: arthur ticket new <title>; arthur ticket status <id> <status>; arthur ticket status <id> planned --decision <id>; arthur ticket status <id> planned --autopilot [--budget <usd>]; arthur ticket after <id> [<id>...]; arthur ticket file [<id>] <job>\n"], args.join(" "));
	}
	const unknown = arthur(folder, "ticket", "file", "DM0001", "2026-01-01-plan-0000beef");
	assert.deepEqual([unknown.status, unknown.stderr], [1, "arthur ticket: DM0001 is not on the board\n"], "file reads the board, then the job");
	const alone = arthur(folder, "ticket", "file", "0000beef");
	assert.deepEqual([alone.status, alone.stderr], [1, `arthur ticket: 0000beef: no such job in ${join(folder, ".arthur", "jobs")}\n`], "one word is the job, of no ticket");
	const broken = project(BOARD.replace('"orchestration"', '"schedule"'));
	const run = arthur(broken, "ticket", "new", "Lost");
	assert.deepEqual([run.status, run.stderr.split("\n")[0]], [1, "arthur ticket: the board needs the project list, and arthur.config.ts did not load:"]);
	assert.equal(existsSync(join(broken, "spec")), false);
	assert.match(arthur(folder, "ticket", "--help").stdout, /^# arthur ticket\n/);
});

test("arthur ticket with an empty word, in new, status or after, is refused with exit 2; the board is left as it was", () => {
	const folder = project(BOARD);
	for (const title of ["One", "Two"]) arthur(folder, "ticket", "new", title);
	const before = arthur(folder, "board", "all").stdout;
	for (const args of [["status", "", "planned"], ["status", "DM0001", ""], ["new", ""], ["new", "Three", ""], ["after", "", "DM0001"], ["after", "DM0002", ""], ["after", "DM0002", "DM0001", ""], ["file", "DM0001", ""], ["file", "", "x"]]) {
		const run = arthur(folder, "ticket", ...args);
		assert.deepEqual([run.status, run.stderr], [2, "usage: arthur ticket new <title>; arthur ticket status <id> <status>; arthur ticket status <id> planned --decision <id>; arthur ticket status <id> planned --autopilot [--budget <usd>]; arthur ticket after <id> [<id>...]; arthur ticket file [<id>] <job>\n"], args.join(" "));
	}
	assert.equal(arthur(folder, "board", "all").stdout, before);
});

test("arthur ticket after: the board shows what a ticket waits for until it waits for nothing", () => {
	const folder = project(BOARD);
	for (const title of ["One", "Two"]) arthur(folder, "ticket", "new", title);
	assert.deepEqual(arthur(folder, "ticket", "after", "DM0002", "DM0001").stdout, "DM0002 after DM0001\n");
	const cycle = arthur(folder, "ticket", "after", "DM0001", "DM0002");
	assert.deepEqual([cycle.status, cycle.stderr], [1, "arthur ticket: DM0001 cannot wait for itself: DM0001 after DM0002 after DM0001\n"]);
	assert.deepEqual(arthur(folder, "board").stdout, "DM0001 planning    -        One\nDM0002 planning    -        Two  after DM0001\n");
	assert.deepEqual(arthur(folder, "ticket", "after", "DM0002").stdout, "DM0002 after nothing\n");
});

test("arthur ticket status <id> planned --autopilot asks ticket.autopilot with the id and --budget, prints its line, and exits 1 on its refusal", () => {
	const folder = project(`export default { plugins: [{ name: "orchestration", setup(host) {
	host.provide("projects", () => [{ name: "demo", path: import.meta.dirname, prefix: "DM" }]);
	host.provide("ticket.autopilot", async (request) => {
		if (request.id === "DM0009") throw new Error("DM0009: not pre-approved: its kind is feature");
		return "asked " + JSON.stringify(request);
	});
} }] };
`);
	const run = (...args: string[]) => {
		const done = arthur(folder, "ticket", "status", ...args);
		return [done.status, done.stdout, done.stderr];
	};
	assert.deepEqual(run("DM0001", "planned", "--autopilot"), [0, 'asked {"id":"DM0001"}\n', ""]);
	assert.deepEqual(run("DM0001", "--autopilot", "planned", "--budget", "2.5"), [0, 'asked {"id":"DM0001","budgetUsd":2.5}\n', ""]);
	assert.deepEqual(run("DM0001", "planned", "--autopilot", "--budget", "0"), [0, 'asked {"id":"DM0001","budgetUsd":0}\n', ""], "budget 0 is the plugin's to refuse");
	assert.deepEqual(run("DM0009", "planned", "--autopilot"), [1, "", "arthur ticket: DM0009: not pre-approved: its kind is feature\n"]);
	const usage =
		"usage: arthur ticket new <title>; arthur ticket status <id> <status>; arthur ticket status <id> planned --decision <id>; arthur ticket status <id> planned --autopilot [--budget <usd>]; arthur ticket after <id> [<id>...]; arthur ticket file [<id>] <job>\n";
	for (const [args, problem] of [
		[["DM0001", "dropped", "--autopilot"], "--autopilot sets one ticket planned"],
		[["DM0001", "--autopilot"], "--autopilot sets one ticket planned"],
		[["DM0001", "DM0002", "planned", "--autopilot"], "--autopilot sets one ticket planned"],
		[["DM0001", "planned", "--autopilot", "--budget"], "--budget needs a value"],
		[["DM0001", "planned", "--autopilot", "--budget", "-1"], "--budget needs a number of 0 or more, got -1"],
		[["DM0001", "planned", "--autopilot", "--budget", "x"], "--budget needs a number of 0 or more, got x"],
		[["DM0001", "planned", "--autopilot", "--budget", "1", "--budget", "2"], "--budget given twice"],
		[["DM0001", "planned", "--autopilot", "--model", "x"], "unknown flag --model"],
	] as const)
		assert.deepEqual(run(...args), [2, "", `arthur ticket: ${problem}\n${usage}`], args.join(" "));
	// --budget without --autopilot is no move's flag.
	assert.deepEqual(run("DM0001", "planned", "--budget", "1"), [2, "", `arthur ticket: unknown flag --budget\n${usage}`]);
});

test("arthur ticket status <id> planned asks decision.owner for the owner's plan decision of the ticket, moves on its pass, and exits 1 on its refusal; no other move asks", () => {
	const folder = project(`import { appendFileSync } from "node:fs";
export default { plugins: [{ name: "orchestration", setup(host) {
	host.provide("projects", () => [{ name: "demo", path: import.meta.dirname, prefix: "DM" }]);
	host.provide("decision.owner", (asked) => {
		appendFileSync(import.meta.dirname + "/asked.jsonl", JSON.stringify(asked) + "\\n");
		return asked.id === "DM-D1" ? "" : asked.id === "" ? asked.what + " needs the owner's decision" : asked.id + " is not in the decision log";
	});
} }] };
`);
	for (const title of ["One", "Two"]) arthur(folder, "ticket", "new", title);
	writeFileSync(join(folder, "spec/features/DM0001-one/ticket.md"), "# DM0001 - One\n");
	const run = (...args: string[]) => {
		const done = arthur(folder, "ticket", "status", ...args);
		return [done.status, done.stdout, done.stderr];
	};
	const asked = () => (existsSync(join(folder, "asked.jsonl")) ? readFileSync(join(folder, "asked.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)) : []);
	const status = () => arthur(folder, "board", "all").stdout;
	const before = status();
	assert.deepEqual(run("DM0001", "planned"), [1, "", "arthur ticket: arthur ticket status DM0001 planned needs the owner's decision\n"]);
	assert.deepEqual(run("DM0001", "planned", "--decision", "DM-D2"), [1, "", "arthur ticket: DM-D2 is not in the decision log\n"]);
	assert.equal(status(), before, "a refusal moves nothing");
	assert.deepEqual(run("DM0001", "--decision", "DM-D1", "planned"), [0, "DM0001 planned\n", ""]);
	const of = (id: string) => ({ what: "arthur ticket status DM0001 planned", kind: "plan", ticket: "DM0001", use: "planned DM0001", id });
	assert.deepEqual(asked(), [of(""), of("DM-D2"), of("DM-D1")]);
	// The owner's decision passes first; the board's own refusal comes after it.
	assert.match(run("DM0002", "planned", "--decision", "DM-D1")[2] as string, /^arthur ticket: DM0002: not planned: .* still holds the template's guidance/);
	assert.equal(asked().length, 4);
	assert.deepEqual(run("DM0001", "planning"), [0, "DM0001 planning\n", ""]);
	assert.deepEqual(run("DM0002", "dropped"), [0, "DM0002 dropped\n", ""]);
	assert.equal(asked().length, 4, "only a move to planned asks");
	const usage =
		"usage: arthur ticket new <title>; arthur ticket status <id> <status>; arthur ticket status <id> planned --decision <id>; arthur ticket status <id> planned --autopilot [--budget <usd>]; arthur ticket after <id> [<id>...]; arthur ticket file [<id>] <job>\n";
	for (const [args, problem] of [
		[["DM0001", "planned", "--autopilot", "--decision", "DM-D1"], "unknown flag --decision"],
		[["DM0001", "planned", "--decision"], "--decision needs a value"],
		[["DM0001", "planning", "--decision", "DM-D1"], "--decision sets one ticket planned"],
		[["DM0001", "planned", "--decision", "DM-D1", "--decision", "DM-D1"], "--decision given twice"],
	] as const)
		assert.deepEqual(run(...args), [2, "", `arthur ticket: ${problem}\n${usage}`], args.join(" "));
	assert.deepEqual(run("DM0001", "DM0002", "planned", "--decision", "DM-D1"), [2, "", usage]);
	assert.equal(asked().length, 4, "wrong usage asks nothing");
});

// Two channels as plugins provide `channel.send`: each checks the message and answers its send, which writes what it sent in
// `<channel>.json` beside the config; `phone` refuses a file whose name ends in `bad`, `pager` fails the send of one ending in `down`.
// `actor.chat` as orchestration answers it: the chat of the project agent whose session's folder ARTHUR_ORCHESTRATION_FOLDER
// names, none in any other process; the chat of `docs` is on `radio`, which is no channel here.
const CHANNELS = `import { writeFileSync } from "node:fs";
const channel = (name, refuse, fail) => ({ name, setup(host) {
	host.provide("channel.send", (message) => {
		if (message.files.some((file) => file.endsWith(refuse))) throw new Error("refused " + refuse + "\\nsecond line");
		return async () => {
			if (message.files.some((file) => file.endsWith(fail))) throw new Error("the send failed");
			writeFileSync(new URL("./" + name + ".json", import.meta.url), JSON.stringify(message));
			return "sent " + message.files.length;
		};
	});
} });
const chats = { "agents/shop": { plugin: "pager", instance: "shop", place: "42" }, "agents/blog": { plugin: "phone", place: "7" }, "agents/docs": { plugin: "radio", place: "1" } };
const orchestration = { name: "orchestration", setup(host) { host.provide("actor.chat", () => chats[process.env.ARTHUR_ORCHESTRATION_FOLDER]); } };
export default { plugins: [orchestration, channel("phone", "bad", "never"), channel("pager", "never", "down")] };
`;

test("arthur send asks every channel and sends only once all took the message: files from the working folder, the caption and the place", () => {
	const folder = project(CHANNELS);
	const sent = (name: string) => (existsSync(join(folder, `${name}.json`)) ? JSON.parse(readFileSync(join(folder, `${name}.json`), "utf8")) : undefined);
	const run = arthur(folder, "send", "a.png", "/tmp/b.mp4", "--caption", "Screens.", "--place", "12");
	assert.deepEqual([run.status, run.stdout, run.stderr], [0, "phone: sent 2\npager: sent 2\n", ""]);
	for (const name of ["phone", "pager"]) assert.deepEqual(sent(name), { files: [join(folder, "a.png"), "/tmp/b.mp4"], caption: "Screens.", place: "12" }, name);
	const refused = arthur(folder, "send", "c.png", "d.bad");
	assert.deepEqual([refused.status, refused.stdout, refused.stderr], [1, "", "arthur send: nothing sent:\nphone: refused bad\nphone: second line\n"]);
	assert.deepEqual(sent("pager").files, [join(folder, "a.png"), "/tmp/b.mp4"], "no channel sent, the one that took it included");
	const failed = arthur(folder, "send", "e.down");
	assert.deepEqual([failed.status, failed.stdout, failed.stderr], [1, "phone: sent 1\n", "arthur send: pager: the send failed\n"]);
});

// AR0714: a project agent's files go to its own chat, not to every channel's main one.
test("arthur send in a project agent's session sends to its chat alone: its channel, by its bot, to its place; with --place, and in any other session, as before", () => {
	const folder = project(CHANNELS);
	// What each channel sent since the last look.
	const sent = () =>
		["phone", "pager"].map((name) => {
			const file = join(folder, `${name}.json`);
			const message = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
			rmSync(file, { force: true });
			return message;
		});
	const run = (session: string, ...args: string[]) => {
		const env = { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE, ARTHUR_ORCHESTRATION_FOLDER: session };
		const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, "send", ...args], { cwd: folder, encoding: "utf8", env });
		return [status, stdout, stderr, ...sent()];
	};
	const [a, bad] = [join(folder, "a.png"), join(folder, "b.bad")];
	assert.deepEqual(run("agents/shop", "a.png", "b.bad", "--caption", "Screens."), [0, "pager: sent 2\n", "", undefined, { files: [a, bad], caption: "Screens.", place: "42", instance: "shop" }], "phone, which would refuse b.bad, is not its chat's channel");
	assert.deepEqual(run("agents/blog", "a.png"), [0, "phone: sent 1\n", "", { files: [a], place: "7" }, undefined], "a chat that names no bot");
	assert.deepEqual(run("agents/shop", "a.png", "--place", "12"), [0, "phone: sent 1\npager: sent 1\n", "", { files: [a], place: "12" }, { files: [a], place: "12" }], "--place");
	assert.deepEqual(run("orchestration", "a.png"), [0, "phone: sent 1\npager: sent 1\n", "", { files: [a] }, { files: [a] }], "the coordinator's session");
	assert.deepEqual(run("agents/shop", "e.down"), [1, "", "arthur send: pager: the send failed\n", undefined, undefined]);
	assert.deepEqual(run("agents/docs", "a.png"), [1, "", "arthur send: this session's chat is on radio, which provides no channel.send: see arthur doctor\n", undefined, undefined]);
});

test("arthur send: no channel enabled says so; no file or a flag without its value is wrong usage", () => {
	const none = project(`export default { plugins: [{ name: "orchestration", setup() {} }] };\n`);
	const run = arthur(none, "send", "a.png");
	assert.deepEqual([run.status, run.stderr], [1, "arthur send: no channel is enabled: no plugin provides channel.send; enable one, such as telegram, in arthur.config.ts\n"]);
	const usage = "usage: arthur send <file>... [--caption <text>] [--place <id>]";
	for (const [args, problem] of [
		[[], "no file"],
		[["--caption", "Hi."], "no file"],
		[["a.png", "--caption"], "--caption needs a value"],
		[["a.png", "--place", "1", "--place", "2"], "--place given twice"],
		[["a.png", "--album"], "unknown flag --album"],
	] as const)
		assert.deepEqual([arthur(none, "send", ...args).status, arthur(none, "send", ...args).stderr], [2, `arthur send: ${problem}\n${usage}\n`], args.join(" "));
});

test("inside an eval session (ARTHUR_EVAL set) every command refuses, naming why, before it runs; set empty, it runs", () => {
	const folder = project();
	const stub = "/tmp/arthur-eval-x/bin/arthur";
	const inEval = (value: string, ...args: string[]) => {
		writeFileSync(join(folder, "gone.md"), "# arthur gone\n");
		return spawnSync(process.execPath, [CLI, ...args], { cwd: folder, encoding: "utf8", env: { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE, ARTHUR_EVAL: value } });
	};
	for (const args of [["echo", "x"], ["boom"], ["help"], [], ["echo", "--help"], ["version"], ["ticket", "new", "A"], ["--project", "nope", "echo"]]) {
		const run = inEval(stub, ...args);
		assert.deepEqual([run.status, run.stdout, run.stderr], [1, "", `arthur: refused inside an eval session (ARTHUR_EVAL is set): arthur there is the eval's recording stub, ${stub}\n`], args.join(" "));
	}
	assert.equal(existsSync(join(folder, ".arthur")), false, "nothing was written in the home folder");
	assert.deepEqual([inEval("", "echo", "x").status, inEval("", "echo", "x").stdout], [3, `${JSON.stringify({ args: ["x"] })}\n`]);
});

test("inside a job (ARTHUR_JOB set) a command without inJob refuses before it runs and writes nothing; one with it, and --help, run; set empty, all run", () => {
	const folder = project(CONFIG.replace('name: "quiet", doc: doc("quiet")', 'name: "quiet", doc: doc("quiet"), inJob: true'));
	const record = "/home/arthur/.arthur/jobs/2026-10-23-worker-0a1b2c3d";
	const inJob = (value: string, ...args: string[]) => {
		writeFileSync(join(folder, "gone.md"), "# arthur gone\n");
		return spawnSync(process.execPath, [CLI, ...args], { cwd: folder, encoding: "utf8", env: { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE, ARTHUR_JOB: value } });
	};
	assert.equal(arthur(folder, "quiet").status, 0, "the home folder as a live one has it");
	const home = () => readdirSync(join(folder, ".arthur"), { recursive: true, encoding: "utf8" }).sort().map((path) => (statSync(join(folder, ".arthur", path)).isFile() ? `${path}: ${readFileSync(join(folder, ".arthur", path), "utf8")}` : path));
	const before = home();
	for (const args of [["echo", "x"], ["boom"], ["--project", "acme", "echo"], ["ticket", "new", "A"], ["spawn", "Fix it."], ["send", "a.png"], ["stop", "x"], ["stopall"], ["steer", "x", "y"], ["continue", "x", "y"], ["prune", "--all"], ["run"], ["setup"], ["config", "check"], ["doctor"], ["update"], ["remote-job", "stop", "/home/arthur/.arthur", "x"]]) {
		const run = inJob(record, ...args);
		const name = args[0] === "--project" ? args[2] : args[0] === "remote-job" ? "remote-job stop" : args[0];
		const refusal = `arthur ${name}: refused inside a job 2026-10-23-worker-0a1b2c3d: a job runs only the commands its role needs; put what the coordinator should do in your final message\n`;
		assert.deepEqual([run.status, run.stdout, run.stderr], [1, "", refusal], args.join(" "));
	}
	assert.deepEqual([home(), existsSync(join(folder, "spec"))], [before, false], "nothing was written in the home folder or the board");
	for (const [args, out] of [[["quiet"], ""], [["echo", "--help"], "# arthur echo\n"], [["help", "echo"], "# arthur echo\n"], [["version"], /^\d+\.\d+\.\d+ [0-9a-f]{12}\n$/], [["jobs"], "no jobs\n"], [["remote-job", "records", join(folder, ".arthur")], "{}\n"]] as const) {
		const run = inJob(`${record}/`, ...args);
		assert.deepEqual([run.status, run.stderr], [0, ""], args.join(" "));
		if (typeof out === "string") assert.equal(run.stdout, out, args.join(" "));
		else assert.match(run.stdout, out, args.join(" "));
	}
	assert.match(inJob(record, "help").stdout, /^usage: arthur /);
	const ran = () => readFileSync(join(folder, ".arthur", "events.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line).data.command);
	assert.deepEqual(ran(), ["quiet"], "no command-ran inside a job, for a command that ran there or was refused");
	assert.deepEqual([inJob("", "echo", "x").status, inJob("", "echo", "x").stdout], [3, `${JSON.stringify({ args: ["x"] })}\n`]);
	assert.deepEqual(ran(), ["quiet", "echo", "echo"]);
});

// The job whose systemd scope runs this test, when one does (a job's own `npm test`): the mark no process of it can change.
const scope = JOB_SCOPE.exec(existsSync("/proc/self/cgroup") ? readFileSync("/proc/self/cgroup", "utf8").trimEnd() : "")?.[1];

test("in a job's scope the CLI refuses with ARTHUR_JOB cleared once its home holds that job's record; a home without it is another Arthur's coordinator", { skip: scope === undefined && "not run in a job's systemd scope" }, () => {
	const folder = project();
	const run = (...args: string[]) => {
		writeFileSync(join(folder, "gone.md"), "# arthur gone\n");
		const ran = spawnSync(process.execPath, [CLI, ...args], { cwd: folder, encoding: "utf8", env: { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE } });
		return [ran.status, ran.stdout, ran.stderr];
	};
	const refusal = (command: string) => `arthur ${command}: refused inside a job ${scope}: a job runs only the commands its role needs; put what the coordinator should do in your final message\n`;
	assert.deepEqual(run("echo", "x"), [3, `${JSON.stringify({ args: ["x"] })}\n`, ""]);
	assert.notEqual(run("remote-job", "stop", join(folder, ".arthur"), "x")[2], refusal("remote-job stop"));
	mkdirSync(join(folder, ".arthur", "jobs", scope ?? ""), { recursive: true });
	assert.deepEqual(run("echo", "x"), [1, "", refusal("echo")]);
	assert.deepEqual(run("remote-job", "stop", join(folder, ".arthur"), "x"), [1, "", refusal("remote-job stop")]);
});
