import { ticketKinds } from "@arthur/core";
import { everyOption, type OptionTable } from "@arthur/core/option-table";
import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTOPILOT_BUDGET, AUTOPILOT_CAP } from "../src/autopilot.ts";
import { mcpServers } from "../src/mcp.ts";
import { checkOptions, coordinatorOptions, MAX_AGENTS, roleOptions, table } from "../src/orchestration-options.ts";
import { PLAN_BUDGET } from "../src/plans.ts";

const paths = (options: Record<string, unknown>) => checkOptions(options).map(({ path, problem }) => `${path}: ${problem}`);

test("the options of arthur.config.example.ts pass, and none at all pass with the coordinator's defaults", () => {
	const example = {
		maxAgents: 3,
		coordinator: { model: "anthropic/claude-opus-5-5", thinking: "high", tmux: { session: "arthur", socket: "arthur" }, exitWaitSeconds: 60, restartDelaySeconds: 5 },
		roles: {
			worker: { model: ["mac/qwen3-coder", "anthropic/claude-haiku-5-5"], thinking: undefined, thinkingByKind: { docs: "low", feat: "medium" } },
			reviewer: { model: "anthropic/claude-sonnet-5", thinking: "medium" },
			planner: { model: undefined, thinking: undefined },
			project: { model: "anthropic/claude-opus-5-5", thinking: "high" },
			quick: { model: "anthropic/claude-haiku-5-5" },
		},
		mcp: {
			servers: {
				docs: { command: "npx", args: ["-y", "@upstash/context7-mcp"] },
				github: { url: "https://api.githubcopilot.com/mcp/", headers: { Authorization: { valueEnv: "ARTHUR_ORCHESTRATION_GITHUB_TOKEN" } } },
			},
			all: ["docs"],
			roles: { reviewer: ["docs", "github"], planner: [] },
		},
		plan: { budgetUsd: 5 },
		autopilot: { budgetUsd: 3, budgetMaxUsd: 3 },
		morningReport: { at: "08:00" },
		agentTalk: { plugin: "discord", place: "1234567890123456789" },
	};
	assert.deepEqual(paths(example), []);
	assert.deepEqual(paths({}), []);
	assert.deepEqual(coordinatorOptions({}), { model: undefined, thinking: undefined, quick: undefined, session: "arthur", socket: "arthur", exitWaitSeconds: 60, restartDelaySeconds: 5 });
	assert.deepEqual(coordinatorOptions({ coordinator: { tmux: { socket: "/tmp/x.sock" }, exitWaitSeconds: 0 } }), { model: undefined, thinking: undefined, quick: undefined, session: "arthur", socket: "/tmp/x.sock", exitWaitSeconds: 0, restartDelaySeconds: 5 });
	assert.equal(coordinatorOptions(example).quick, "anthropic/claude-haiku-5-5");
	assert.deepEqual([roleOptions(example, "reviewer"), roleOptions(example, "auditor"), roleOptions({}, "worker"), roleOptions(example, "toString")], [{ model: "anthropic/claude-sonnet-5", thinking: "medium" }, {}, {}, {}]);
});

// Each default `table` writes as a value, by its path, parsed as JSON when it parses; `words` are the paths of those written as
// words for a person, left out.
function valueDefaults(table: OptionTable, words: readonly string[]): Record<string, unknown> {
	const value = (text: string): unknown => {
		try {
			return JSON.parse(text);
		} catch {
			return text;
		}
	};
	return Object.fromEntries(everyOption(table).flatMap(({ path, entry }) => (entry.default === undefined || words.includes(path) ? [] : [[path, value(entry.default)]])));
}

