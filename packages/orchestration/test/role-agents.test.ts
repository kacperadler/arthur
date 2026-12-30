import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { fakeAgent, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { pane, supervise } from "../src/coordinator.ts";
import { type OrchestrationOptions, orchestration } from "../src/orchestration.ts";
import { fakeTmux, type Start } from "./fake-tmux.ts";
import { NO_UNIX_SOCKET } from "./unix-socket.ts";

// AR0792 (roadmap 116): role agents beside a project's lead, `orchestration.project({ chat, agents })`, each one more
// supervised omp with its own chat, session `agent:<project>/<agent>`, folder `agents/<project>+<agent>`, tmux session
// `<coordinator's>-<project>+<agent>` and the role `agent-<name>` on roles/project.md; what the load refuses, on the fake
// tmux of fake-tmux.ts; and, on a real tmux socket in the test's folder, a session whose name holds `+` started and attached.

const PATH = process.env.PATH ?? "";
const CLI = fileURLToPath(import.meta.resolve("@arthur/core/plugin").replace(/plugin\.ts$/, "cli.ts"));
const SOCKET = `arthur-test-roles-${process.pid}`;
const PREFIXES = ["SH", "BL", "DC", "WB"];

type Line = { readonly at: number; readonly text: string };
const chat = (place: string, instance?: string) => ({ plugin: "telegram", place, ...(instance === undefined ? {} : { instance }) });

// A Git repository of one commit, a project's checkout.
function repository(): string {
	const root = temporaryFolder();
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: root });
	git("init", "--quiet", "--initial-branch=main");
	writeFileSync(join(root, "README.md"), "# demo\n");
	git("add", "--all");
	git("commit", "--quiet", "-m", "first");
	return root;
}

// The plugin on a fake host whose projects are `pieces`' keys, each its own repository and its piece of orchestration (none
// for undefined), the fake tmux and omp first on PATH; as project-agents.test.ts loads it, plus `by`, the starts of one
// session's agent by its ARTHUR_ORCHESTRATION_SESSION.
async function load(t: TestContext, pieces: Readonly<Record<string, unknown>>, options: OrchestrationOptions = {}) {
	const tmux = fakeTmux();
	process.env.PATH = `${tmux.bin}${delimiter}${PATH}`;
	const [out, err] = [[] as Line[], [] as Line[]];
	t.mock.method(console, "log", (text: string) => void out.push({ at: Date.now(), text }));
	t.mock.method(console, "error", (text: string) => void err.push({ at: Date.now(), text }));
	const all = { ...options, coordinator: { exitWaitSeconds: 1, restartDelaySeconds: 1, tmux: { session: "coord", socket: SOCKET }, ...options.coordinator } };
	const fake = fakeHost({ name: "orchestration", options: all });
	const projects = Object.entries(pieces).map(([name, piece], index) => ({ name, path: repository(), prefix: PREFIXES[index], pieces: piece === undefined ? {} : { orchestration: piece } }));
	fake.provide("projects", () => projects);
	const plugin = orchestration(all);
	t.after(async () => {
		try {
			await plugin.stop?.();
		} finally {
			tmux.end();
			process.env.PATH = PATH;
		}
	});
	await fake.setup(plugin);
	const command = async (name: string, args: string[]) => {
		const [before, errors] = [out.length, err.length];
		const code = (await fake.commands.find((each) => each.name === name)?.run({ args, project: undefined })) ?? 0;
		return { code, out: out.slice(before).map((line) => line.text), err: err.slice(errors).map((line) => line.text) };
	};
	const by = (session: string | null) => tmux.starts().filter((start) => start.ARTHUR_ORCHESTRATION_SESSION === session);
	return { fake, plugin, tmux, out, err, command, by, projects, folder: (base: string) => join(fake.host.folder, "agents", base) };
}

