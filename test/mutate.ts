import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { constants, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

// `npm run mutate [-- --max <n>]` (AR0579): which tests do not catch a change to the branch's own code. For each source file
// (`*.ts`, not `*.test.ts`) the diff from `git merge-base main HEAD` to HEAD changes, it writes one mutant at a time over the
// file and runs its tests: its same-name test, then the tests that import it, then the rest of its package's `test/`, each
// only while the last passed. A mutant all of them pass survives and is named. One they fail on is caught only once those tests
// pass on the unchanged tree too, run there as for a mutant, each test file at most once a call (AR0862); when one fails there
// the run is refused, the failing files named, with no count. The file's bytes, kept in
// memory, are written back after each mutant, at exit and on SIGINT, SIGTERM or SIGHUP; a tree with an uncommitted change to a
// tracked file is refused, so `git checkout -- .` undoes even a SIGKILL. Each test run starts in a Landlock domain of its own
// that scopes signals (ABI 6, Linux 6.12; AR0821), so a mutant reaches only its own run's processes, never mutate, the job,
// Arthur or another process of the user. Each test run has a TMPDIR of its own, removed after it with its closed folders opened
// first and the processes its tests left there killed, so a run killed for time leaves no file (AR0798) and no process
// (AR0742); one that cannot be removed is named on stderr and the run goes on (AR0799). A run its deadline cut goes on where it
// stopped when run again on the same commit and --max, and its summary counts every call. Exit 0 with no survivor, 1 with one,
// 2 when refused.

type Mutant = { readonly file: string; readonly line: number; readonly what: string; readonly text: string };
// A test run of one mutant that lasts longer is killed, its process group with it, and counts as failed: a mutant that hangs;
// one the run's deadline kills first counts as not run.
const RUN_MS = 600_000;
const KIT = import.meta.resolve("@arthur/core/testing");
// Each test file that passed, a line: node's test reporter for a run. A file that crashes or hangs gets none, and a test a
// helper declares fails under the helper's path, so a failed run's failing files are its files without a line.
const REPORTER = `data:text/javascript,export default async function* (events) { for await (const { type, data } of events) if (type === "test:summary" && data.success && data.file) yield data.file + "\\n"; }`;
// Execs its arguments, on Landlock ABI 6 or later in a domain of their own nested in this one's. It scopes signals: no process
// in it signals one outside, while mutate's own signals reach in. And as any domain refuses a link or a rename into another
// folder (EXDEV) unless it allows it, it handles that one file right and allows it everywhere; the outer domain's rules still
// hold (AR0862). The ctypes lines of the core's job sandbox (it cannot be imported by path); exit 125 on any failure before the
// exec (the kernel refuses the domain, an import or a call raises, AR0823), so a run never goes on unscoped nor counts as caught.
const SCOPE = `import sys
try:
	import ctypes, os, struct
	libc = ctypes.CDLL(None, use_errno=True)
	libc.syscall.restype = libc.prctl.restype = ctypes.c_long
	wide = lambda *args: [ctypes.c_long(arg) if isinstance(arg, int) else arg for arg in args]
	abi = libc.syscall(*wide(444, 0, 0, 1))
	if abi >= 6:
		refer = 1 << 13
		attr = struct.pack("=QQQ", refer, 0, 1 << 1)
		ruleset = libc.syscall(*wide(444, attr, len(attr), 0))
		rule = struct.pack("=Qi", refer, os.open("/", os.O_PATH))
		if libc.syscall(*wide(445, ruleset, 1, rule, 0)) != 0 or libc.prctl(*wide(38, 1, 0, 0, 0)) != 0 or libc.syscall(*wide(446, ruleset, 0)) != 0: sys.exit(125)
	os.execv(sys.argv[1], sys.argv[1:])
except BaseException: sys.exit(125)
`;
const FLIPS: Readonly<Record<string, string>> = { "===": "!==", "!==": "===", "<": "<=", "<=": "<", ">": ">=", ">=": ">" };
// Where an operand of `&&` or `||` ends, at its depth: another operator of lower or equal precedence, an assignment or `return`.
const STOP = /&&|\|\||\?\?|=>|\?(?![.?])|[:,;]|(?<![=!<>])=(?![=>])|\breturn\b/y;
const ARRAY = /(?<=(?:^|[=(,[?{|&]|\breturn)\s*)\[/g;
const REGEX = /(?<=(?:^|[=(,:!&|?{};]|\breturn)\s*)\/(?![/*])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\[])+\/[dgimsuvy]*/g;
// A trimmed line no mutant of which changes what runs: blank, a comment, an import, a type or interface, a type's member.
const INERT = /^(\/\/|\/?\*|import\b|(export\s+)?(type|interface)\b|(readonly\s+)?[\w$]+\??: [^=(]*;$|$)/;

let kept: { readonly path: string; readonly bytes: Buffer } | undefined;
let running: number | undefined;
let scratch: string | undefined;
// The test files that passed on the unchanged tree in this call.
const sound = new Set<string>();

// The file first: a SIGKILL during a long clear of the scratch folder then leaves the tree whole (AR0804).
process.on("exit", () => {
	if (kept !== undefined) writeFileSync(kept.path, kept.bytes);
	stopGroup(running);
	clear(scratch);
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => process.exit(128 + constants.signals[signal]));

const git = (cwd: string, ...words: string[]) => {
	const run = spawnSync("git", ["-c", "core.hooksPath=/dev/null", "-C", cwd, ...words], { encoding: "utf8" });
	if (run.status !== 0) refuse(`git ${words.join(" ")}: ${run.stderr.trim()}`);
	return run.stdout;
};

function refuse(why: string): never {
	console.error(`mutate: ${why}`);
	process.exit(2);
}

const args = process.argv.slice(2);
const max = args.length === 0 ? 100 : args.length === 2 && args[0] === "--max" && /^[1-9]\d*$/.test(args[1] ?? "") ? Number(args[1]) : refuse("usage: npm run mutate [-- --max <n>]");
const root = git(process.cwd(), "rev-parse", "--show-toplevel").trim();
if (git(root, "status", "--porcelain", "--untracked-files=no") !== "") refuse("refused: the tree has uncommitted changes to tracked files; commit them first");
const base = git(root, "merge-base", "main", "HEAD").trim();
// The branch's own code: no test, declaration or package test helper (a fake, a setup: mutating it tests the tests), and not
// the example config, which package tests check and its root tier never runs (AR0553 review-1).
const files = git(root, "diff", "--name-only", "--diff-filter=d", base, "HEAD", "--", "*.ts").split("\n").filter((file) => file !== "" && !/\.(test|d)\.ts$/.test(file) && !/^packages\/[^/]+\/test\//.test(file) && file !== "arthur.config.example.ts");
const changes = files.map((file) => ({ file, lines: readFileSync(join(root, file), "utf8").split("\n"), hunks: hunks(git(root, "diff", "--unified=0", "--no-color", base, "HEAD", "--", file)) }));
// The newest work first: hunks grouped by the newest commit among their lines (a hunk that only deletes counts as oldest),
// newest group first, so a fix round's new conditions run before the cap (AR0729). Within a group, round-robin, so a capped
// run reaches each of its files and as many of their hunks as it can: each file's first mutant, then each one's second; a
// file's own taken the same way from its hunks, each hunk's revert to the base first, then its lines' in an order their text
// fixes, not top to bottom, so a capped run's share of a new file (one hunk) spreads over all its lines.
const spread = (mutant: Mutant) => createHash("sha1").update(`${mutant.line}\0${mutant.what}`).digest("hex");
// Oldest first, a parent before its child: by the history, not the clock, which can give two commits one second.
const commits = git(root, "rev-list", "--reverse", "--topo-order", `${base}..HEAD`).split("\n");
// Each hunk with its newest line's place in `commits`: -1 for the base's, -Infinity for a hunk that only deletes.
const aged = changes.map(({ file, lines, hunks }) => {
	const ages = Array.from(git(root, "blame", "--porcelain", `${base}..HEAD`, "--", file).matchAll(/^([\da-f]+) \d+ \d+/gm), ([, commit = ""]) => commits.indexOf(commit));
	return { file, lines, hunks: hunks.map((hunk) => ({ ...hunk, age: Math.max(...ages.slice(hunk.at, hunk.at + hunk.size)) })) };
});
const mutants = [...new Set(aged.flatMap(({ hunks }) => hunks.map((hunk) => hunk.age)))].toSorted((a, b) => b - a).flatMap((newest) => interleave(
	aged.map(({ file, lines, hunks }) =>
		interleave(
			hunks.filter((hunk) => hunk.age === newest).map(({ at, size, old }) => [
				...([...lines.slice(at, at + size), ...old].some((line) => !INERT.test(line.trim())) ? [{ file, line: at + 1, what: "hunk reverted to the base", text: [...lines.slice(0, at), ...old, ...lines.slice(at + size)].join("\n") }] : []),
				...lines.slice(at, at + size).flatMap((line, index) => lineMutants(line).map((mutated): Mutant => ({ file, line: at + index + 1, what: `${line.trim()} => ${mutated.trim() || "(deleted)"}`, text: [...lines.slice(0, at + index), mutated, ...lines.slice(at + index + 1)].join("\n") }))).toSorted((a, b) => spread(a).localeCompare(spread(b))),
			]),
		),
	),
));
// The order is the same in every job, so a review's first --max would only repeat the worker's: it takes the next --max, or the
// last --max where fewer are left. The worker's final message names the survivors of the first.
const from = /-review-[0-9a-f]+$/.test(process.env.ARTHUR_JOB ?? "") ? Math.max(0, Math.min(max, mutants.length - max)) : 0;
const run = mutants.slice(from, from + max);
if (from > 0) console.log(`mutate: a review's run, mutants ${from + 1} to ${from + run.length} of ${mutants.length}`);
// A run the deadline cut saves how far it got in the worktree's own Git folder, out of the tree, and the next run on the same
// commit, base and --max goes on from there, its survivors named again, so the summary counts every call (AR0689).
const head = git(root, "rev-parse", "HEAD").trim();
const progress = resolve(root, git(root, "rev-parse", "--git-path", "mutate-resume.json").trim());
const resumed = resume(progress, { head, base, max }, run.length);
const survivors = [...resumed.survivors];
for (const line of survivors) console.log(line);
// The checks extension gives the call 1800 s (AR0569) and omp kills it there, summary and all (AR0599 F1): no mutant starts
// past 1500 s, and one whose tests the deadline cuts (killed answers undefined) is not run, not caught, and left to the next run.
const deadline = Date.now() + 1_500_000;
let tried = resumed.tried;
for (const mutant of run.slice(tried)) {
	const caught = Date.now() < deadline ? await killed(mutant, deadline) : undefined;
	if (caught === undefined) break;
	tried++;
	if (caught) continue;
	const line = `survived: ${mutant.file}:${mutant.line}: ${mutant.what}`;
	survivors.push(line);
	console.log(line);
}
const late = run.length - tried;
const survived = survivors.length;
console.log(`mutate: ${tried} mutants, ${tried - survived} caught, ${survived} survived${late > 0 ? `; ${late} not run (time)` : ""}${mutants.length > max ? `; ${mutants.length - max} not run (--max ${max})` : ""}`);
process.exitCode = survived > 0 ? 1 : 0;
if (late > 0) {
	writeFileSync(`${progress}.tmp`, `${JSON.stringify({ head, base, max, tried, survivors })}\n`);
	renameSync(`${progress}.tmp`, progress);
} else rmSync(progress, { force: true });

// What a run the deadline cut saved at `path`: how many mutants it tried and its `survived:` lines, when it ran on `key`'s
// commit, base and --max and the file holds them in shape (at most `size` tried, no more survivors than tried); else none.
function resume(path: string, key: { readonly head: string; readonly base: string; readonly max: number }, size: number): { readonly tried: number; readonly survivors: readonly string[] } {
	let saved: { readonly head: string; readonly base: string; readonly max: number; readonly tried: number; readonly survivors: readonly string[] } | null | undefined;
	try {
		saved = JSON.parse(readFileSync(path, "utf8"));
	} catch {
		// No file, or no JSON in it: `saved` stays undefined, and the run starts over.
	}
	return saved?.head === key.head &&
		saved.base === key.base &&
		saved.max === key.max &&
		Number.isInteger(saved.tried) &&
		Array.isArray(saved.survivors) &&
		saved.survivors.every((line) => typeof line === "string") &&
		saved.survivors.length <= saved.tried &&
		saved.tried <= size
		? saved
		: { tried: 0, survivors: [] };
}

// The first item of each list, then the second of each, and on until every list is spent; no list is a length of -Infinity, 0.
function interleave<T>(lists: readonly (readonly T[])[]): T[] {
	return Array.from({ length: Math.max(...lists.map((list) => list.length)) }, (_, at) => lists.flatMap((list) => list.slice(at, at + 1))).flat();
}

// The hunks of a `git diff --unified=0`: where each starts in the tip's lines, how many it holds there, and the base's lines.
function hunks(diff: string): { readonly at: number; readonly size: number; readonly old: readonly string[] }[] {
	return diff.split(/^(?=@@ )/m).slice(1).map((hunk) => {
		const [, start = "0", count = "1"] = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(hunk) ?? [];
		const size = Number(count);
		const old = hunk.split("\n").filter((line) => line.startsWith("-")).map((line) => line.slice(1));
		return { at: size === 0 ? Number(start) : Number(start) - 1, size, old };
	});
}

// Each mutant of one line, the code before a `//` comment only: the line deleted when it ends a statement or a list item; one
// `===`/`!==`, `<`/`<=` or `>`/`>=` flipped; a number +-1; `true`/`false`; `.some`/`.every`; one `&&`/`||` operand dropped;
// one array element, regex alternative or character class member dropped. Imports and type declarations have none.
function lineMutants(line: string): string[] {
	if (INERT.test(line.trim())) return [];
	const code = line.replace(/\s+\/\/.*$/, "");
	const out: string[] = [];
	const put = (start: number, end: number, by: string) => out.push(`${code.slice(0, start)}${by}${code.slice(end)}${line.slice(code.length)}`);
	if (/[;,]$/.test(code) && split(code, -1, "", false) !== undefined) out.push("");
	for (const m of code.matchAll(/ (===|!==|<=|>=|<|>) /g)) put(m.index + 1, m.index + 1 + (m[1] ?? "").length, FLIPS[m[1] ?? ""] ?? "");
	for (const m of code.matchAll(/(?<![\w$.])\d+(?![\w.])/g)) for (const step of [1, -1]) put(m.index, m.index + m[0].length, String(Number(m[0]) + step));
	for (const m of code.matchAll(/\b(true|false)\b/g)) put(m.index, m.index + m[0].length, m[0] === "true" ? "false" : "true");
	for (const m of code.matchAll(/\.(some|every)\(/g)) put(m.index, m.index + m[0].length, m[1] === "some" ? ".every(" : ".some(");
	for (const m of code.matchAll(/ (&&|\|\|) /g)) {
		put(m.index, edge(code, m.index + 4, 1), "");
		put(edge(code, m.index - 1, -1), m.index + 4, "");
	}
	for (const m of code.matchAll(ARRAY)) for (const dropped of drops(code, split(code, m.index, ",", false))) out.push(`${dropped}${line.slice(code.length)}`);
	for (const m of code.matchAll(REGEX)) {
		const body = m[0].slice(1, m[0].lastIndexOf("/"));
		const groups = [-1, ...Array.from(body.matchAll(/(?<!\\)\(/g), (group) => group.index)];
		const bodies = [...groups.flatMap((open) => drops(body, split(body, open, "|", true))), ...Array.from(body.matchAll(/(?<!\\)\[\^?((?:\\.|[^\]\\])+)\]/g)).flatMap((klass) => members(body, klass))];
		for (const each of bodies) put(m.index + 1, m.index + 1 + body.length, each);
	}
	return out;
}

// The end of the operand that starts at `from` going right (`step` 1), or the start of the one that ends there going left.
function edge(code: string, from: number, step: 1 | -1): number {
	let [depth, i] = [0, from];
	for (; i >= 0 && i < code.length; i += step) {
		depth += "([{".includes(code[i] ?? "") ? step : ")]}".includes(code[i] ?? "") ? -step : 0;
		STOP.lastIndex = i;
		if (depth < 0 || (depth === 0 && STOP.test(code))) break;
	}
	if (step > 0) return code.slice(0, i).trimEnd().length;
	const start = i < 0 ? 0 : depth < 0 ? i + 1 : STOP.lastIndex;
	return code.length - code.slice(start).trimStart().length;
}

// The parts of the list that opens at `open` (all of `text` when -1) up to its closing bracket, split at `sep` at its depth,
// each as [start, end); undefined when it does not close. In a regex escapes and character classes are skipped and only `(`
// nests, and a group's `?:`, `?=`, `?!`, `?<=`, `?<!` or `?<name>` is no part; in code a string is skipped.
function split(text: string, open: number, sep: string, regex: boolean): [number, number][] | undefined {
	const parts: [number, number][] = [];
	let [depth, start] = [0, open + 1 + (regex && open >= 0 ? (/^\?(?:[:=!]|<[=!]|<\w+>)/.exec(text.slice(open + 1))?.[0].length ?? 0) : 0)];
	for (let i = start; i < text.length; i++) {
		const c = text[i] ?? "";
		if (c === "\\") i++;
		else if (regex && c === "[") i = text.indexOf("]", i + 2);
		else if (!regex && "\"'`".includes(c)) i = text.indexOf(c, i + 1);
		else if ((regex ? "(" : "([{").includes(c)) depth++;
		else if ((regex ? ")" : ")]}").includes(c) && depth-- === 0) return open < 0 ? undefined : [...parts, [start, i]];
		else if (c === sep && depth === 0) {
			parts.push([start, i]);
			start = i + 1;
		}
		if (i < 0) return undefined;
	}
	return open < 0 && depth === 0 ? [...parts, [start, text.length]] : undefined;
}

// `text` without one of its parts each, a separator beside it gone too; nothing when fewer than two parts hold anything.
function drops(text: string, parts: [number, number][] | undefined): string[] {
	const full = (parts ?? []).filter(([start, end]) => text.slice(start, end).trim() !== "");
	if (full.length < 2) return [];
	return full.map(([start, end], k) => (k < full.length - 1 ? `${text.slice(0, start)}${text.slice(full[k + 1]?.[0]).trimStart()}` : `${text.slice(0, full[k - 1]?.[1])}${text.slice(end)}`));
}

// A regex body without one member of its character class `klass` each (a character, an escape or a range).
function members(body: string, klass: RegExpExecArray): string[] {
	const inner = klass[1] ?? "";
	const from = klass.index + klass[0].indexOf(inner);
	const each = Array.from(inner.matchAll(/(?:\\.|[^\\])(?:-(?:\\.|[^\\]))?/g));
	if (each.length < 2) return [];
	return each.map((member) => `${body.slice(0, from + member.index)}${body.slice(from + member.index + member[0].length)}`);
}

// Caught: a tier of tests fails with the mutant written over its file and passes without it (`unchanged`, the file's own bytes
// back by then). Undefined when the run's `end` cut either run first.
async function killed(mutant: Mutant, end: number): Promise<boolean | undefined> {
	const [path, bytes] = [join(root, mutant.file), readFileSync(join(root, mutant.file))];
	let catcher: readonly string[] | undefined;
	kept = { path, bytes };
	writeFileSync(path, mutant.text);
	try {
		for (const tier of tiers(mutant.file)) {
			const failed = await failing(tier, end);
			if (failed === undefined) return undefined;
			if (failed.length === 0) continue;
			catcher = tier;
			break;
		}
	} finally {
		writeFileSync(path, bytes);
		kept = undefined;
	}
	return catcher === undefined ? false : unchanged(catcher, end);
}

// True once each of `tests` passed on the unchanged tree this call, those not run there yet run together as a mutant's are.
// Refused when one fails there, as it then fails on any mutant; undefined when `end` cut the run.
async function unchanged(tests: readonly string[], end: number): Promise<true | undefined> {
	const unrun = tests.filter((test) => !sound.has(test));
	if (unrun.length === 0) return true;
	const failed = await failing(unrun, end);
	if (failed === undefined) return undefined;
	if (failed.length > 0) refuse(`refused: these tests fail without any mutant, so they prove none caught: ${failed.join(", ")}; make them pass under npm run mutate, commit, and run it again`);
	for (const test of unrun) sound.add(test);
	return true;
}

// The test files of `file`'s package (the closest folder up with a package.json; the root's at the top): its same-name test,
// then those that import it by a relative path, then the rest of the package's `test/`; each tier that holds any.
function tiers(file: string): string[][] {
	let pkg = dirname(file);
	while (pkg !== "." && !existsSync(join(root, pkg, "package.json"))) pkg = dirname(pkg);
	const tests = existsSync(join(root, pkg, "test")) ? readdirSync(join(root, pkg, "test"), { recursive: true, encoding: "utf8" }).filter((path) => path.endsWith(".test.ts")).map((path) => join(pkg, "test", path)) : [];
	const same = tests.filter((test) => basename(test) === basename(file).replace(/\.ts$/, ".test.ts"));
	const importers = tests.filter((test) => !same.includes(test) && Array.from(readFileSync(join(root, test), "utf8").matchAll(/(?:\bfrom\s+|\bimport\(\s*)["'](\.\.?\/[^"']+)["']/g), (m) => resolve(root, dirname(test), m[1] ?? "")).includes(resolve(root, file)));
	return [same, importers, tests.filter((test) => !same.includes(test) && !importers.includes(test))].filter((tier) => tier.length > 0);
}

// NODE_OPTIONS without its test reporters and their destinations, so that a run reads mutate's reporter alone: node exits on
// reporters and destinations that do not pair up, as ci.yml's two pairs and mutate's third reporter do. Words are split as node
// splits them, a space outside double quotes ending one; each other word is kept as written. An option name takes `_` for `-`,
// its value after `=` or as the next word.
function unreported(options: string): string {
	const words = options.match(/(?:"(?:\\.|[^"])*"|[^ ])+/g) ?? [];
	const named = words.map((word) => /^--test[-_]reporter(?:[-_]destination)?(=|$)/.exec(word.replaceAll('"', "")));
	return words.filter((_, at) => !named[at] && named[at - 1]?.[1] !== "").join(" ");
}

// The files of `tests` that fail under node --test with the core's test kit, none when the run passes, on Linux through SCOPE,
// in a process group of its own, killed as the run ends; never as the child of a node --test that runs this
// (NODE_TEST_CONTEXT), which would report to it and exit 0. Undefined when it does not finish before `end` (spawn's timeout 0
// would be none, so an `end` passed starts nothing). Its TMPDIR, where the kit makes its folders, goes when it ends: a killed
// run's kit removes none of its own.
function failing(tests: readonly string[], end: number): Promise<readonly string[] | undefined> {
	const left = end - Date.now();
	if (left <= 0) return Promise.resolve(undefined);
	const folder = mkdtempSync(join(tmpdir(), "arthur-mutate-"));
	scratch = folder;
	const env = { ...process.env, NODE_OPTIONS: process.env.NODE_OPTIONS && unreported(process.env.NODE_OPTIONS), NODE_TEST_CONTEXT: undefined, TMPDIR: folder };
	const [command = "", ...args] = [...(process.platform === "linux" ? ["python3", "-I", "-c", SCOPE] : []), process.execPath, "--import", KIT, "--test", `--test-reporter=${REPORTER}`, ...tests];
	const child = spawn(command, args, { cwd: root, env, detached: true, stdio: ["ignore", "pipe", "ignore"], timeout: Math.min(RUN_MS, left), killSignal: "SIGKILL" });
	const { promise, resolve: done, reject } = Promise.withResolvers<readonly string[] | undefined>();
	let said = "";
	child.stdout.setEncoding("utf8").on("data", (text: string) => (said += text));
	running = child.pid;
	child.on("error", reject);
	child.on("exit", (code) => {
		stopGroup(running);
		running = undefined;
		clear(folder);
		if (code === 125) refuse("refused: a test run's Landlock signal scope could not be set (python3 exited 125); run mutate where arthur doctor says core signals: ok");
	});
	// Not on exit, which can come before the reporter's last line is read.
	child.on("close", (code, signal) => {
		if (code === 0) return done([]);
		const passed = new Set(said.split("\n"));
		const failed = tests.filter((test) => !passed.has(resolve(root, test)));
		done(signal === "SIGKILL" && left < RUN_MS ? undefined : failed.length > 0 ? failed : tests);
	});
	return promise;
}

function stopGroup(pid: number | undefined): void {
	try {
		if (pid !== undefined) process.kill(-pid, "SIGKILL");
	} catch {} // ESRCH: no process of the group is left.
}

// A test run's TMPDIR and all in it, its processes killed and its closed folders (a test's chmod 0, 500 or 555 its own cleanup
// never undid) opened first; one that cannot go is named, never thrown, so the next mutant runs and an exit still writes the
// file back (AR0799).
function clear(folder: string | undefined): void {
	if (folder === undefined) return;
	stopLeft(folder);
	spawnSync("chmod", ["-R", "u+rwx", folder], { stdio: "ignore" });
	try {
		rmSync(folder, { recursive: true, force: true });
	} catch (error) {
		console.error(`mutate: ${folder} is left: ${(error as Error).message}`);
	}
}

// SIGKILL to each process that works in `folder` or names it in its arguments: one a test started out of the run's process
// group (a test job's detached wrapper, its agent), which the kit of a SIGKILLed test process never stops (AR0742). The match
// and the kill share one line and the match has no negation, so no one-line or one-operand change makes it signal any other
// process: a mutant of an earlier form, `if (pid === process.pid || !(match)) continue;` without its second operand, killed
// every process of the user. A mutant of it that still would signals only inside its own test run's Landlock domain (AR0821).
function stopLeft(folder: string): void {
	for (const pid of existsSync("/proc") ? readdirSync("/proc").map(Number) : [])
		try {
			if (`${readlinkSync(`/proc/${pid}/cwd`)}/`.startsWith(`${folder}/`) || readFileSync(`/proc/${pid}/cmdline`).includes(folder)) process.kill(pid, "SIGKILL");
		} catch {} // A pid gone, another user's, or none (NaN).
}
