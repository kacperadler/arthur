import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { activity } from "@arthur/activity";
import * as activityFile from "@arthur/activity/options";
import { commitRules } from "@arthur/commit-rules";
import * as commitRulesFile from "@arthur/commit-rules/options";
import { loadConfig, ticketKinds } from "@arthur/core";
import { everyOption, type OptionEntry, type OptionTable, type Tool } from "@arthur/core/option-table";
import * as core from "@arthur/core/options";
import type { Plugin } from "@arthur/core/plugin";
import { temporaryFolder } from "@arthur/core/testing";
import { delivery } from "@arthur/delivery";
import * as deliveryFile from "@arthur/delivery/options";
import { develop } from "@arthur/develop";
import * as developFile from "@arthur/develop/options";
import { discord } from "@arthur/discord";
import * as discordFile from "@arthur/discord/options";
import { docker } from "@arthur/docker";
import * as dockerFile from "@arthur/docker/options";
import { dokploy } from "@arthur/dokploy";
import * as dokployFile from "@arthur/dokploy/options";
import { findings } from "@arthur/findings";
import * as findingsFile from "@arthur/findings/options";
import { github } from "@arthur/github";
import * as githubFile from "@arthur/github/options";
import { herdr } from "@arthur/herdr";
import * as herdrFile from "@arthur/herdr/options";
import { listen } from "@arthur/listen";
import * as listenFile from "@arthur/listen/options";
import { machines } from "@arthur/machines";
import * as machinesFile from "@arthur/machines/options";
import { manage } from "@arthur/manage";
import * as manageFile from "@arthur/manage/options";
import { marketingMeta } from "@arthur/marketing-meta";
import * as marketingMetaFile from "@arthur/marketing-meta/options";
import { models } from "@arthur/models";
import * as modelsFile from "@arthur/models/options";
import { nvm } from "@arthur/nvm";
import * as nvmFile from "@arthur/nvm/options";
import { orchestration } from "@arthur/orchestration";
import * as orchestrationFile from "@arthur/orchestration/options";
import { projects } from "@arthur/projects";
import * as projectsFile from "@arthur/projects/options";
import { reelsEditor } from "@arthur/reels-editor";
import * as reelsEditorFile from "@arthur/reels-editor/options";
import { resources } from "@arthur/resources";
import * as resourcesFile from "@arthur/resources/options";
import { schedule } from "@arthur/schedule";
import * as scheduleFile from "@arthur/schedule/options";
import { session } from "@arthur/session";
import * as sessionFile from "@arthur/session/options";
import { speak } from "@arthur/speak";
import * as speakFile from "@arthur/speak/options";
import { stats } from "@arthur/stats";
import * as statsFile from "@arthur/stats/options";
import { t3code } from "@arthur/t3code";
import * as t3codeFile from "@arthur/t3code/options";
import { telegram } from "@arthur/telegram";
import * as telegramFile from "@arthur/telegram/options";
import { umami } from "@arthur/umami";
import * as umamiFile from "@arthur/umami/options";
import { uptime } from "@arthur/uptime";
import * as uptimeFile from "@arthur/uptime/options";
import { video } from "@arthur/video";
import * as videoFile from "@arthur/video/options";
import { youtrack } from "@arthur/youtrack";
import * as youtrackFile from "@arthur/youtrack/options";

// Roadmap entry 93 over every package's options file: what `arthur setup` (94) reads. A plugin's own tests never load another
// plugin; this one, outside every package, loads them all.

type OptionsFile = { readonly table: OptionTable; readonly summary: string; readonly tools: readonly Tool[] };