test("each default the option table writes as a value is the one the code applies with nothing set", () => {
	const coordinator = coordinatorOptions({});
	const words = ["model", "thinking"].flatMap((key) => [`coordinator.${key}`, `roles.*.${key}`, `roles.worker.${key}`]);
	const kinds = ticketKinds.map((kind) => `roles.worker.thinkingByKind.${kind}`);
	assert.deepEqual(valueDefaults(table, [...words, ...kinds, "roles.quick.model", "mcp.all", "mcp.roles", "agentTalk"]), {
		maxAgents: MAX_AGENTS,
		"coordinator.tmux.session": coordinator.session,
		"coordinator.tmux.socket": coordinator.socket,
		"coordinator.exitWaitSeconds": coordinator.exitWaitSeconds,
		"coordinator.restartDelaySeconds": coordinator.restartDelaySeconds,
		"plan.budgetUsd": PLAN_BUDGET,
		"autopilot.budgetUsd": AUTOPILOT_BUDGET,
		"autopilot.budgetMaxUsd": AUTOPILOT_CAP,
	});
	assert.deepEqual([coordinator.model, coordinator.thinking, roleOptions({}, "worker")], [undefined, undefined, {}], "the agent's own: nothing is passed");
});

// AR0892: `arthur setup` shows this line, the one place there that tells of a cap set in a project's file, not here.
test("the line of maxAgents in the option table says a project's file may cap its own jobs", () => {
	assert.match(table.maxAgents?.about ?? "", /across every project .*; a project's file may cap its own jobs below it$/);
});

// AR0911: the table is where a person finds that the worker alone has levels by ticket kind, and roles.quick no role's keys.
test("the option table holds the keys of roles.worker, a level for each ticket kind in them, and of roles.quick", () => {
	const own = everyOption(table).flatMap(({ path }) => (/^roles\.(?:worker|quick)\./.test(path) ? [path] : []));
	const kinds = ticketKinds.map((kind) => `roles.worker.thinkingByKind.${kind}`);
	assert.deepEqual(own, ["roles.worker.model", "roles.worker.thinking", "roles.worker.thinkingByKind", ...kinds, "roles.quick.model"]);
});

test("each wrong option is refused, naming its path", () => {
	assert.deepEqual(
		paths({
			maxAgent: 3,
			maxAgents: 0,
			coordinator: { thinking: "huge", tmux: { session: "a:b", socket: "", port: 1 }, exitWaitSeconds: 1.5, restartDelaySeconds: 0, model: "" },
			roles: { Worker: {}, worker: { model: [], thinking: "high", budget: 1 }, reviewer: "fast", quick: { model: ["a/b"], thinking: "low" } },
			plan: { budgetUsd: -1 },
			autopilot: 3,
			morningReport: { at: "24:00" },
		}),
		[
			"maxAgent: unknown option; options: maxAgents, coordinator, roles, mcp, plan, autopilot, morningReport, agentTalk",
			"maxAgents: expected a whole number of at least 1, got 0",
			"coordinator.thinking: expected one of off, minimal, low, medium, high, xhigh, max, auto, got \"huge\"",
			'coordinator.tmux.session: expected letters, digits, _ and -, got "a:b"',
			'coordinator.tmux.socket: expected a non-empty string, got ""',
			"coordinator.tmux.port: unknown key; keys: session, socket",
			"coordinator.exitWaitSeconds: expected a whole number of at least 0, got 1.5",
			"coordinator.restartDelaySeconds: expected a whole number of at least 1, got 0",
			'coordinator.model: expected a non-empty string, got ""',
			"plan.budgetUsd: expected an amount in USD, 0 or more, got -1",
			"autopilot: expected an object with budgetUsd, budgetMaxUsd, got 3",
			'morningReport.at: expected "HH:MM", 00:00 to 23:59, got "24:00"',
			"roles.Worker: expected a role name of lowercase letters, digits and dashes",
			"roles.worker.model: expected a model name, or a non-empty list of them, got a list",
			"roles.worker.budget: unknown key; keys: model, thinking, thinkingByKind",
			'roles.reviewer: expected an object with model, thinking, got "fast"',
			"roles.quick.model: expected a non-empty string, got a list",
			"roles.quick.thinking: unknown key; keys: model",
		],
	);
	assert.deepEqual(paths({ roles: ["worker"] }), ["roles: expected one entry per role, e.g. { worker: { model, thinking } }, got a list"]);
	assert.deepEqual(paths({ roles: { coordinator: { model: "anthropic/opus" } } }), [
		"roles.coordinator: the coordinator's model and thinking are coordinator.model and coordinator.thinking",
	]);
	// The agents' own channel (AR0907): both of its keys, and no bot, each tell going by its sender's.
	for (const agentTalk of [null, "discord", {}, { plugin: "discord" }, { place: "9" }, { plugin: "", place: "9" }, { plugin: "discord", place: 9 }, { plugin: "discord", place: "9", instance: "lead" }])
		assert.deepEqual(paths({ agentTalk }).map((each) => each.replace(/, got .*/, "")), ["agentTalk: expected { plugin, place }, each a non-empty string"], JSON.stringify(agentTalk));
	// The worker's levels by ticket kind (AR0911), checked at `arthur config check`; no other role has them.
	const byKind = (thinkingByKind: unknown) => paths({ roles: { worker: { thinkingByKind } } });
	assert.deepEqual(byKind(Object.fromEntries(ticketKinds.map((kind) => [kind, "xhigh"]))), []);
	assert.deepEqual(byKind({ docs: "off", security: "high", feat: undefined }), []);
	assert.deepEqual(byKind({ docs: "huge", secruity: "high", security: "medium", constructor: "high" }), [
		'roles.worker.thinkingByKind.docs: expected one of off, minimal, low, medium, high, xhigh, max, auto, got "huge"',
		`roles.worker.thinkingByKind.secruity: unknown key; keys: ${ticketKinds.join(", ")}`,
		'roles.worker.thinkingByKind.security: expected one of high, xhigh, max, got "medium"',
		`roles.worker.thinkingByKind.constructor: unknown key; keys: ${ticketKinds.join(", ")}`,
	]);
	assert.deepEqual(byKind("low"), [`roles.worker.thinkingByKind: expected an object with ${ticketKinds.join(", ")}, got "low"`]);
	assert.deepEqual(paths({ roles: { reviewer: { thinkingByKind: { docs: "low" } } } }), ["roles.reviewer.thinkingByKind: unknown key; keys: model, thinking"]);
});

test("mcp: a list naming an unknown server, a server without or with both command and url, and each wrong key or value are refused, naming the path", () => {
	const servers = { docs: { command: "docs-mcp", env: { TOKEN: { valueEnv: "ARTHUR_ORCHESTRATION_DOCS_TOKEN" }, MODE: "read" } }, web: { url: "http://10.0.0.5:3000/mcp" } };
	assert.deepEqual(paths({ mcp: { servers, all: ["docs"], roles: { reviewer: ["web"], worker: [] } } }), []);
	assert.deepEqual(
		paths({
			mcp: {
				servers: {
					...servers,
					none: { args: ["x"] },
					both: { command: "x", url: "https://example.com/mcp" },
					"bad name": { command: "x" },
					list: ["x"],
					local: { command: "", args: "x", env: { A: 1, B: { valueEnv: "ARTHUR_ORCHESTRATION_B", other: 1 } }, headers: {} },
					remote: { url: "ftp://example.com", headers: { Authorization: { name: "x" } }, env: {} },
				},
				all: ["docs", "gone"],
				roles: { reviewer: ["web", "missing"], Worker: [], quick: ["docs"] },
				extra: true,
			},
		}),
		[
			"mcp.extra: unknown key; keys: servers, all, roles",
			"mcp.servers.none: expected { command, args, env } (a local server) or { url, headers } (a remote one), got neither command and url",
			"mcp.servers.both: expected { command, args, env } (a local server) or { url, headers } (a remote one), got both command and url",
			"mcp.servers.bad name: expected a server name of letters, digits, _ and -",
			"mcp.servers.list: expected { command, args, env } (a local server) or { url, headers } (a remote one), got a list",
			'mcp.servers.local.command: expected a non-empty string, got ""',
			'mcp.servers.local.args: expected a list of strings, got "x"',
			'mcp.servers.local.env.A: expected text, or { valueEnv: "ARTHUR_ORCHESTRATION_<WHAT>" } for a secret, got 1',
			'mcp.servers.local.env.B: expected text, or { valueEnv: "ARTHUR_ORCHESTRATION_<WHAT>" } for a secret, got an object',
			"mcp.servers.local.headers: unknown key; keys: command, args, env",
			'mcp.servers.remote.url: expected an http or https URL, got "ftp://example.com"',
			'mcp.servers.remote.headers.Authorization: expected text, or { valueEnv: "ARTHUR_ORCHESTRATION_<WHAT>" } for a secret, got an object',
			"mcp.servers.remote.env: unknown key; keys: url, headers",
			"mcp.roles.Worker: expected a role name of lowercase letters, digits and dashes",
			"mcp.roles.quick: quick is not a role: it names omp's quick model",
			'mcp.all: unknown server "gone"; servers: docs, web, none, both, bad name, list, local, remote',
			'mcp.roles.reviewer: unknown server "missing"; servers: docs, web, none, both, bad name, list, local, remote',
		],
	);
	assert.deepEqual(paths({ mcp: { all: ["docs"] } }), ['mcp.all: unknown server "docs"; servers: none']);
	assert.deepEqual(paths({ mcp: { servers: [], all: "docs", roles: { reviewer: "docs" } } }), [
		'mcp.servers: expected servers by name, e.g. { docs: { command: "docs-mcp" } }, got a list',
		'mcp.all: expected a list of server names, got "docs"',
		'mcp.roles: expected a list of server names by role, e.g. { reviewer: ["docs"] }, got an object',
	]);
	assert.deepEqual(paths({ mcp: 3 }), ["mcp: expected an object with servers, all, roles, got 3"]);
});

test("mcp: all reaches a role without its own list, a role's own list replaces it, [] gives none, no option none at all", () => {
	const options = {
		mcp: {
			servers: { docs: { command: "docs-mcp", args: ["--read-only"], env: { TOKEN: { valueEnv: "ARTHUR_ORCHESTRATION_DOCS_TOKEN" }, MODE: "read" } }, web: { url: "https://example.com/mcp", headers: { "X-Key": { valueEnv: "ARTHUR_ORCHESTRATION_WEB_KEY" } } } },
			all: ["docs"],
			roles: { reviewer: ["web"], planner: [] },
		},
	};
	const env = { ARTHUR_ORCHESTRATION_DOCS_TOKEN: "t0ken", ARTHUR_ORCHESTRATION_WEB_KEY: "k3y" };
	const docs = { command: "docs-mcp", args: ["--read-only"], env: { TOKEN: "t0ken", MODE: "read" } };
	assert.deepEqual(mcpServers(options, env, "worker"), { docs });
	assert.deepEqual(mcpServers(options, env, "coordinator"), { docs });
	assert.deepEqual(mcpServers(options, env, "reviewer"), { web: { type: "http", url: "https://example.com/mcp", headers: { "X-Key": "k3y" } } });
	assert.equal(mcpServers(options, env, "planner"), undefined);
	assert.equal(mcpServers({ mcp: { servers: options.mcp.servers, roles: { reviewer: ["web"] } } }, env, "worker"), undefined, "no all: a role without its own list gets none");
	assert.equal(mcpServers({}, env, "worker"), undefined);
});

test("the limits pass at their edge: no wait for the previous agent, a delay of one second, the last minute of the day", () => {
	assert.deepEqual(paths({ maxAgents: 1, coordinator: { exitWaitSeconds: 0, restartDelaySeconds: 1, tmux: { session: "my_coord-2" } }, plan: { budgetUsd: 0 }, morningReport: { at: "23:59" } }), []);
	assert.deepEqual(paths({ coordinator: { exitWaitSeconds: -1 } }), ["coordinator.exitWaitSeconds: expected a whole number of at least 0, got -1"]);
});

test("autopilot's budget above its cap is refused, its defaults (3, cap 3) counted; equal to the cap passes", () => {
	assert.deepEqual(paths({ autopilot: { budgetUsd: 3 } }), []);
	assert.deepEqual(paths({ autopilot: { budgetUsd: 2, budgetMaxUsd: 2 } }), []);
	assert.deepEqual(paths({ autopilot: { budgetUsd: 3.5 } }), ["autopilot.budgetUsd: expected at most autopilot.budgetMaxUsd (3), got 3.5"]);
	assert.deepEqual(paths({ autopilot: { budgetMaxUsd: 2 } }), ["autopilot.budgetUsd: expected at most autopilot.budgetMaxUsd (2), got 3"]);
});
