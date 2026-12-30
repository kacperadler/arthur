import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import type { LoadedConfig } from "../src/config.ts";
import type { Shell } from "../src/env.ts";
import { readEvents } from "../src/event-log.ts";
import { loadPlugins } from "../src/host.ts";
import type { Host, Plugin } from "../src/plugin.ts";
import { fakeAgent, temporaryFolder, until } from "../src/testing.ts";

// A loaded config with its own home folder and no env file.
function config(plugins: readonly unknown[]): LoadedConfig {
	const folder = temporaryFolder();
	const jobs = { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, cpu: 1, memory: "70%" };
	const core = { home: join(folder, ".arthur"), envFile: join(folder, "env"), agent: { command: "omp" }, timeZone: "UTC", quietHours: undefined, jobs };
	return { path: join(folder, "arthur.config.ts"), core, plugins };
}

// A fake plugin that notes its setup in `ran`, then does `setup`.
function fake(ran: string[], name: string, more: Partial<Plugin> = {}): Plugin {
	return { name, ...more, setup: async (host) => {
		ran.push(name);
		await more.setup?.(host);
	} };
}

async function refusal(loaded: LoadedConfig, shell: Shell = {}): Promise<string> {
	try {
		await loadPlugins(loaded, shell);
	} catch (error) {
		return (error as Error).message;
	}
	assert.fail("loadPlugins passed, expected a refusal");
}

test("setup runs in dependency order, then in the config's order; each plugin gets its options, env and folder", async () => {
	const ran: string[] = [];
	const hosts: Host[] = [];
	const keep = (host: Host) => void hosts.push(host);
	const loaded = config([
		fake(ran, "session", { requires: ["orchestration", "schedule"], setup: keep }),
		fake(ran, "orchestration", { options: { enabled: true, maxAgents: 3 }, setup: keep }),
		fake(ran, "schedule", { options: { tokenEnv: "ARTHUR_SCHEDULE_TOKEN" }, setup: keep }),
		fake(ran, "telegram"),
	]);
	const { plugins } = await loadPlugins(loaded, { ARTHUR_SCHEDULE_TOKEN: "secret" });
	assert.deepEqual(ran, ["orchestration", "schedule", "session", "telegram"]);
	assert.deepEqual(plugins.map((plugin) => plugin.name), ran);
	const [orchestration, schedule] = hosts;
	assert.deepEqual(orchestration?.options, { maxAgents: 3 });
	assert.deepEqual(schedule?.env, { ARTHUR_SCHEDULE_TOKEN: "secret" });
	assert.deepEqual(orchestration?.env, {});
	for (const host of hosts) {
		assert.equal(host.folder, join(loaded.core.home, host.name));
		assert.ok(existsSync(host.folder), host.folder);
	}
});

test("host.secrets hands every plugin each value of the env file, a disabled plugin's, no plugin's and one the shell overrides too, and each enabled plugin's shell value, never their names; a job's the shell's alone", async () => {
	const hosts: Host[] = [];
	const keep = (host: Host) => void hosts.push(host);
	const loaded = config([
		fake([], "schedule", { options: { tokenEnv: "ARTHUR_SCHEDULE_TOKEN" }, setup: keep }),
		fake([], "telegram", { options: { botTokenEnv: "ARTHUR_TELEGRAM_BOT_TOKEN" }, setup: keep }),
		fake([], "orchestration", { setup: keep }),
		fake([], "signal", { options: { enabled: false, accountEnv: "ARTHUR_SIGNAL_ACCOUNT" } }),
	]);
	writeFileSync(loaded.core.envFile, "ARTHUR_SCHEDULE_TOKEN=from-the-file\nARTHUR_TELEGRAM_BOT_TOKEN=overridden\nARTHUR_SIGNAL_ACCOUNT=disabled-one\nARTHUR_LOOSE_KEY=no-plugin-one\n");
	const shell = { ARTHUR_TELEGRAM_BOT_TOKEN: "from-the-shell", ARTHUR_SCHEDULE_TOKEN: "schedule-shell" };
	await loadPlugins(loaded, { ARTHUR_TELEGRAM_BOT_TOKEN: "from-the-shell" });
	const all = ["from-the-shell", "from-the-file", "no-plugin-one", "disabled-one", "overridden"];
	assert.deepEqual(hosts.map((host) => [host.name, host.secrets]), [["schedule", all], ["telegram", all], ["orchestration", all]]);
	hosts.length = 0;
	await loadPlugins(loaded, shell, undefined, "2026-10-30-worker-0a1b2c3d");
	assert.deepEqual(hosts.map((host) => host.secrets), [["schedule-shell", "from-the-shell"], ["schedule-shell", "from-the-shell"], ["schedule-shell", "from-the-shell"]]);
});

