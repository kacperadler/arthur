import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stamper } from "./actor.ts";
import { type Board, board, projectList } from "./board.ts";
import { moveStartedTickets, refuseUnstartableTickets } from "./board-jobs.ts";
import { clock } from "./clock.ts";
import { type CommandRegistry, commandRegistry } from "./commands.ts";
import { describe, type LoadedConfig } from "./config.ts";
import { resolveEnv, type Shell } from "./env.ts";
import { append as appendEvent, withLog } from "./event-log.ts";
import { type Bus, eventBus } from "./events.ts";
import { type DoctorLine, doctor, ownAnswers } from "./doctor.ts";
import { knownProject } from "./job-checkout.ts";
import { release } from "./job-machine.ts";
import { type JobRunner, jobRunner } from "./jobs.ts";
import { ownHome } from "./own-home.ts";
import { coreRequirements } from "./requirements.ts";
import { checkPieces, unreadPieces } from "./project-pieces.ts";
import { rangeRequirements } from "./plugin-range.ts";
import type { Plugin } from "./plugin.ts";
import { asPlugin, pluginHost, pluginStep, registry } from "./plugin-host.ts";
import { envFileNames, type Hide } from "./secret-names.ts";
import type { Channels, Chat } from "./send-command.ts";

// The plugin host (spec/roadmap.md, entry 4): checks the config's plugin list, resolves the enabled plugins' env variables,
// gives each its folder and runs `setup` in dependency order. Every refusal names the plugins involved.

// The enabled plugins in setup order, which is the order `start` follows (and `stop` reverses); `warnings` come from the env file;
// `jobs` spawns with the kinds, checks and steps the plugins registered; `board` is the core's own, for `arthur ticket`: it
// reads the plugins' project list, names its events `core`, and follows the jobs: its `beforeSpawn` refuses a worker whose task
// names a ticket (`spec/features/<id>-<slug>/...`) that cannot move to in-progress, and a worker's `job-started` moves each such
// ticket to in-progress (spec/roadmap.md, entry 18); a move the board refuses then is logged.
// `follow` is what `arthur run` follows the event log with; `project` is the project a name names (job-checkout.ts), refusing
// one Arthur does not know; `autopilot` asks the plugin that provides `ticket.autopilot` to pre-approve a ticket (`arthur ticket`),
// and `owner` the one that provides `decision.owner` whether the owner's recorded decision lets a move to planned through;
// `doctor` checks the core's requirements, each project piece no loaded plugin reads, each plugin's range of this core read at load
// (plugin-range.ts), and each plugin's (`arthur doctor`); `emit` logs and delivers an event of the core's;
// `append` only logs one, for `arthur run` to deliver, the next one if it ends (`command-ran`); `channels` asks every channel's `channel.send` and the chat of
// this process's session, orchestration's answer to `actor.chat` (`arthur send`), and `ownProject` that session's project, its answer to `actor.project` (the
// CLI's default of `--project`); `refuse` is the first text a `command.refuse` answers for a command about to run; `hide` names the env file's values, outside
// a job, the plugins' and the Claude token (secret-names.ts); `stuck` every plugin's `messages.stuck` lines (`/jobs`).
export type LoadedPlugins = { readonly plugins: readonly Plugin[]; readonly warnings: readonly string[]; readonly jobs: JobRunner; readonly board: Board; readonly follow: Bus["follow"]; readonly project: (name: string) => unknown; readonly ownProject: () => string | undefined; readonly refuse: (command: string, inJob: boolean) => string | undefined; readonly autopilot: (request: AutopilotRequest) => unknown; readonly owner: (asked: OwnerRequest) => unknown; readonly doctor: () => Promise<DoctorLine[]>; readonly emit: (name: string, data: unknown) => void; readonly append: (name: string, data: unknown) => void; readonly channels: Channels; readonly hide: Hide; readonly stuck: () => string[] };
export type AutopilotRequest = { readonly id: string; readonly budgetUsd?: number };
// As `decision.owner` takes it: the decision's id, what it lets through, its kind, ticket and use; it answers "" or the refusal.
export type OwnerRequest = { readonly id: string; readonly what: string; readonly kind: string; readonly ticket: string; readonly use: string };

const REQUIRED = "orchestration";
const CORE = dirname(import.meta.dirname);