test("refused at load, naming the project and the agent: agents without a chat, a name of the wrong form, a chat of the wrong shape, agents of another shape", async (t) => {
	const whole = { chat: chat("4") };
	await assert.rejects(load(t, { shop: { agents: { marketing: whole } } }), {
		message: `project shop: orchestration.project(...): agents needs chat beside it, the project's lead: role agents stand beside a lead, never alone, got {"agents":{"marketing":{"chat":{"plugin":"telegram","place":"4"}}}}`,
	});
	// The dash cases are the core's role-name rule too: `agent-x-` or `agent--x` would fail setup after the load check.
	for (const name of ["Seo", "a+b", "a/b", "a.b", "", "x-", "-x", "a--b", "-"])
		await assert.rejects(load(t, { shop: { ...whole, agents: { [name]: { chat: chat("5") } } } }), {
			message: `project shop: orchestration.project(...): agents: an agent's name is lowercase letters, digits and dashes, never a dash at an end or doubled, got ${JSON.stringify(name)}`,
		});
	for (const broken of [{ chat: { plugin: "telegram" } }, { chat: chat("5"), more: 1 }, "telegram", null])
		await assert.rejects(load(t, { shop: { ...whole, agents: { seo: broken } } }), {
			message: `project shop: orchestration.project(...): agents.seo: expected { chat: { plugin, instance?, place } }, each a non-empty string, got ${JSON.stringify(broken)}`,
		});
	for (const agents of ["marketing", [{ chat: chat("5") }], 3])
		await assert.rejects(load(t, { shop: { ...whole, agents } }), {
			message: `project shop: orchestration.project(...): expected { chat: { plugin, instance?, place }, agents?: { <name>: { chat } }, maxAgents? }, each of a chat's a non-empty string, or { maxAgents } alone, got ${JSON.stringify({ ...whole, agents })}`,
		});
});

test("two agents in one place of one channel refuse the load, of one project or of two, naming both; an empty agents object adds none", async (t) => {
	const taken = (who: string, chat: string, whose: string) => `${who}: orchestration.project(...): its chat ${chat} is ${whose}'s too; each agent needs a place of its own`;
	await assert.rejects(load(t, { shop: { chat: chat("4"), agents: { marketing: { chat: chat("4") } } } }), {
		message: taken("project shop, agent marketing", '{"plugin":"telegram","place":"4"}', "project shop"),
	});
	await assert.rejects(load(t, { shop: { chat: chat("4"), agents: { marketing: { chat: chat("5") }, seo: { chat: chat("5") } } } }), {
		message: taken("project shop, agent seo", '{"plugin":"telegram","place":"5"}', "agent marketing of shop"),
	});
	await assert.rejects(load(t, { shop: { chat: chat("4"), agents: { marketing: { chat: chat("5") } } }, blog: { chat: chat("5") } }), {
		message: taken("project blog", '{"plugin":"telegram","place":"5"}', "agent marketing of shop"),
	});
	const { fake } = await load(t, { shop: { chat: chat("4"), agents: {} } });
	assert.deepEqual(fake.collect<unknown[]>("orchestration.sessions")[0]?.length, 2, "the coordinator's and the lead's only");
	// Every character the form allows, the digits at both bounds and a digit-only name included: each loads and names its session.
	const digits = await load(t, { shop: { chat: chat("4"), agents: { "a0-z9": { chat: chat("5") }, "9": { chat: chat("6") } } } });
	assert.deepEqual(digits.fake.collect<{ name: string }[]>("orchestration.sessions")[0]?.map((each) => each.name), ["coordinator", "agent:shop", "agent:shop/9", "agent:shop/a0-z9"]);
});