test("hide names every value of the env file, a disabled plugin's, no plugin's and one the shell overrides too; a job's, which reads no env file, the shell's alone", async () => {
	const loaded = config([
		fake([], "orchestration"),
		fake([], "telegram", { options: { botTokenEnv: "ARTHUR_TELEGRAM_BOT_TOKEN" } }),
		fake([], "signal", { options: { enabled: false, accountEnv: "ARTHUR_SIGNAL_ACCOUNT" } }),
	]);
	writeFileSync(loaded.core.envFile, "ARTHUR_TELEGRAM_BOT_TOKEN=overridden-1\nARTHUR_SIGNAL_ACCOUNT=disabled-one\nARTHUR_LOOSE_KEY=no-plugin-one\n");
	const [shell, text] = [{ ARTHUR_TELEGRAM_BOT_TOKEN: "from-the-shell" }, "overridden-1 disabled-one no-plugin-one from-the-shell"];
	assert.equal((await loadPlugins(loaded, shell)).hide(text), "ARTHUR_TELEGRAM_BOT_TOKEN ARTHUR_SIGNAL_ACCOUNT ARTHUR_LOOSE_KEY ARTHUR_TELEGRAM_BOT_TOKEN");
	assert.equal((await loadPlugins(loaded, shell, undefined, "2026-10-30-worker-0a1b2c3d")).hide(text), "overridden-1 disabled-one no-plugin-one ARTHUR_TELEGRAM_BOT_TOKEN");
});

test("the shell's Claude token is named and among host.secrets, outside a job and in one; unset or empty, nothing changes", async () => {
	const hosts: Host[] = [];
	const loaded = config([fake([], "orchestration", { setup: (host) => void hosts.push(host) })]);
	writeFileSync(loaded.core.envFile, "ARTHUR_LOOSE_KEY=no-plugin-one\n");
	const [name, token] = ["CLAUDE_CODE_OAUTH_TOKEN", "sk-ant-oat01-made-up-token"];
	const load = async (shell: Shell, job?: string) => {
		hosts.length = 0;
		const { hide } = await loadPlugins(loaded, shell, undefined, job);
		return [hosts[0]?.secrets, hide(`${token} and ${name}`)];
	};
	assert.deepEqual(await load({ [name]: token }), [["no-plugin-one", token].toSorted((a, b) => b.length - a.length), `${name} and ${name}`]);
	assert.deepEqual(await load({ [name]: token }, "2026-10-30-worker-0a1b2c3d"), [[token], `${name} and ${name}`]);
	for (const shell of [{}, { [name]: "" }]) assert.deepEqual(await load(shell), [["no-plugin-one"], `${token} and ${name}`]);
});

