import { accessSync, chmodSync, constants, existsSync, lstatSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Requirement } from "@arthur/core/plugin";
import { added, type Member, memberOf, type Place, placeAt, shown, without } from "./json-members.ts";
import { userdata } from "./t3-thread.ts";

// The plugin's own entry in T3 Code's settings, `mcpServers.arthur` of `settings.json`, which starts `arthur mcp` for a thread:
// written at `arthur run`'s start, taken out by `arthur mcp remove`, checked by `arthur doctor`. docs/t3code.md, "The entry".

// T3 Code starts a server in the thread's folder and has no setting for another; Arthur reads its config from the folder it runs in.
const SCRIPT = 'from=$PWD; cd "$1" && exec "$2" "$3" mcp --from "$from"';
// In the plugin's folder: the transport last written, so an entry changed by hand since, or another Arthur's, is told from it.
const WROTE = "entry.json";

type Transport = { readonly type?: unknown; readonly command?: unknown; readonly args?: unknown };
type Value = { readonly enabled?: unknown; readonly transport?: Transport | null } | null;
// The file as read, nothing of it without a file: its text, where its object and that of `mcpServers` stand, and `arthur` there.
type Settings = { readonly text?: string; readonly top?: Place; readonly servers?: Place; readonly entry?: Member; readonly value?: Value };

const settingsFile = () => join(userdata(), "settings.json");
const transport = () => ({ type: "stdio", command: "/bin/sh", args: ["-c", SCRIPT, "arthur", process.cwd(), process.execPath, fileURLToPath(import.meta.resolve("@arthur/core/cli"))] });
// What makes an entry the plugin's: how it starts. `enabled` and `env` are the owner's to change, and T3 Code may leave out either.
const identity = (given: Transport | null | undefined) => JSON.stringify([given?.type, given?.command, given?.args]);

function own(folder: string, value: Value | undefined): boolean {
	const wrote = join(folder, WROTE);
	return [identity(transport()), existsSync(wrote) ? readFileSync(wrote, "utf8") : ""].includes(identity(value?.transport));
}

// At `arthur run`'s start: the entry added when missing, its transport renewed when out of date; an `arthur` of another's stays.
export function writeEntry(folder: string): void {
	const file = settingsFile();
	if (!existsSync(dirname(file))) return;
	const { value } = rewrite(file, ({ text = "", top, servers, entry, value }) => {
		if (entry === undefined) {
			const fresh = { enabled: true, transport: { ...transport(), env: [] } };
			if (top === undefined) return `${shown({ mcpServers: { arthur: fresh } }, 0)}\n`;
			return servers === undefined ? added(text, top, "mcpServers", { arthur: fresh }, 1) : added(text, servers, "arthur", fresh, 2);
		}
		if (!own(folder, value) || identity(value?.transport) === identity(transport())) return undefined;
		return `${text.slice(0, entry.value)}${shown({ ...value, transport: { ...value?.transport, ...transport() } }, 2)}${text.slice(entry.end)}`;
	});
	if (!own(folder, value)) return;
	writeFileSync(join(folder, `${WROTE}.tmp`), identity(value?.transport));
	renameSync(join(folder, `${WROTE}.tmp`), join(folder, WROTE));
}

// `arthur mcp remove`: what it did, in one line. Throws, changing nothing, for an `arthur` that is not the plugin's.
export function removeEntry(folder: string): string {
	const file = settingsFile();
	let said = `${file} has no entry arthur`;
	// An entry has its `servers` around it.
	rewrite(file, ({ text = "", servers, entry, value }) => {
		if (entry === undefined) return undefined;
		if (!own(folder, value)) throw new Error(`the entry arthur of ${file} is not the plugin's, so it stays; take it out in T3 Code, Settings, Tools`);
		said = `took the entry arthur out of ${file}; now disable t3code in arthur.config.ts and restart arthur run, or its next start writes it again`;
		return without(text, servers as Place, entry);
	});
	return said;
}