// Every plugin, and below the plugins without options and each plugin's tools: in name order, one line each (the lists a blank
// line after each), so two branches that each add a plugin merge without a conflict when an existing name sorts between theirs.
const PLUGINS: Readonly<Record<string, readonly [OptionsFile, Plugin]>> = {
	activity: [activityFile, activity()],
	"commit-rules": [commitRulesFile, commitRules()],
	delivery: [deliveryFile, delivery()],
	develop: [developFile, develop()],
	discord: [discordFile, discord({ bots: [] })],
	docker: [dockerFile, docker()],
	dokploy: [dokployFile, dokploy({ instances: [] })],
	findings: [findingsFile, findings()],
	github: [githubFile, github({ instances: [] })],
	herdr: [herdrFile, herdr()],
	listen: [listenFile, listen()],
	machines: [machinesFile, machines()],
	manage: [manageFile, manage()],
	"marketing-meta": [marketingMetaFile, marketingMeta({ instances: [] })],
	models: [modelsFile, models()],
	nvm: [nvmFile, nvm()],
	orchestration: [orchestrationFile, orchestration()],
	projects: [projectsFile, projects({ folders: [] })],
	"reels-editor": [reelsEditorFile, reelsEditor()],
	resources: [resourcesFile, resources({})],
	schedule: [scheduleFile, schedule()],
	session: [sessionFile, session()],
	speak: [speakFile, speak()],
	stats: [statsFile, stats()],
	t3code: [t3codeFile, t3code()],
	telegram: [telegramFile, telegram({ bots: [] })],
	umami: [umamiFile, umami({ instances: [] })],
	uptime: [uptimeFile, uptime()],
	video: [videoFile, video()],
	youtrack: [youtrackFile, youtrack({ instances: [] })],
};

const WITHOUT_OPTIONS: readonly string[] = [
	"commit-rules",

	"findings",

	"herdr",

	"nvm",

	"stats",

	"t3code",

];

const TOOLS: Readonly<Record<string, readonly string[]>> = {
	docker: ["docker"],

	herdr: ["herdr"],

	listen: ["ffmpeg"],

	models: ["curl"],

	orchestration: ["tmux"],

	"reels-editor": ["ffmpeg"],

	speak: ["ffmpeg"],

	video: ["ffmpeg"],

};

// What is wrong with `file`: an option, at any depth, whose meaning or default is not one line; a summary that is not one
// line; a tool without the command that prints its version.
function problems(name: string, file: OptionsFile): string[] {
	const line = (text: unknown) => typeof text === "string" && text.trim() !== "" && !/[\r\n]/.test(text);
	const options = everyOption(file.table).flatMap(({ path, entry }) => [
		...(line(entry.about) ? [] : [`${name} ${path}: about is not one line`]),
		...(entry.default === undefined || line(entry.default) ? [] : [`${name} ${path}: default is not one line`]),
	]);
	const tools = file.tools.flatMap((tool) =>
		Array.isArray(tool.version) && tool.version.length > 0 && tool.version.every((word) => typeof word === "string" && word !== "") ? [] : [`${name} ${tool.name}: no version command`],
	);
	return [...(line(file.summary) ? [] : [`${name}: summary is not one line`]), ...options, ...tools];
}

test("every option of the core and of each plugin has its meaning in one line, each summary is one line, each tool its version command", () => {
	for (const [name, file] of [["core", core] as const, ...Object.entries(PLUGINS).map(([plugin, [options]]) => [plugin, options] as const)]) {
		assert.deepEqual(problems(name, file), [], name);
	}
	assert.deepEqual(
		Object.entries(PLUGINS).flatMap(([name, [file]]) => (everyOption(file.table).length === 0 ? [name] : [])),
		WITHOUT_OPTIONS,
		"the plugins without options are checked here too, and only they have an empty table",
	);
	assert.deepEqual(
		core.tools.map((tool) => tool.name),
		["git", "node", "omp", "ssh", "systemd-run", "tailscale"],
	);
	assert.deepEqual(
		Object.fromEntries(Object.entries(PLUGINS).flatMap(([name, [file]]) => (file.tools.length === 0 ? [] : [[name, file.tools.map((tool) => tool.name)]]))),
		TOOLS,
	);
});