test("a job spawned by a host whose environment holds the Claude token writes its variable's name in the record and the events, never the token", async (t) => {
	const name = "CLAUDE_CODE_OAUTH_TOKEN";
	const token = `sk-ant-oat01-${"c3D4".repeat(24)}`;
	const before = process.env[name];
	process.env[name] = token;
	t.after(() => void (before === undefined ? delete process.env[name] : (process.env[name] = before)));
	// It prints its environment and quotes the token in its final message.
	const played = fakeAgent({ steps: [{ message: `Blocked: user is ${token} still valid?` }] });
	const agent = join(temporaryFolder(), "omp");
	writeFileSync(agent, `#!/bin/sh\nenv | grep '^${name}='\nexec '${played}' "$@"\n`, { mode: 0o755 });
	const base = config([fake([], "orchestration")]);
	const root = dirname(base.path);
	writeFileSync(join(root, ".gitignore"), ".arthur/\n");
	for (const args of [["init", "--quiet", "--initial-branch=main"], ["add", ".gitignore"], ["commit", "--quiet", "-m", "first"]]) execFileSync("git", ["-C", root, ...args]);
	const loaded = { ...base, core: { ...base.core, agent: { command: agent } } };
	const { jobs, emit } = await loadPlugins(loaded);
	const job = await jobs.spawn({ task: `Call the API with ${token}.` });
	await until("job-ended", () => readEvents(loaded.core.home, 1).find((event) => event.name === "job-ended"));
	emit("said", { text: `the token is ${token}` });
	const record = (file: string) => readFileSync(join(loaded.core.home, "jobs", job.id, file), "utf8");
	assert.deepEqual([record("task"), record("reason"), record("result")], [`Call the API with ${name}.`, `user: is ${name} still valid?`, `Blocked: user is ${name} still valid?`]);
	assert.match(record("log"), new RegExp(`\n${name}=${name}\n`));
	assert.deepEqual(readEvents(loaded.core.home, 1).find((event) => event.name === "said")?.data, { text: `the token is ${name}` });
	const written = readdirSync(loaded.core.home, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
	assert.deepEqual(written.filter((file) => readFileSync(file, "utf8").includes(token.slice(0, 20))), []);
});

test("under umask 022 the load leaves the home its user's alone: one made 0755 earlier is 0700 before any plugin's setup", async (t) => {
	const mask = process.umask(0o022);
	t.after(() => process.umask(mask));
	const modes: number[] = [];
	const loaded = config([fake([], "orchestration", { setup: (host) => void modes.push(statSync(dirname(host.folder)).mode & 0o777) })]);
	mkdirSync(loaded.core.home);
	assert.equal(statSync(loaded.core.home).mode & 0o777, 0o755, "the umask in force");
	await loadPlugins(loaded, {});
	assert.deepEqual(modes, [0o700]);
});

test("provide, call and collect between plugins; collect with no provider returns empty", async () => {
	const seen: unknown[] = [];
	const ran: string[] = [];
	await loadPlugins(
		config([
			fake(ran, "orchestration", { setup: (host) => host.provide("prompt", (role: string) => `orchestration for ${role}`) }),
			fake(ran, "machines", {
				setup: (host) => {
					host.provide("jobs.place", (job: string) => `local for ${job}`);
					host.provide("prompt", () => "machines");
				},
			}),
			fake(ran, "projects", {
				requires: ["machines"],
				setup: (host) => {
					seen.push(host.call("jobs.place", "AR1"), host.collect("prompt", "worker"), host.collect("health"));
				},
			}),
		]),
	);
	assert.deepEqual(seen, ["local for AR1", ["orchestration for worker", "machines"], []]);
});

test("collectEach names each answer's plugin; a provider that throws costs its own answer, and collect still throws", async () => {
	const seen: unknown[] = [];
	await loadPlugins(
		config([
			fake([], "orchestration", { setup: (host) => host.provide("health", (at: string) => `orchestration at ${at}`) }),
			fake([], "machines", {
				setup: (host) =>
					host.provide("health", () => {
						throw new Error("ssh refused");
					}),
			}),
			fake([], "projects", {
				setup: (host) => {
					host.provide("health", () => undefined);
					seen.push(host.collectEach("health", "08:00"), host.collectEach("doctor"));
					assert.throws(() => host.collect("health", "08:00"), { message: "ssh refused" });
				},
			}),
		]),
	);
	assert.deepEqual(seen, [
		[{ plugin: "orchestration", value: "orchestration at 08:00" }, { plugin: "machines", error: new Error("ssh refused") }, { plugin: "projects", value: undefined }],
		[],
	]);
});

test("every plugin gets one clock, in the config's time zone with its quiet hours", async () => {
	const hosts: Host[] = [];
	const keep = (host: Host) => void hosts.push(host);
	const loaded = config([fake([], "orchestration", { setup: keep }), fake([], "telegram", { setup: keep })]);
	const core = { ...loaded.core, timeZone: "Europe/Warsaw", quietHours: { from: "22:00", to: "07:30" } };
	await loadPlugins({ ...loaded, core });
	const [orchestration, telegram] = hosts;
	assert.equal(orchestration?.clock, telegram?.clock);
	assert.equal(telegram?.clock.timeZone, "Europe/Warsaw");
	assert.equal(telegram?.clock.isQuiet(new Date("2026-07-01T21:30:00Z")), true, "23:30 in Warsaw");
	assert.equal(telegram?.clock.isQuiet(new Date("2026-07-01T05:30:00Z")), false, "07:30 in Warsaw");
	assert.ok(Math.abs((telegram?.clock.now().getTime() ?? 0) - Date.now()) < 60_000, "the real clock tells the time");
});

test("a call to a name nobody provides, or that two plugins provide, is refused naming the plugins", async () => {
	const call = (name: string) => fake([], "projects", { setup: (host) => void host.call(name) });
	const one = await refusal(config([fake([], "orchestration"), call("jobs.place")]));
	assert.match(one, /^plugin projects: setup failed: plugin projects: call\("jobs\.place"\): no plugin provides it$/);
	const provider = (name: string) => fake([], name, { setup: (host) => host.provide("channel.send", () => undefined) });
	const two = await refusal(config([provider("orchestration"), provider("telegram"), call("channel.send")]));
	assert.match(two, /call\("channel\.send"\): provided by orchestration, telegram; call needs exactly one/);
});

test("orchestration is required: missing, or enabled: false on it, is refused", async () => {
	const missing = config([fake([], "telegram")]);
	assert.equal(await refusal(missing), `${missing.path}: plugins: orchestration is required and missing; add orchestration({ ... })`);
	const off = config([fake([], "orchestration", { options: { enabled: false } })]);
	assert.equal(await refusal(off), `${off.path}: orchestration.enabled: orchestration is required and cannot be disabled`);
});

test("a missing required plugin is refused, and a disabled one like a missing one, naming both plugins", async () => {
	const ran: string[] = [];
	const missing = config([fake(ran, "orchestration"), fake(ran, "session", { requires: ["schedule"] })]);
	assert.equal(await refusal(missing), `${missing.path}: session.requires: session requires schedule, which is not in the plugin list`);
	const off = config([fake(ran, "orchestration"), fake(ran, "session", { requires: ["schedule"] }), fake(ran, "schedule", { options: { enabled: false } })]);
	assert.equal(await refusal(off), `${off.path}: session.requires: session requires schedule, which is disabled (enabled: false)`);
	assert.deepEqual(ran, []);
});

test("after: set up after a plugin that is loaded, whatever the config's order; one missing or disabled is no refusal", async () => {
	const ran: string[] = [];
	const register = (host: Host) => void host.call("schedule.register", "morning report");
	const registered: unknown[] = [];
	const schedule = (options = {}) => fake(ran, "schedule", { options, setup: (host) => host.provide("schedule.register", (entry: unknown) => void registered.push(entry)) });
	await loadPlugins(config([fake(ran, "orchestration", { after: ["schedule"], setup: register }), fake(ran, "telegram"), schedule()]));
	assert.deepEqual(ran, ["schedule", "orchestration", "telegram"]);
	assert.deepEqual(registered, ["morning report"]);
	const alone = (host: Host) => assert.deepEqual(host.collect("schedule.register", "x"), [], "nobody provides it");
	for (const plugins of [[fake(ran, "orchestration", { after: ["schedule"], setup: alone })], [fake(ran, "orchestration", { after: ["schedule"], setup: alone }), schedule({ enabled: false })]]) {
		ran.length = 0;
		await loadPlugins(config(plugins));
		assert.deepEqual(ran, ["orchestration"], "a disabled plugin is not set up for it");
	}
});

test("a cycle in requires is refused, naming its plugins in order; a plugin requiring itself too", async () => {
	const cycle = config([
		fake([], "orchestration"),
		fake([], "a", { requires: ["b"] }),
		fake([], "b", { requires: ["c"] }),
		fake([], "c", { requires: ["a"] }),
	]);
	assert.equal(await refusal(cycle), `${cycle.path}: plugins: a cycle in requires or after: a -> b -> c -> a`);
	const self = config([fake([], "orchestration", { requires: ["orchestration"] })]);
	assert.equal(await refusal(self), `${self.path}: plugins: a cycle in requires or after: orchestration -> orchestration`);
	const after = config([fake([], "orchestration", { after: ["schedule"] }), fake([], "schedule", { requires: ["orchestration"] })]);
	assert.equal(await refusal(after), `${after.path}: plugins: a cycle in requires or after: orchestration -> schedule -> orchestration`);
});

test("two plugins with one name are refused, naming the plugin and both places, even when one is disabled", async () => {
	const twice = config([fake([], "orchestration"), fake([], "telegram"), fake([], "telegram", { options: { enabled: false } })]);
	assert.equal(await refusal(twice), `${twice.path}: plugins[2]: a second plugin named telegram; the first is plugins[1]`);
});

test("each plugin checks its own options, without enabled, with the core's as loaded; its problems refuse the start, naming plugin and option path", async () => {
	const given: unknown[] = [];
	const loaded = config([
		fake([], "orchestration", {
			options: { enabled: true, maxAgents: -1 },
			check: (options, core) => {
				given.push(options, core);
				return [{ path: "maxAgents", problem: "expected a number of 1 or more, got -1" }];
			},
		}),
		fake([], "youtrack", { check: () => [{ path: "instances[1].name", problem: "expected a non-empty string, got nothing" }] }),
	]);
	assert.equal(
		await refusal(loaded),
		[
			`${loaded.path}: orchestration.maxAgents: expected a number of 1 or more, got -1`,
			`${loaded.path}: youtrack.instances[1].name: expected a non-empty string, got nothing`,
		].join("\n"),
	);
	assert.deepEqual(given, [{ maxAgents: -1 }, loaded.core]);
});

test("a disabled plugin is not loaded: not checked, no setup, no folder, its env variables not read", async () => {
	const ran: string[] = [];
	const loaded = config([
		fake(ran, "orchestration"),
		fake(ran, "signal", { options: { enabled: false, accountEnv: "ARTHUR_SIGNAL_ACCOUNT" }, check: () => assert.fail("checked") }),
	]);
	const { plugins } = await loadPlugins(loaded, {});
	assert.deepEqual(ran, ["orchestration"]);
	assert.deepEqual(plugins.map((plugin) => plugin.name), ["orchestration"]);
	assert.equal(existsSync(join(loaded.core.home, "signal")), false);
});

test("inside a job the env file is not read: a plugin whose variable is not in the shell is not set up, nor one that requires it, and one line names them", async (t) => {
	const ran: string[] = [];
	const hosts: Host[] = [];
	const loaded = config([
		fake(ran, "needy", { requires: ["secret"] }),
		fake(ran, "orchestration"),
		fake(ran, "secret", { options: { tokenEnv: "ARTHUR_SECRET_TOKEN" } }),
		fake(ran, "shell", { options: { tokenEnv: "ARTHUR_SHELL_TOKEN" }, setup: (host) => void hosts.push(host) }),
	]);
	const shell = { ARTHUR_SHELL_TOKEN: "from-the-shell" };
	writeFileSync(loaded.core.envFile, "ARTHUR_SECRET_TOKEN=from-the-file\nARTHUR_SHELL_TOKEN=from-the-file\n");
	const errors = t.mock.method(console, "error", () => {});
	await loadPlugins(loaded, shell);
	assert.deepEqual(ran, ["secret", "needy", "orchestration", "shell"], "outside a job the file is read");
	ran.length = hosts.length = 0;
	const { plugins } = await loadPlugins(loaded, shell, undefined, "2026-10-30-worker-0a1b2c3d");
	assert.deepEqual([ran, plugins.map((plugin) => plugin.name)], [["orchestration", "shell"], ["orchestration", "shell"]]);
	assert.deepEqual([hosts[0]?.env, hosts[0]?.secrets], [{ ARTHUR_SHELL_TOKEN: "from-the-shell" }, ["from-the-shell"]]);
	rmSync(loaded.core.envFile);
	mkdirSync(loaded.core.envFile);
	assert.match(await refusal(loaded, shell), /: cannot be read \(EISDIR\)$/m);
	ran.length = 0;
	await loadPlugins(loaded, shell, undefined, "2026-10-30-worker-0a1b2c3d");
	assert.deepEqual(ran, ["orchestration", "shell"], "an env file that cannot be read is not read in a job");
	const line = "arthur: inside a job, not loaded: secret, needy: each names an env variable, and a job's CLI reads no env file";
	assert.deepEqual(errors.mock.calls.map((call) => call.arguments), [[line], [line]]);
});

test("Host.job inside a job is its id and the project its record in the home names, \"\" for a record the home does not hold; outside a job it is undefined", async () => {
	const hosts: Host[] = [];
	const loaded = config([fake([], "orchestration", { setup: (host) => void hosts.push(host) })]);
	const record = join(loaded.core.home, "jobs", "2026-10-30-worker-0a1b2c3d");
	mkdirSync(record, { recursive: true });
	writeFileSync(join(record, "project"), "shop\n");
	for (const job of ["2026-10-30-worker-0a1b2c3d", "2026-10-30-worker-ffff0000", undefined]) await loadPlugins(loaded, {}, undefined, job);
	assert.deepEqual(
		hosts.map((host) => host.job),
		[{ id: "2026-10-30-worker-0a1b2c3d", project: "shop" }, { id: "2026-10-30-worker-ffff0000", project: "" }, undefined],
	);
});

test("host.code holds the core's package folder, then the package folder around each enabled plugin's own module, once; none for a disabled one or one that names no module; host.package is each plugin's own", async () => {
	const hosts: Host[] = [];
	const keep = (host: Host) => void hosts.push(host);
	const packages = join(import.meta.dirname, "..", "..");
	// A plugin from a package of another name, installed outside Arthur's packages, its module two folders below its package.json.
	const other = join(temporaryFolder(), "arthur-discord");
	mkdirSync(join(other, "dist", "lib"), { recursive: true });
	writeFileSync(join(other, "package.json"), JSON.stringify({ name: "@acme/arthur-discord" }));
	const loaded = config([
		fake([], "session", { module: pathToFileURL(join(packages, "session", "src", "session.ts")).href, setup: keep }),
		fake([], "orchestration", { setup: keep }),
		fake([], "resources", { module: pathToFileURL(join(packages, "resources", "src", "resources.ts")).href, options: { enabled: false } }),
		fake([], "discord", { module: pathToFileURL(join(other, "dist", "lib", "discord.js")).href, setup: keep }),
		fake([], "discord-voice", { module: pathToFileURL(join(other, "dist", "voice.js")).href, setup: keep }),
	]);
	await loadPlugins(loaded, {});
	assert.deepEqual(hosts[0]?.code, [join(packages, "core"), join(packages, "session"), other], "the core, then the plugins' packages in setup order; orchestration written in the config has none");
	assert.ok(hosts.every((host) => host.code === hosts[0]?.code), "one list for every plugin");
	assert.deepEqual(
		hosts.map((host) => [host.name, host.package]),
		[["session", join(packages, "session")], ["orchestration", undefined], ["discord", other], ["discord-voice", other]],
		"each plugin's own, whatever the package folder is named",
	);
	assert.match(await refusal(config([fake([], "orchestration", { module: "../src/orchestration.ts" })])), /: plugins\[0\]: orchestration: expected module as its own import\.meta\.url, a file: URL, got "\.\.\/src\/orchestration\.ts"$/);
});

test("a missing env variable of an enabled plugin refuses the start before any setup", async () => {
	const ran: string[] = [];
	const loaded = config([fake(ran, "orchestration"), fake(ran, "telegram", { options: { botTokenEnv: "ARTHUR_TELEGRAM_BOT_TOKEN" } })]);
	assert.match(await refusal(loaded), /telegram\.botTokenEnv: ARTHUR_TELEGRAM_BOT_TOKEN is missing/);
	assert.deepEqual(ran, []);
});

test("a setup or a check that throws stops the load and names the plugin", async () => {
	const ran: string[] = [];
	const broken = fake(ran, "schedule", { setup: () => Promise.reject(new Error("no file")) });
	const setup = config([fake(ran, "orchestration"), broken, fake(ran, "telegram")]);
	assert.equal(await refusal(setup), "plugin schedule: setup failed: no file");
	assert.deepEqual(ran, ["orchestration", "schedule"]);
	const check = config([fake([], "orchestration"), fake([], "youtrack", { check: () => { throw new Error("bad"); } })]);
	assert.equal(await refusal(check), "plugin youtrack: check failed: bad");
});

test("ARTHUR_JOB_SLICE names the jobs' slice, Arthur's own when unset or empty; a name that is not one systemd slice refuses the load before any setup", async () => {
	const ran: string[] = [];
	const slice = async (shell: Shell) => {
		let named = "";
		await loadPlugins(config([fake(ran, "orchestration", { setup: (host) => void (named = host.jobs.slice) })]), shell);
		return named;
	};
	assert.deepEqual([await slice({ ARTHUR_JOB_SLICE: "arthur_test_1f-AC0001" }), await slice({}), await slice({ ARTHUR_JOB_SLICE: "" })], ["arthur_test_1f-AC0001", "arthur-jobs", "arthur-jobs"]);
	ran.length = 0;
	for (const name of ["jobs.slice", "-jobs", "jobs-", "a--b", "a b", "a/b", "ä"]) {
		const expected = `ARTHUR_JOB_SLICE: expected a systemd slice name without .slice, letters, digits and _ in parts joined by -; it is ${JSON.stringify(name)}`;
		assert.equal(await refusal(config([fake(ran, "orchestration")]), { ARTHUR_JOB_SLICE: name }), expected);
	}
	assert.deepEqual(ran, []);
});

test("host.jobs.defaultBudgetUsd is the core's jobs.budgetUsd after the config, the budget a spawn gets when neither it nor its kind names one (AR0788)", async () => {
	let seen: number | undefined;
	const loaded = config([fake([], "orchestration", { setup: (host) => void (seen = host.jobs.defaultBudgetUsd) })]);
	await loadPlugins({ ...loaded, core: { ...loaded.core, jobs: { ...loaded.core.jobs, budgetUsd: 3.5 } } });
	assert.equal(seen, 3.5);
});

test("a spawn during the load refuses it, from any plugin's host, and creates nothing; after the load a spawn goes to the runner", async () => {
	const root = join(temporaryFolder(), "acme");
	mkdirSync(root);
	execFileSync("git", ["-C", root, "init", "--quiet", "--initial-branch=main"]);
	execFileSync("git", ["-C", root, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "--quiet", "--allow-empty", "-m", "first"]);
	const inRoot = (plugins: readonly unknown[]): LoadedConfig => ({ ...config(plugins), path: join(root, "arthur.config.ts") });
	const hosts: Host[] = [];
	const keep = (host: Host) => void hosts.push(host);
	const refused = "orchestration: spawn during setup; start jobs from start() or later";
	const own = inRoot([fake([], "orchestration", { setup: (host) => void host.jobs.spawn({ task: "Go." }) })]);
	assert.equal(await refusal(own), `plugin orchestration: setup failed: ${refused}`);
	const other = inRoot([fake([], "orchestration", { setup: keep }), fake([], "schedule", { setup: () => hosts[0]?.jobs.spawn({ task: "Go." }).then(() => undefined) })]);
	assert.equal(await refusal(other), `plugin schedule: setup failed: ${refused}`);
	assert.equal(existsSync(join(other.core.home, "jobs")) || existsSync(join(own.core.home, "jobs")), false, "a record");
	assert.equal(existsSync(join(dirname(root), ".arthur-worktrees")), false, "a worktree");
	assert.equal(execFileSync("git", ["-C", root, "branch", "--list"], { encoding: "utf8" }), "* main\n");
	hosts.length = 0;
	await loadPlugins(inRoot([fake([], "orchestration", { setup: keep })]), {});
	await assert.rejects(async () => hosts[0]?.jobs.spawn({ task: " " }), { message: "the task is empty" });
});

test("a plugin's name may hold digits after a letter, as a command's does; any other form is refused", async () => {
	for (const name of ["acme2", "a1b", "acme-2", "a-2b-c3", "acme9-9d"]) {
		const { plugins } = await loadPlugins(config([fake([], "orchestration"), fake([], name)]), {});
		assert.deepEqual(plugins.map((plugin) => plugin.name), ["orchestration", name]);
	}
	for (const name of ["2acme", "2", "Acme2", "acme_2", "acme2-", "-acme2", "acme--2", "acme.2", "acme 2", "acme2\n", "../acme2", "é2", ""]) {
		const loaded = config([fake([], "orchestration"), fake([], name)]);
		assert.equal(await refusal(loaded), `${loaded.path}: plugins[1]: expected a plugin name of lowercase letters, digits and dashes, got ${JSON.stringify(name)}`);
	}
});

test("an entry that is no plugin, or a plugin with a wrong field, is refused by its place", async () => {
	const loaded = config([
		"orchestration",
		{ name: "Telegram", setup() {} },
		{ name: "telegram" },
		{ name: "schedule", setup() {}, requires: "orchestration" },
		{ name: "session", setup() {}, options: [] },
		{ name: "youtrack", setup() {}, stop: true },
		{ name: "manage", setup() {}, after: ["schedule", 1] },
		{ name: "voice", setup() {}, doctor: [] },
		{ name: "dokploy", setup() {}, piece: { app: "x" } },
		{ setup() {} },
		fake([], "github", { options: { enabled: "no" } }),
	]);
	assert.equal(
		await refusal(loaded),
		[
			'plugins[0]: expected a plugin such as youtrack({ ... }), got "orchestration"',
			'plugins[1]: expected a plugin name of lowercase letters, digits and dashes, got "Telegram"',
			"plugins[2]: telegram: expected a setup function, got nothing",
			"plugins[3]: schedule: expected requires as a list of plugin names, got \"orchestration\"",
			"plugins[4]: session: expected options as an object, got a list",
			"plugins[5]: youtrack: expected stop as a function, got true",
			"plugins[6]: manage: expected after as a list of plugin names, got a list",
			"plugins[7]: voice: expected doctor as a function, got a list",
			"plugins[8]: dokploy: expected piece as a function, got an object",
			"plugins[9]: expected a plugin name of lowercase letters, digits and dashes, got nothing",
			'github.enabled: expected true or false, got "no"',
		]
			.map((line) => `${loaded.path}: ${line}`)
			.join("\n"),
	);
});

// A plugin providing `projects` with each project's `pieces`, as the projects plugin serves them.
const lister = (pieces: Readonly<Record<string, Readonly<Record<string, unknown>>>>) =>
	fake([], "projects", { setup: (host) => host.provide("projects", () => Object.entries(pieces).map(([name, each]) => ({ name, path: `/srv/${name}`, prefix: name.toUpperCase(), folder: `/srv/projects/${name}`, pieces: each }))) });

test("a plugin's piece runs on every project's piece, with its options, before its setup; a problem refuses the load, naming the project and the helper", async () => {
	const ran: string[] = [];
	const asked: unknown[] = [];
	const piece = (value: unknown, options: unknown) => (asked.push([value, options]), value === "bad" ? `"bad" is not an app of dokploy` : undefined);
	const loaded = (shop: unknown) =>
		config([fake(ran, "orchestration"), lister({ shop: { dokploy: shop, uptime: [] }, blog: {} }), fake(ran, "dokploy", { after: ["projects"], options: { enabled: true, instances: ["contabo"] }, piece })]);
	await loadPlugins(loaded("app-1"));
	assert.deepEqual([ran, asked], [["orchestration", "dokploy"], [["app-1", { instances: ["contabo"] }]]], "only the pieces of its name, a project without one not asked");
	ran.length = asked.length = 0;
	assert.equal(await refusal(loaded("bad")), 'plugin dokploy: setup failed: project shop: dokploy.project(...): "bad" is not an app of dokploy');
	assert.deepEqual(ran, ["orchestration"], "its setup never ran");
});

test("inside a job a plugin left unloaded has its pieces not checked; a disabled one neither", async (t) => {
	t.mock.method(console, "error", () => {});
	const piece = () => "never valid";
	const loaded = (options: Readonly<Record<string, unknown>>) => config([fake([], "orchestration"), lister({ shop: { dokploy: { app: "x" } } }), fake([], "dokploy", { after: ["projects"], options, piece })]);
	assert.match(await refusal(loaded({ tokenEnv: "ARTHUR_DOKPLOY_TOKEN" }), { ARTHUR_DOKPLOY_TOKEN: "t0ken-value" }), /project shop: dokploy\.project\(\.\.\.\): never valid/);
	const { plugins } = await loadPlugins(loaded({ tokenEnv: "ARTHUR_DOKPLOY_TOKEN" }), {}, undefined, "2026-10-30-worker-0a1b2c3d");
	assert.deepEqual(plugins.map((plugin) => plugin.name), ["orchestration", "projects"]);
	await loadPlugins(loaded({ enabled: false }));
});

test("arthur doctor names, one non-critical line each, a piece no loaded plugin reads: a disabled plugin's, a hand-written key; none when every piece is read", async () => {
	const reader = (name: string, enabled = true) => fake([], name, { after: ["projects"], options: { enabled }, piece: () => undefined });
	const lines = async (plugins: readonly unknown[]) => {
		const loaded = await loadPlugins(config([fake([], "orchestration"), lister({ shop: { dokploy: { app: "x" }, uptim: [] }, blog: { uptime: [] } }), ...plugins]));
		return (await loaded.doctor()).filter((line) => line.missing && line.plugin === "core" && /^(shop|blog) /.test(line.name));
	};
	const missing = (project: string, key: string) => {
		const fix = `enable ${key} in arthur.config.ts, or remove the line from /srv/projects/${project}/project.config.ts`;
		const text = `core ${project} ${key}: missing: no enabled plugin reads ${key}.project(...); without it: project ${project}'s ${key}.project(...) does nothing; fix: ${fix}`;
		return { plugin: "core", name: `${project} ${key}`, text, missing: true, critical: false, fix };
	};
	assert.deepEqual(await lines([reader("uptime"), reader("dokploy", false)]), [missing("shop", "dokploy"), missing("shop", "uptim")]);
	assert.deepEqual(await lines([reader("uptime"), reader("dokploy"), reader("uptim")]), []);
	assert.deepEqual(await lines([reader("dokploy"), fake([], "uptime"), reader("uptim")]), [missing("blog", "uptime")], "a loaded plugin without piece reads none");
});

test("owner asks the one plugin that provides decision.owner with the request and answers what it answers (AR0665)", async () => {
	const asked: unknown[] = [];
	const loaded = await loadPlugins(config([fake([], "orchestration", { setup: (host) => host.provide("decision.owner", (request: { readonly id: string }) => (asked.push(request), request.id === "DM-D1" ? "" : `${request.id} is not the owner's`)) })]));
	const request = { id: "DM-D1", what: "arthur ticket status DM0001 planned", kind: "plan", ticket: "DM0001", use: "planned DM0001" };
	assert.deepEqual([loaded.owner(request), loaded.owner({ ...request, id: "DM-D2" })], ["", "DM-D2 is not the owner's"]);
	assert.deepEqual(asked, [request, { ...request, id: "DM-D2" }]);
	const bare = await loadPlugins(config([fake([], "orchestration")]));
	assert.throws(() => bare.owner(request), { message: 'plugin core: call("decision.owner"): no plugin provides it' });
});