test("each role agent: its session, folder, tmux session, role, chats line and variables; shop-app's lead and shop's agent app never collide", async (t) => {
	const pieces = {
		"shop-app": { chat: chat("1") },
		shop: { chat: chat("2"), agents: { app: { chat: chat("3") }, marketing: { chat: chat("4", "second") } } },
		"web.shop": { chat: chat("5"), agents: { seo: { chat: chat("6") } } },
	};
	const box = await load(t, pieces);
	assert.deepEqual(box.fake.collect("orchestration.sessions"), [
		[
			{ name: "coordinator", project: undefined, agent: undefined, chat: undefined, folder: box.fake.host.folder },
			{ name: "agent:shop-app", project: "shop-app", agent: undefined, chat: chat("1"), folder: box.folder("shop-app") },
			{ name: "agent:shop", project: "shop", agent: undefined, chat: chat("2"), folder: box.folder("shop") },
			{ name: "agent:shop/app", project: "shop", agent: "app", chat: chat("3"), folder: box.folder("shop+app") },
			{ name: "agent:shop/marketing", project: "shop", agent: "marketing", chat: chat("4", "second"), folder: box.folder("shop+marketing") },
			{ name: "agent:web.shop", project: "web.shop", agent: undefined, chat: chat("5"), folder: box.folder("web.shop") },
			{ name: "agent:web.shop/seo", project: "web.shop", agent: "seo", chat: chat("6"), folder: box.folder("web.shop+seo") },
		],
	]);
	assert.deepEqual(box.fake.collect("orchestration.chats"), [
		[
			{ project: "shop-app", ...chat("1") },
			{ project: "shop", ...chat("2") },
			{ project: "shop/app", ...chat("3") },
			{ project: "shop/marketing", ...chat("4", "second") },
			{ project: "web.shop", ...chat("5") },
			{ project: "web.shop/seo", ...chat("6") },
		],
	]);
	// One role `agent-<name>` per distinct agent name, on roles/project.md, read with the project role's criteria and tone.
	const roles = box.fake.roles.filter((role) => role.name.startsWith("agent-"));
	assert.deepEqual(roles.map((role) => [role.name, role.file.toString().endsWith("roles/project.md"), role.criteria, role.personality]), [
		["agent-app", true, ["styleguide", "autopilot", "report"], true],
		["agent-marketing", true, ["styleguide", "autopilot", "report"], true],
		["agent-seo", true, ["styleguide", "autopilot", "report"], true],
	]);
	await box.plugin.start?.();
	await until("seven starts", () => box.tmux.starts().length === 7);
	const app = box.by("agent:shop/app")[0] as Start;
	assert.deepEqual(
		[app.ARTHUR_PROJECT, app.ARTHUR_ORCHESTRATION_FOLDER, app.ARTHUR_ORCHESTRATION_CONTEXT],
		["shop", box.folder("shop+app"), JSON.stringify([process.execPath, CLI, "coordinator", "context", "shop/app"])],
	);
	assert.notEqual(box.by("agent:shop-app")[0]?.ARTHUR_ORCHESTRATION_FOLDER, app.ARTHUR_ORCHESTRATION_FOLDER, "shop-app's lead and shop's agent app have their own folders");
	assert.deepEqual(box.tmux.live().sort(), ["coord", "coord-shop", "coord-shop+app", "coord-shop+marketing", "coord-shop-app", "coord-web_shop", "coord-web_shop+seo"], "a . is _, a + stays");
	assert.ok(box.out.some((line) => line.text.startsWith("orchestration: role agent shop/app started: omp (pid ") && line.text.endsWith(" in tmux session coord-shop+app")));
});

test("one role agent crashing in a loop leaves its lead, the other role agent and the coordinator running", async (t) => {
	const box = await load(t, { shop: { chat: chat("2"), agents: { crash: { chat: chat("3") }, seo: { chat: chat("4") } } } });
	await box.plugin.start?.();
	await until("three starts of the crashing role agent", () => box.by("agent:shop/crash").length >= 3);
	assert.deepEqual([box.by(null).length, box.by("agent:shop").length, box.by("agent:shop/seo").length], [1, 1, 1]);
	assert.deepEqual(box.tmux.live().filter((name) => name !== "coord-shop+crash").sort(), ["coord", "coord-shop", "coord-shop+seo"]);
	assert.ok(box.out.some((line) => line.text === "orchestration: the role agent shop/crash ended; starting it again in 1 s"));
});