test("refused: an option without about, with an empty one or a line break, at any depth; a summary empty or of two lines; a tool without a version", () => {
	const check = () => undefined;
	const table = {
		bare: { check } as unknown as OptionEntry,
		empty: { about: " ", check },
		deep: { about: "A section", fields: { inner: { about: "Inner", fields: { leaf: { about: "one\ntwo", check } } } } },
		list: { about: "A list", check, each: { item: { about: "", check } } },
		record: { about: "A record", check, each: { item: { about: "Item", check } }, keys: { own: { about: "Its own", fields: { leaf: { about: "", check } } } } },
		fine: { about: "Fine", default: "two\nlines", check },
	};
	const tools = [{ name: "tmux" } as unknown as Tool, { name: "git", version: [] }, { name: "omp", version: ["omp", ""] }, { name: "node", version: ["node", "--version"] }];
	assert.deepEqual(problems("x", { summary: "", tools, table }), [
		"x: summary is not one line",
		"x bare: about is not one line",
		"x empty: about is not one line",
		"x deep.inner.leaf: about is not one line",
		"x list.*.item: about is not one line",
		"x record.own.leaf: about is not one line",
		"x fine: default is not one line",
		"x tmux: no version command",
		"x git: no version command",
		"x omp: no version command",
	]);
	assert.deepEqual(problems("x", { summary: "one\ntwo", tools: [], table: {} }), ["x: summary is not one line"]);
});

test("an option two levels deep has its meaning like a top-level one, after its parent; a list's or record's items under *, then a record's own keys", () => {
	const paths = (table: OptionTable) => everyOption(table).map(({ path }) => path);
	const about = (table: OptionTable, path: string) => everyOption(table).find((each) => each.path === path)?.entry.about;
	const coordinator = paths(orchestrationFile.table);
	assert.deepEqual(coordinator.slice(0, 7), ["maxAgents", "coordinator", "coordinator.model", "coordinator.thinking", "coordinator.tmux", "coordinator.tmux.session", "coordinator.tmux.socket"]);
	assert.equal(about(orchestrationFile.table, "coordinator.tmux.session"), "The tmux session's name");
	const worker = ["model", "thinking", "thinkingByKind", ...ticketKinds.map((kind) => `thinkingByKind.${kind}`)].map((key) => `roles.worker.${key}`);
	assert.deepEqual(
		coordinator.filter((path) => path.startsWith("roles")),
		["roles", "roles.*.model", "roles.*.thinking", "roles.worker", ...worker, "roles.quick", "roles.quick.model"],
		"roles.worker, the one role with keys of its own (AR0911), and roles.quick, no role, each its own lines after each role's (AR0178)",
	);
	assert.equal(about(orchestrationFile.table, "roles.quick.model"), "omp's quick model (--smol) for every job and the coordinator");
	assert.ok(paths(machinesFile.table).includes("list.*.labels.os"), "a machine's os, three levels down");
	assert.ok(paths(core.table).includes("jobs.memory"), "the core's jobs.memory");
});

test("each package's check refuses an unknown option, naming its path and exactly the options of its table, or that it has none", async () => {
	const folder = temporaryFolder();
	writeFileSync(join(folder, "arthur.config.ts"), "export default { core: { jobs: { nope: 1 } } };\n");
	await assert.rejects(loadConfig(join(folder, "arthur.config.ts")), (error: Error) => {
		const fields = core.table.jobs !== undefined && "fields" in core.table.jobs ? core.table.jobs.fields : {};
		assert.ok(error.message.endsWith(`core.jobs.nope: unknown option; expected one of ${Object.keys(fields).join(", ")}`), error.message);
		return true;
	});
	writeFileSync(join(folder, "empty.config.ts"), "export default {};\n");
	const loaded = (await loadConfig(join(folder, "empty.config.ts"))).core;
	for (const [name, [file, plugin]] of Object.entries(PLUGINS)) {
		const refused = plugin.check?.({ nope: 1 }, loaded).find((each) => each.path === "nope");
		const names = Object.keys(file.table);
		const expected = names.length > 0 ? refused?.problem.endsWith(`: ${names.join(", ")}`) : refused?.problem.startsWith("unknown option; ");
		assert.ok(expected, `${name}: ${refused?.problem}`);
	}
});

test("each plugin is named as its package folder and names its own module, so host.code holds its package and the restart guard watches its code", () => {
	for (const [name, [, plugin]] of Object.entries(PLUGINS)) {
		assert.equal(plugin.name, name, "its options, folder under the home and doctor lines go by its package's name");
		assert.equal(plugin.module === undefined ? undefined : dirname(dirname(fileURLToPath(plugin.module))), join(import.meta.dirname, "..", "packages", name), name);
	}
});