// The plugin's two `arthur doctor` lines. An entry the next start of `arthur run` writes is none missing: the check also runs at
// that very start, before it. `running`: whether an `arthur run` runs, whose start should have written it.
export function requirements(folder: string, running: () => boolean | undefined): Requirement[] {
	const file = settingsFile();
	const look = (): Settings | string => {
		if (!existsSync(dirname(file))) return `T3 Code is not installed: no ${dirname(file)}`;
		try {
			return read(file);
		} catch (error) {
			return (error as Error).message;
		}
	};
	let fix = "restart arthur run";
	return [
		{
			name: "settings",
			check() {
				const settings = look();
				return typeof settings === "string" ? `missing: ${settings}` : "ok";
			},
			costs: "no T3 Code thread gets Arthur's tools",
			fix: "start T3 Code once so it makes its folder, or mend the file, then restart arthur run; without T3 Code on this server, take t3code out of arthur.config.ts",
		},
		{
			name: "entry",
			check() {
				const settings = look();
				if (typeof settings === "string") return "ok (not checked: see t3code settings)";
				const { text, entry, value } = settings;
				if (entry !== undefined && !own(folder, value)) {
					fix = "take it out or rename it in T3 Code, Settings, Tools, then restart arthur run";
					return `missing: the entry arthur of ${file} is not the plugin's, so it stays as it is`;
				}
				const gone = entry && (value?.transport?.args as string[]).slice(3).find((path) => !existsSync(path));
				if (entry !== undefined && gone === undefined) return value?.enabled === false ? "ok (switched off in T3 Code)" : "ok";
				const why = entry === undefined ? `${file} has no entry arthur` : `the entry arthur of ${file} names ${gone}, which is gone`;
				try {
					target(file, text);
				} catch (error) {
					fix = `make ${file} and its folder writable, then restart arthur run`;
					return `missing: ${why}; ${(error as Error).message}`;
				}
				return running() ? `missing: ${why}` : `ok (${why}; arthur run writes it at its next start)`;
			},
			costs: "no T3 Code thread gets Arthur's tools",
			get fix() {
				return fix;
			},
		},
	];
}

// Writes what `change` makes of the file and reads it back, until `change` wants nothing more: T3 Code may write the file at the
// same moment, so a second time; then it throws. Returns the file as last read.
function rewrite(file: string, change: (settings: Settings) => string | undefined): Settings {
	for (const last of [false, false, true]) {
		const settings = read(file);
		const text = change(settings);
		if (text === undefined) return settings;
		if (!last) replace(file, settings.text, text);
	}
	throw new Error(`${file} did not keep what was written to it, twice: another program writes it at the same moment`);
}

// Whole under a temporary name, then renamed, with the file's mode; not over a file that changed since `before` was read.
function replace(file: string, before: string | undefined, after: string): void {
	const path = target(file, before);
	const temporary = `${path}.${process.pid}`;
	naming("write", file, () => {
		try {
			writeFileSync(temporary, after, { mode: 0o600, flush: true });
			if (before !== undefined) chmodSync(temporary, statSync(path).mode);
			if (textOf(file) === before) renameSync(temporary, path);
		} finally {
			rmSync(temporary, { force: true });
		}
	});
}

// The file a rename replaces, behind a link the link's own; throws when it, or its folder, may not be written.
function target(file: string, text: string | undefined): string {
	return naming("write", file, () => {
		const path = text === undefined ? file : realpathSync(file);
		if (text !== undefined) accessSync(path, constants.W_OK);
		accessSync(dirname(path), constants.W_OK);
		return path;
	});
}

function naming<T>(what: string, file: string, run: () => T): T {
	try {
		return run();
	} catch (error) {
		throw new Error(`cannot ${what} ${file} (${(error as NodeJS.ErrnoException).code})`);
	}
}

// Undefined without the file; a link to nothing, which a rename would replace, throws, and so do bytes that are no UTF-8, which
// would not be written back as they were.
function textOf(file: string): string | undefined {
	if (lstatSync(file, { throwIfNoEntry: false }) === undefined) return undefined;
	return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(file));
}

// Throws, naming the file and never quoting it (it may hold a key), when the entry cannot be read or added there.
function read(file: string): Settings {
	const text = naming("read", file, () => textOf(file));
	if (text === undefined) return {};
	try {
		JSON.parse(text);
	} catch {
		throw new Error(`${file} is not valid JSON`);
	}
	const top = placeAt(text, text.search(/\S/));
	if (top === undefined) throw new Error(`${file} holds no JSON object`);
	const list = memberOf(top, "mcpServers");
	const servers = list && placeAt(text, list.value);
	if (list !== undefined && servers === undefined) throw new Error(`mcpServers in ${file} is no JSON object`);
	const entry = servers && memberOf(servers, "arthur");
	return { text, top, servers, entry, value: entry && JSON.parse(text.slice(entry.value, entry.end)) };
}