test("arthur attach, coordinator stop and coordinator context take <project>/<agent>; an agent the project does not have is refused, naming those it has", async (t) => {
	const box = await load(t, { shop: { chat: chat("2"), agents: { marketing: { chat: chat("3") }, seo: { chat: chat("4") } } }, docs: undefined });
	const none = "arthur attach: project shop has no agent writer (no agents: { writer: { chat } } in its orchestration.project(...)); its agents: marketing, seo";
	assert.deepEqual(await box.command("attach", ["shop/writer"]), { code: 1, out: [], err: [none] });
	assert.deepEqual((await box.command("coordinator", ["stop", "shop/writer"])).err, [none.replace("arthur attach:", "arthur coordinator stop:")]);
	assert.deepEqual((await box.command("attach", ["docs/seo"])).err, ["arthur attach: project docs has no agent (no orchestration.project({ chat }) in its project file); projects with one: shop"]);
	const where = `tmux session coord-shop+marketing (socket ${SOCKET})`;
	assert.deepEqual((await box.command("attach", ["shop/marketing"])).err, [`arthur attach: no agent shop/marketing: ${where} is not running; arthur run starts it`]);
	await box.plugin.start?.();
	await until("four starts", () => box.tmux.starts().length === 4);
	assert.deepEqual(await box.command("attach", ["shop/marketing"]), { code: 0, out: [], err: [] });
	assert.deepEqual(box.tmux.calls().findLast((call) => call[0] === "attach-session"), ["attach-session", "-t", "=coord-shop+marketing"]);
	assert.deepEqual(await box.command("coordinator", ["stop", "shop/marketing"]), {
		code: 0,
		out: [`arthur coordinator stop: ${where} ended; it stays stopped until arthur run starts again`],
		err: [],
	});
	await until("its end seen", () => box.out.some((line) => line.text === "orchestration: the role agent shop/marketing ended; arthur coordinator stop shop/marketing asked, so it stays stopped until arthur run starts again"));
	assert.deepEqual([box.tmux.live().sort(), existsSync(join(box.folder("shop+marketing"), "stopped"))], [["coord", "coord-shop", "coord-shop+seo"], true]);
	assert.deepEqual((await box.command("attach", ["shop/marketing"])).err, [`arthur attach: no agent shop/marketing: ${where} is not running; arthur coordinator stop shop/marketing stopped it until arthur run starts again`]);
	// The coordinator's context lists each agent, a role agent as <project>/<agent>.
	const agents = (await box.command("coordinator", ["context"])).out[0]?.split("\n\n### Project agents\n\n")[1]?.split("\n\n### Time\n\n")[0];
	assert.match(agents ?? "", /^> - shop: up since .*\n> - shop\/marketing: down since .*\n> - shop\/seo: up since .*$/);
});