// `commands` holds what the core registered before; the plugins' commands join it, and a name registered twice refuses the load.
// In a job (`job`, insideJob's id; docs/commands/config.md) a plugin with a variable unset, and one that requires it, is left out,
// and each plugin's `Host.job` names the job and the project its record in the home holds.
// `ARTHUR_JOB_SLICE` in `shell` names the jobs' slice in place of Arthur's own, `arthur-jobs`, as the test kit does for a test's CLI.
export async function loadPlugins(config: LoadedConfig, shell: Shell = process.env, commands: CommandRegistry = commandRegistry(), job?: string): Promise<LoadedPlugins> {
	const slice = shell.ARTHUR_JOB_SLICE || "arthur-jobs";
	if (!/^\w+(-\w+)*$/.test(slice)) throw new Error(`ARTHUR_JOB_SLICE: expected a systemd slice name without .slice, letters, digits and _ in parts joined by -; it is ${JSON.stringify(slice)}`);
	const checked = await checkPlugins(config);
	const record = join(config.core.home, "jobs", job ?? "", "project");
	const own = job === undefined ? undefined : { id: job, project: existsSync(record) ? readFileSync(record, "utf8").trim() : "" };
	const { values, warnings, unset } = resolveEnv(config, shell, job !== undefined), hide = envFileNames(job === undefined ? [config.core.envFile] : [], Object.assign({}, ...Object.values(values)), shell), secrets = [...new Set(hide.values)];
	const skipped = new Set<string>();
	for (const plugin of checked) if (unset.has(plugin.name) || plugin.requires?.some((name) => skipped.has(name))) skipped.add(plugin.name);
	const sorted = checked.filter((plugin) => !skipped.has(plugin.name));
	if (skipped.size > 0) console.error(`arthur: inside a job, not loaded: ${[...skipped].join(", ")}: each names an env variable, and a job's CLI reads no env file`);
	const names = registry();
	const time = clock(config.core.timeZone, config.core.quietHours);
	const stamp = stamper(config.core.home, job, () => names.collect("actor", [])), bus = eventBus(config.core.home, hide, stamp);
	const runner = jobRunner(config.core.home, dirname(config.path), config.core.envFile, { ...config.core.jobs, slice }, config.core.agent.command, time, bus, names.collect);
	// What a record takes from a request (a task, an instruction, a block's reason, a steer) and a channel's reply, each value named.
	const jobs: JobRunner = { ...runner, spawn: (request) => runner.spawn({ ...request, task: hide(request.task) }), continue: (id, instruction, ...rest) => runner.continue(id, hide(instruction), ...rest), block: (id, reason, stop) => runner.block(id, hide(reason), stop), steer: (id, text) => runner.steer(id, hide(text)) };
	const routed: CommandRegistry = { ...commands, route: async (text, from) => hide(await commands.route(text, from)) };
	let loading = true;
	// `Host.package`: the nearest folder with a package.json above each plugin's own `module`; `Host.code`: the core's, then those, once each.
	const packages = sorted.map((plugin) => (plugin.module === undefined ? undefined : packageOf(fileURLToPath(plugin.module))));
	const code = [...new Set([CORE, ...packages.filter((each) => each !== undefined)])];
	const ranges = rangeRequirements(sorted.map((plugin, index) => [plugin.name, packages[index]] as const), release());
	// Every command that loads the plugins makes the home before writing in it, so it is Arthur's user's alone from the first one.
	ownHome(config.core.home);
	for (const [index, plugin] of sorted.entries()) {
		const { enabled: _, ...options } = plugin.options ?? {};
		const folder = join(config.core.home, plugin.name);
		mkdirSync(folder, { recursive: true });
		const host = pluginHost(names, routed, bus, jobs, { envFile: config.core.envFile, home: config.core.home, config: config.path }, { name: plugin.name, options, env: values[plugin.name] ?? {}, secrets, folder, clock: time, agent: config.core.agent.command, code, package: packages[index], job: own }, () => loading);
		// A setup's error is printed before the CLI names what it prints (cli.ts), so it is named here; its pieces are checked first.
		const setup = () => {
			checkPieces(plugin, options, names.collect("projects", []));
			return plugin.setup(host);
		};
		await pluginStep(plugin.name, "setup", setup).catch((error: Error) => Promise.reject(new Error(hide(error.message))));
	}
	const core = board(() => names.collect("projects", []), time, (name, data) => bus.emit("core", name, data));
	refuseUnstartableTickets(core, jobs);
	moveStartedTickets(core, bus);
	loading = false;
	const autopilot = (request: AutopilotRequest) => names.call("core", "ticket.autopilot", [request]);
	const owner = (asked: OwnerRequest) => names.call("core", "decision.owner", [asked]);
	const project = (name: string) => knownProject(dirname(config.path), names.collect("projects", []), name);
	const ownProject = () => names.collect("actor.project", [])[0] as string | undefined;
	const refuse = (command: string, inJob: boolean) => names.collect("command.refuse", [{ command, inJob }]).filter((text) => typeof text === "string").find((text) => text !== "");
	const checks = () => {
		const provided = names.collectEach("doctor", []);
		const answers = sorted.flatMap((plugin) => [...ownAnswers([plugin], config.core), ...provided.filter((answer) => answer.plugin === plugin.name)]);
		const lists = names.collect("projects", []);
		return doctor([...coreRequirements(config.core, () => [dirname(config.path), ...(lists.length === 0 ? [] : projectList(lists).map((each) => each.path))]), ...unreadPieces(sorted, lists), ...ranges], answers);
	};
	const append = (name: string, data: unknown) => void withLog(config.core.home, (fd) => appendEvent(fd, "core", stamp("core", name, data), name, data, hide));
	const send: Channels["send"] = (out) => names.collectEach("channel.send", [out.caption === undefined ? out : { ...out, caption: hide(out.caption) }]);
	const channels = { send, chat: () => names.collect("actor.chat", [])[0] as Chat | undefined };
	// What of the owner's messages and Arthur's replies each plugin says is stuck; one whose answer throws is one line naming it.
	const stuck = () => names.collectEach("messages.stuck", [{}]).flatMap((answer) => ("error" in answer ? [`${answer.plugin}: messages.stuck failed: ${answer.error.message}`] : Array.isArray(answer.value) ? answer.value.filter((line) => typeof line === "string") : []));
	return { plugins: sorted, warnings, jobs, board: core, follow: bus.follow, project, ownProject, refuse, autopilot, owner, doctor: checks, emit: (name, data) => void bus.emit("core", name, data), append, channels, hide, stuck };
}

