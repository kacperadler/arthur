import assert from "node:assert/strict";
import fs, { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import type { Requirement } from "@arthur/core/plugin";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { t3code } from "../src/t3code.ts";

// The plugin's entry in T3 Code's settings: each case in a T3 Code folder of the test's own, named by T3CODE_HOME.

const SCRIPT = 'from=$PWD; cd "$1" && exec "$2" "$3" mcp --from "$from"';
const ARGS = ["-c", SCRIPT, "arthur", process.cwd(), process.execPath, fileURLToPath(import.meta.resolve("@arthur/core/cli"))];
const ENTRY = { enabled: true, transport: { type: "stdio", command: "/bin/sh", args: ARGS, env: [] } };
const OTHER = { command: "npx", args: ["@playwright/mcp@latest"] };
// What a second parse and write would change: a key like a number, which moves first, a long number, a decimal, an escape; and
// text a careless scan would take for structure.
const KEPT = String.raw`{
  "storageCleanup": { "worktreeAfterDays": 1.0, "note": "a \"mcpServers\": { \\" },
  "z": 12345678901234567890,
  "10": ["}", { "arthur": 1, "mcpServers": {} }],  "2": "\u00e9 ]",
  "mcpServers": {
    "playwright": { "command": "npx", "args": ["a, b", "{"] },
    "7": { "url": "https://mcp.example.com/x" }
  },
  "last": [ ]
}
`;

type Setup = { readonly file: string; readonly folder: string; start(): void; remove(): Promise<string>; lines(running?: boolean): Promise<Record<string, string>>; readonly said: string[] };

// The plugin beside a T3 Code folder whose settings.json holds `text`; none for undefined.
async function setup(t: TestContext, text?: string): Promise<Setup> {
	const home = temporaryFolder();
	const before = process.env.T3CODE_HOME;
	process.env.T3CODE_HOME = home;
	const said: string[] = [];
	const errors = t.mock.method(console, "error", (line: string) => void said.push(line));
	t.after(() => {
		errors.mock.restore();
		if (before === undefined) delete process.env.T3CODE_HOME;
		else process.env.T3CODE_HOME = before;
	});
	const file = join(home, "userdata", "settings.json");
	mkdirSync(dirname(file));
	if (text !== undefined) writeFileSync(file, text);
	const fake = fakeHost({ name: "t3code" });
	const plugin = t3code();
	await fake.setup(plugin);
	const { folder } = fake.host;
	return {
		file,
		folder,
		said,
		start: () => void plugin.start?.(),
		async remove() {
			const log = t.mock.method(console, "log", () => {});
			try {
				await fake.commands[0]?.run({ args: ["remove"], project: undefined });
				return String(log.mock.calls[0]?.arguments[0]);
			} finally {
				log.mock.restore();
			}
		},
		// Each `arthur doctor` line's answer by name, and its fix; `running`, with an `arthur run` on the home.
		async lines(running = false) {
			const home = dirname(folder);
			if (running) writeFileSync(join(home, "run.pid"), `${process.pid} some-boot`);
			else rmSync(join(home, "run.pid"), { force: true });
			const list = (await plugin.doctor?.({}, { home } as Parameters<NonNullable<typeof plugin.doctor>>[1])) as Requirement[];
			assert.deepEqual(list.map(({ name, critical }) => [name, critical]), [["settings", undefined], ["entry", undefined]]);
			return Object.fromEntries(list.flatMap((each) => [[each.name, String(each.check())], [`${each.name} fix`, each.fix]]));
		},
	};
}

const parsed = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const text = (file: string) => readFileSync(file, "utf8");
const entryOf = (file: string) => parsed(file).mcpServers.arthur;
const settings = (arthur: unknown) => `${JSON.stringify({ theme: "dark", mcpServers: { before: OTHER, arthur, after: OTHER }, last: 1 }, null, 2)}\n`;
// Everything but the entry, in its order.
const rest = (file: string) => {
	const { mcpServers: { arthur: _, ...servers } = {}, ...others } = parsed(file);
	return JSON.stringify([Object.keys(parsed(file)), others, servers]);
};

test("the entry is added with every other byte kept, the file's mode too, once; remove gives the file back as it was", async (t) => {
	const { file, folder, start, remove, lines, said } = await setup(t, KEPT);
	chmodSync(file, 0o640);
	start();
	assert.deepEqual(entryOf(file), ENTRY);
	const [head = "", tail = ""] = text(file).split(/,\n {4}"arthur": \{[\s\S]*?\n {4}\}(?=\n)/);
	assert.equal(head + tail, KEPT);
	assert.equal(statSync(file).mode & 0o777, 0o640);
	assert.deepEqual(readdirSync(dirname(file)), ["settings.json"], "no temporary file stays");
	assert.deepEqual(readdirSync(folder), ["entry.json"]);
	const { ino } = statSync(file);
	start();
	assert.equal(statSync(file).ino, ino, "an entry up to date is not written again");
	assert.deepEqual([(await lines()).settings, (await lines(true)).entry, said], ["ok", "ok", []]);
	assert.equal(await remove(), `arthur mcp remove: took the entry arthur out of ${file}; now disable t3code in arthur.config.ts and restart arthur run, or its next start writes it again`);
	assert.equal(text(file), KEPT);
	assert.equal(statSync(file).mode & 0o777, 0o640);
	assert.equal(await remove(), `arthur mcp remove: ${file} has no entry arthur`);
	assert.equal(text(file), KEPT);
});

test("without settings.json it is made with the entry alone, for its owner only, as T3 Code writes it", async (t) => {
	const { file, start, lines, remove } = await setup(t);
	assert.equal(await remove(), `arthur mcp remove: ${file} has no entry arthur`);
	assert.equal(existsSync(file), false);
	assert.deepEqual([(await lines()).settings, (await lines()).entry], ["ok", `ok (${file} has no entry arthur; arthur run writes it at its next start)`]);
	start();
	assert.equal(text(file), `${JSON.stringify({ mcpServers: { arthur: ENTRY } }, null, 2)}\n`);
	assert.equal(statSync(file).mode & 0o777, 0o600);
	await remove();
	assert.deepEqual(parsed(file), { mcpServers: {} });
});

test("the entry goes into an object with no mcpServers, an empty one, and beside or between other servers, and comes out of each", async (t) => {
	const { file, start, remove } = await setup(t);
	const added = (value: object) => `${JSON.stringify(value, null, 2)}\n`;
	for (const [before, after] of [
		["{}\n", added({ mcpServers: { arthur: ENTRY } })],
		[" { \n }\n", ` ${added({ mcpServers: { arthur: ENTRY } })}`],
		[added({ theme: "dark" }), added({ theme: "dark", mcpServers: { arthur: ENTRY } })],
		[added({ mcpServers: {}, theme: "dark" }), added({ mcpServers: { arthur: ENTRY }, theme: "dark" })],
		[added({ mcpServers: { x: OTHER } }), added({ mcpServers: { x: OTHER, arthur: ENTRY } })],
	] as const) {
		writeFileSync(file, before);
		start();
		assert.equal(text(file), after, before);
	}
	for (const [servers, left] of [[{ arthur: ENTRY, x: OTHER, y: 1 }, { x: OTHER, y: 1 }], [{ x: OTHER, arthur: ENTRY, y: 1 }, { x: OTHER, y: 1 }], [{ arthur: ENTRY }, {}]]) {
		writeFileSync(file, added({ mcpServers: servers, last: 1 }));
		await remove();
		assert.equal(text(file), added({ mcpServers: left, last: 1 }));
	}
	// Of a key given twice the last counts; the first, the plugin's too, goes on the second look.
	writeFileSync(file, `{"mcpServers":{"arthur":${JSON.stringify(ENTRY)},"x":1,"arthur":${JSON.stringify(ENTRY)}}}`);
	await remove();
	assert.equal(text(file), '{"mcpServers":{"x":1}}');
});

test("an entry the plugin wrote is renewed once Node or Arthur moved; enabled, env and what T3 Code adds stay", async (t) => {
	const { file, folder, start, lines, remove } = await setup(t, settings(undefined));
	start();
	const old = { type: "stdio", command: "/bin/sh", args: [...ARGS.slice(0, 4), "/gone/node", "/gone/cli.ts"] };
	const env = [{ name: "KEY", value: "", sensitive: true, valueRedacted: true }];
	const stale = settings({ enabled: false, transport: { ...old, env }, note: "mine" });
	writeFileSync(join(folder, "entry.json"), JSON.stringify([old.type, old.command, old.args]));
	writeFileSync(file, stale);
	const before = rest(file);
	assert.equal((await lines()).entry, `ok (the entry arthur of ${file} names /gone/node, which is gone; arthur run writes it at its next start)`);
	const running = await lines(true);
	assert.deepEqual([running.entry, running["entry fix"]], [`missing: the entry arthur of ${file} names /gone/node, which is gone`, "restart arthur run"]);
	start();
	assert.equal(text(file), settings({ enabled: false, transport: { ...old, env, args: ARGS }, note: "mine" }));
	assert.equal(rest(file), before);
	assert.equal((await lines(true)).entry, "ok (switched off in T3 Code)");
	// The next move finds what this start wrote.
	assert.equal(readFileSync(join(folder, "entry.json"), "utf8"), JSON.stringify(["stdio", "/bin/sh", ARGS]));
	for (const at of [3, 4, 5]) {
		const args = ARGS.with(at, "/gone");
		writeFileSync(join(folder, "entry.json"), JSON.stringify([old.type, old.command, args]));
		writeFileSync(file, settings({ enabled: true, transport: { ...old, args } }));
		assert.equal((await lines(true)).entry, `missing: the entry arthur of ${file} names /gone, which is gone`, String(at));
	}
	writeFileSync(join(folder, "entry.json"), JSON.stringify([old.type, old.command, old.args]));
	writeFileSync(file, stale);
	await remove();
	assert.equal(rest(file), before);
	assert.equal(entryOf(file), undefined, "remove takes out an old one too");
	// As T3 Code may save it, its defaults left out; and with no note of what was written.
	rmSync(join(folder, "entry.json"));
	const sparse = settings({ transport: { type: "stdio", command: "/bin/sh", args: ARGS } });
	writeFileSync(file, sparse);
	start();
	assert.equal(text(file), sparse);
	assert.equal((await lines(true)).entry, "ok");
	assert.ok(existsSync(join(folder, "entry.json")));
});

test("an arthur that is not the plugin's, or whose command was changed by hand, stays: at the start, on remove, and doctor says so", async (t) => {
	const { file, folder, start, remove, lines, said } = await setup(t, settings(undefined));
	start();
	const wrote = readFileSync(join(folder, "entry.json"), "utf8");
	const { transport } = ENTRY;
	for (const other of [
		OTHER,
		null,
		"arthur",
		{ enabled: true },
		{ enabled: true, transport: null },
		{ enabled: true, transport: { type: "http", url: "https://mcp.example.com" } },
		{ enabled: true, transport: { ...transport, type: "http" } },
		{ enabled: true, transport: { ...transport, command: "/bin/bash" } },
		{ enabled: true, transport: { ...transport, args: 5 } },
		{ enabled: true, transport: { ...transport, args: [...ARGS, "--project"] } },
		{ enabled: true, transport: { ...transport, args: ARGS.with(3, "/home/a/another-arthur") } },
	]) {
		const given = settings(other);
		writeFileSync(file, given);
		start();
		const { settings: read, entry, "entry fix": fix } = await lines(true);
		assert.deepEqual([read, entry], ["ok", `missing: the entry arthur of ${file} is not the plugin's, so it stays as it is`], given);
		assert.equal(fix, "take it out or rename it in T3 Code, Settings, Tools, then restart arthur run");
		await assert.rejects(remove(), { message: `the entry arthur of ${file} is not the plugin's, so it stays; take it out in T3 Code, Settings, Tools` });
		assert.equal(text(file), given);
		assert.equal(readFileSync(join(folder, "entry.json"), "utf8"), wrote);
	}
	assert.deepEqual(said, []);
});

test("a file that is no JSON object, or whose mcpServers is none, stays as it is; the start goes on and doctor names the file, not its text", async (t) => {
	const { file, start, remove, lines, said } = await setup(t);
	const invalid = `${file} is not valid JSON`;
	for (const [bytes, why] of [
		["", invalid],
		["{ nope: sk-secret", invalid],
		['{ "theme": "dark", }', invalid],
		['// mine\n{ "theme": "dark" }', invalid],
		["\ufeff{}", invalid],
		["[]", `${file} holds no JSON object`],
		["null", `${file} holds no JSON object`],
		['"{}"', `${file} holds no JSON object`],
		['{ "mcpServers": [] }', `mcpServers in ${file} is no JSON object`],
		['{ "mcpServers": null }', `mcpServers in ${file} is no JSON object`],
		[Buffer.from([0x7b, 0x22, 0xff, 0x22, 0x3a, 0x31, 0x7d]), `cannot read ${file} (ERR_ENCODING_INVALID_ENCODED_DATA)`],
	] as const) {
		writeFileSync(file, bytes);
		start();
		assert.equal(said.pop(), `t3code: ${why}`);
		const { settings: read, entry, "settings fix": fix } = await lines(true);
		assert.deepEqual([read, entry], [`missing: ${why}`, "ok (not checked: see t3code settings)"]);
		assert.match(fix ?? "", /mend the file/);
		await assert.rejects(remove(), { message: why });
		assert.deepEqual(readFileSync(file), Buffer.from(bytes));
	}
});

test("without T3 Code, no ~/.t3/userdata, nothing is written and doctor says so", async (t) => {
	const { start, lines, said, remove } = await setup(t);
	const home = join(homedir(), ".t3");
	assert.equal(existsSync(home), false, "the kit's own home");
	for (const named of ["", temporaryFolder()]) {
		process.env.T3CODE_HOME = named;
		const folder = join(named || home, "userdata");
		start();
		assert.equal(existsSync(folder), false);
		const { settings: read, entry } = await lines(true);
		assert.deepEqual([read, entry], [`missing: T3 Code is not installed: no ${folder}`, "ok (not checked: see t3code settings)"]);
		assert.equal(await remove(), `arthur mcp remove: ${join(folder, "settings.json")} has no entry arthur`);
	}
	assert.deepEqual(said, []);
	process.env.T3CODE_HOME = "";
	mkdirSync(join(home, "userdata"), { recursive: true });
	t.after(() => rmSync(home, { recursive: true }));
	start();
	assert.deepEqual(entryOf(join(home, "userdata", "settings.json")), ENTRY, "in ~/.t3 without T3CODE_HOME");
});

test("a file or folder that may not be read or written is named and stays", async (t) => {
	const { file, start, lines, said } = await setup(t, settings(undefined));
	const [given, folder] = [text(file), dirname(file)];
	t.after(() => chmodSync(folder, 0o700));
	for (const [path, mode] of [[file, 0o400], [folder, 0o500]] as const) {
		const before = statSync(path).mode;
		chmodSync(path, mode);
		start();
		assert.equal(said.pop(), `t3code: cannot write ${file} (EACCES)`);
		for (const running of [true, false]) {
			const { settings: read, entry, "entry fix": fix } = await lines(running);
			assert.deepEqual([read, entry, fix], ["ok", `missing: ${file} has no entry arthur; cannot write ${file} (EACCES)`, `make ${file} and its folder writable, then restart arthur run`]);
		}
		assert.equal(text(file), given);
		chmodSync(path, before);
	}
	chmodSync(file, 0o000);
	start();
	assert.equal(said.pop(), `t3code: cannot read ${file} (EACCES)`);
	assert.equal((await lines()).settings, `missing: cannot read ${file} (EACCES)`);
	const missing = await setup(t);
	assert.equal((await missing.lines(true)).entry, `missing: ${missing.file} has no entry arthur`);
	assert.equal((await missing.lines(true))["entry fix"], "restart arthur run");
});

test("a link stays a link: the file it names is written; a link to nothing is refused", async (t) => {
	const { file, start, said } = await setup(t);
	const real = join(temporaryFolder(), "t3.json");
	symlinkSync(real, file);
	start();
	assert.equal(said.pop(), `t3code: cannot read ${file} (ENOENT)`);
	assert.deepEqual([lstatSync(file).isSymbolicLink(), existsSync(real)], [true, false]);
	writeFileSync(real, settings(undefined));
	start();
	assert.equal(lstatSync(file).isSymbolicLink(), true);
	assert.deepEqual(entryOf(real), ENTRY);
	assert.deepEqual(readdirSync(dirname(real)), ["t3.json"]);
});

// Another program's write right after the plugin's own call of `name`, each of the first `times` times.
function meanwhile(t: TestContext, name: "writeFileSync" | "renameSync", times: number, write: () => void): { calls: unknown[][] } {
	const real = fs[name] as (...args: unknown[]) => void;
	const seen: { calls: unknown[][] } = { calls: [] };
	const mocked = t.mock.method(fs, name, (...args: unknown[]) => {
		real(...args);
		if (!String(args[0]).includes("settings.json.")) return;
		seen.calls.push(args);
		if (seen.calls.length <= times) write();
	});
	syncBuiltinESMExports();
	t.after(() => (mocked.mock.restore(), syncBuiltinESMExports()));
	return seen;
}

test("T3 Code saving at the same moment loses nothing: its save is kept and the entry written once more", async (t) => {
	const { file, start, said } = await setup(t, settings(undefined));
	const theirs = `${JSON.stringify({ theme: "light", mcpServers: { new: OTHER } })}\n`;
	const save = () => {
		renameSync(join(dirname(file), "theirs"), file);
	};
	// Before the plugin's rename: what they saved is not written over.
	writeFileSync(join(dirname(file), "theirs"), theirs);
	const seen = meanwhile(t, "writeFileSync", 1, save);
	start();
	assert.deepEqual(parsed(file), { theme: "light", mcpServers: { new: OTHER, arthur: ENTRY } });
	assert.equal(seen.calls.length, 2);
	assert.deepEqual(seen.calls.map(([, , options]) => options), [1, 2].map(() => ({ mode: 0o600, flush: true })), "on the disk before it takes the file's name, and never open to others");
	assert.deepEqual([said, readdirSync(dirname(file))], [[], ["settings.json"]]);
});

test("a file that changes before each rename keeps the other's save, and no temporary file stays", async (t) => {
	const { file, start, said } = await setup(t, settings(undefined));
	let saves = 0;
	meanwhile(t, "writeFileSync", 9, () => {
		const draft = join(dirname(file), "theirs");
		fs.appendFileSync(draft, JSON.stringify({ saves: ++saves }));
		renameSync(draft, file);
	});
	start();
	assert.deepEqual([text(file), readdirSync(dirname(file))], ['{"saves":2}', ["settings.json"]]);
	assert.deepEqual(said, [`t3code: ${file} did not keep what was written to it, twice: another program writes it at the same moment`]);
});

test("an entry T3 Code writes over is written once more; taken back twice, the start says so and goes on", async (t) => {
	const { file, folder, start, said, lines } = await setup(t, settings(undefined));
	const given = text(file);
	const seen = meanwhile(t, "renameSync", 1, () => writeFileSync(file, given));
	start();
	assert.deepEqual([entryOf(file), seen.calls.length, said], [ENTRY, 2, []]);
	t.mock.restoreAll();
	syncBuiltinESMExports();
	writeFileSync(file, given);
	rmSync(join(folder, "entry.json"));
	const errors: string[] = [];
	t.mock.method(console, "error", (line: string) => void errors.push(line));
	const always = meanwhile(t, "renameSync", 9, () => writeFileSync(file, given));
	start();
	assert.deepEqual([errors, always.calls.length], [[`t3code: ${file} did not keep what was written to it, twice: another program writes it at the same moment`], 2]);
	assert.equal(existsSync(join(folder, "entry.json")), false);
	assert.equal((await lines(true)).entry, `missing: ${file} has no entry arthur`);
});