test("a role agent's context is its project's on the role agent-<name>: its own brief and the project's data; with no brief file, roles/project.md alone", async (t) => {
	const box = await load(t, { shop: { chat: chat("2"), agents: { marketing: { chat: chat("3") } } } });
	const root = box.projects[0]?.path ?? "";
	// No brief file: the role file alone, as a role without an override runs (roadmap 10).
	const bare = (await box.command("coordinator", ["context", "shop/marketing"])).out[0] ?? "";
	assert.match(bare, /^# Project agent\n\n## Your job\n/);
	mkdirSync(join(root, ".agents", "arthur", "roles"), { recursive: true });
	writeFileSync(join(root, ".agents", "arthur", "roles", "agent-marketing.md"), "Marketing's own brief.\n");
	writeFileSync(join(root, ".agents", "arthur", "roles", "project.md"), "The lead's own brief.\n");
	const { code, out } = await box.command("coordinator", ["context", "shop/marketing"]);
	assert.equal(code, 0);
	const context = out[0] ?? "";
	assert.match(context, /^# Project agent\n\n## Your job\n/);
	assert.match(context, /Marketing's own brief\./);
	assert.ok(context.includes("### Session\n\n> You are the role agent shop/marketing: arthur attach, arthur coordinator stop and arthur coordinator context take shop/marketing for this session."), "its context names the agent, so it never takes itself for the lead");
	assert.doesNotMatch(context, /The lead's own brief\./);
	assert.match(context, /\n\n### Slots\n\n/);
	const lead = (await box.command("coordinator", ["context", "shop"])).out[0] ?? "";
	assert.match(lead, /The lead's own brief\./);
	assert.doesNotMatch(lead, /Marketing's own brief\./);
	assert.ok(lead.includes("### Session\n\n> You are the project agent of shop, its lead: arthur attach, arthur coordinator stop and arthur coordinator context take shop for this session."));
});

test("doctor: each agent's chat is its own line, a role agent's named <project>/<agent>; its place aliased to its lead's main bot is the earlier agent's", async (t) => {
	const place = (place: string, instance?: string) => ({ plugin: "test", place, ...(instance === undefined ? {} : { instance }) });
	const box = await load(t, { shop: { chat: place("42"), agents: { marketing: { chat: place("43") }, seo: { chat: place("42", "first") } } } });
	const shown = () => box.fake.collect<{ name: string; check(): string }[]>("doctor").flat().map((each) => [each.name, each.check()]);
	box.fake.provide("channel.send", () => {
		throw new Error("expected files, a list of at least one path");
	});
	assert.deepEqual(shown(), [["chat of shop", "ok"], ["chat of shop/marketing", "ok"], ["chat of shop/seo", "ok"]], "no channel answers which bot is main: the bots as written");
	box.fake.provide("channel.main", () => "first");
	assert.deepEqual(shown(), [
		["chat of shop", "ok"],
		["chat of shop/marketing", "ok"],
		["chat of shop/seo", `missing: its chat {"plugin":"test","place":"42","instance":"first"} is shop's too, test's main bot being first; each agent needs a place of its own`],
	]);
});

test("arthur agent tell: a role agent's session tells the coordinator, the leads and the other role agents, each listed once", async (t) => {
	const box = await load(t, { shop: { chat: chat("4"), agents: { marketing: { chat: chat("5") }, app: { chat: chat("6") } } } });
	t.after(() => delete process.env.ARTHUR_ORCHESTRATION_FOLDER);
	process.env.ARTHUR_ORCHESTRATION_FOLDER = box.folder("shop+marketing");
	assert.deepEqual(await box.command("agent", ["tell", "shop/seo", "Hi."]), { code: 1, out: [], err: ["arthur agent tell: refused: no agent shop/seo; agents: coordinator, shop, shop/marketing, shop/app"] });
	assert.deepEqual(await box.command("agent", ["tell", "shop/app", "Drafts ready."]), { code: 0, out: ["arthur agent tell: queued for agent:shop/app, marked [from agent:shop/marketing]"], err: [] });
});

// Roadmap 116's Done means: on a real tmux server, on a socket in the test's folder, a session whose name holds `+` starts
// through `supervise` and `arthur attach shop/app` attaches to it.
test("a role agent's tmux session, its name holding +, starts on a real tmux and arthur attach shop/app joins it", { skip: NO_UNIX_SOCKET }, async (t) => {
	const folder = temporaryFolder();
	const socket = join(folder, "tmux.sock");
	const tmux = (...args: string[]) => spawnSync("tmux", ["-S", socket, ...args], { encoding: "utf8" });
	t.after(() => void tmux("kill-server"));
	const waits = temporaryFolder();
	const agent = fakeAgent({ steps: [{ waitFor: join(waits, "release") }] });
	t.after(() => writeFileSync(join(waits, "release"), ""));
	process.env.PATH = `${dirname(agent)}${delimiter}${PATH}`;
	t.after(() => void (process.env.PATH = PATH));
	const coordinator = { session: "coord-shop+app", socket, exitWaitSeconds: 1, restartDelaySeconds: 1 };
	const supervisor = supervise(coordinator, join(folder, "shop+app"), "omp", [], undefined, { project: "shop", agent: "app" });
	t.after(() => supervisor.stop());
	await until("the session with + alive", () => pane(coordinator) === "alive");
	const plugin = fileURLToPath(new URL("../src/orchestration.ts", import.meta.url));
	mkdirSync(join(folder, "project"));
	const piece = JSON.stringify({ chat: { plugin: "telegram", place: "1" }, agents: { app: { chat: { plugin: "telegram", place: "2" } } } });
	writeFileSync(
		join(folder, "project", "arthur.config.ts"),
		`import { orchestration } from ${JSON.stringify(plugin)};\nexport default { plugins: [orchestration({ coordinator: { tmux: { session: "coord", socket: ${JSON.stringify(socket)} } } }), { name: "projects", setup(host) {\n\thost.provide("projects", () => [{ name: "shop", path: import.meta.dirname, prefix: "SH", pieces: { orchestration: ${piece} } }]);\n} }] };\n`,
	);
	// `script` gives the CLI a terminal, as a human's shell would.
	const attached = spawn("script", ["-qec", `${process.execPath} ${CLI} attach shop/app`, "/dev/null"], { cwd: join(folder, "project"), stdio: "ignore", env: { ...process.env, TERM: "xterm-256color" } });
	const exit = Promise.withResolvers<number | null>();
	attached.once("exit", exit.resolve);
	await until("a client in the session", () => tmux("list-clients", "-t", "=coord-shop+app").stdout.trim() !== "");
	tmux("detach-client", "-s", "=coord-shop+app");
	assert.equal(await exit.promise, 0);
	assert.equal(tmux("has-session", "-t", "=coord-shop+app").status, 0, "the session goes on after the detach");
});