// The host's refusals before any `setup`, which `arthur config check` runs too: the plugin list, `orchestration`, `requires`,
// cycles and each enabled plugin's own `check`. Throws them, one line each; else returns the enabled plugins in setup order.
export async function checkPlugins(config: LoadedConfig): Promise<Plugin[]> {
	const at = (path: string) => `${config.path}: ${path}`;
	const problems: string[] = [];
	let unreadable = false;
	const plugins: Plugin[] = [];
	const first = new Map<string, number>();
	config.plugins.forEach((entry, index) => {
		const plugin = asPlugin(entry);
		if (typeof plugin === "string") {
			unreadable = true;
			return problems.push(at(`plugins[${index}]: ${plugin}`));
		}
		const before = first.get(plugin.name);
		if (before !== undefined) return problems.push(at(`plugins[${index}]: a second plugin named ${plugin.name}; the first is plugins[${before}]`));
		first.set(plugin.name, index);
		plugins.push(plugin);
	});
	const byName = new Map(plugins.map((plugin) => [plugin.name, plugin]));
	const enabled = plugins.filter((plugin) => plugin.options?.enabled !== false);
	if (!unreadable && !byName.has(REQUIRED)) problems.push(at(`plugins: ${REQUIRED} is required and missing; add ${REQUIRED}({ ... })`));
	if (byName.get(REQUIRED)?.options?.enabled === false) problems.push(at(`${REQUIRED}.enabled: ${REQUIRED} is required and cannot be disabled`));
	for (const plugin of enabled) {
		const { enabled: flag, ...options } = plugin.options ?? {};
		if (flag !== undefined && flag !== true) problems.push(at(`${plugin.name}.enabled: expected true or false, got ${describe(flag)}`));
		for (const { path, problem } of await pluginStep(plugin.name, "check", () => plugin.check?.(options, config.core) ?? []))
			problems.push(at(`${plugin.name}.${path}: ${problem}`));
		for (const name of plugin.requires ?? []) {
			const required = byName.get(name);
			if (required === undefined) problems.push(at(`${plugin.name}.requires: ${plugin.name} requires ${name}, which is not in the plugin list`));
			else if (required.options?.enabled === false)
				problems.push(at(`${plugin.name}.requires: ${plugin.name} requires ${name}, which is disabled (enabled: false)`));
		}
	}
	if (problems.length > 0) throw new Error(problems.join("\n"));
	const sorted = setupOrder(enabled, new Map(enabled.map((plugin) => [plugin.name, plugin])));
	if (typeof sorted === "string") throw new Error(at(`plugins: a cycle in requires or after: ${sorted}`));
	return sorted;
}

// Required plugins and the enabled ones a plugin sets up after first, otherwise the config's order; a cycle comes back as its
// path, e.g. `a -> b -> a`.
function setupOrder(plugins: readonly Plugin[], byName: ReadonlyMap<string, Plugin>): Plugin[] | string {
	const sorted: Plugin[] = [];
	const done = new Set<string>();
	const visit = (plugin: Plugin, path: readonly string[]): string | undefined => {
		if (done.has(plugin.name)) return undefined;
		const loop = path.indexOf(plugin.name);
		if (loop !== -1) return [...path.slice(loop), plugin.name].join(" -> ");
		for (const name of [...(plugin.requires ?? []), ...(plugin.after ?? [])]) {
			const required = byName.get(name);
			const cycle = required && visit(required, [...path, plugin.name]);
			if (cycle) return cycle;
		}
		done.add(plugin.name);
		sorted.push(plugin);
		return undefined;
	};
	for (const plugin of plugins) {
		const cycle = visit(plugin, []);
		if (cycle) return cycle;
	}
	return sorted;
}

function packageOf(file: string): string | undefined {
	for (let folder = dirname(file); folder !== dirname(folder); folder = dirname(folder)) if (existsSync(join(folder, "package.json"))) return folder;
	return undefined;
}
