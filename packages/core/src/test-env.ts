import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { enableCompileCache } from "node:module";
import { constants, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

// The test kit's environment, set before the rest of the kit loads: every `ARTHUR_`, tmux session and `GIT_NO_REPLACE_OBJECTS` variable is cleared, and the kit's `root`, a new folder `arthur-test-<pid>-XXXXXX` in `tmpdir()`, holds tmux's default socket, `XDG_CONFIG_HOME` (the env file's default place), `HOME`, `TMPDIR` and
// `GIT_CONFIG_GLOBAL`, a git identity of its own with `maintenance.auto` off (no `git maintenance` process after a commit, AR0725), so no test reads or writes the real ones. SIGTERM, SIGINT and SIGHUP end the process through its exit cleanup (code 128 + the signal's number) unless another handler takes the signal.
// First goes the root of each run in `tmpdir()` whose process is gone, a SIGKILL's leftover no exit cleanup removed (AR0799). Each process that loads the kit does this
// (node --test's runner loads none, each test file's process does): a root is renamed to this process's pid first, so of several at once one takes it, and a remover killed midway leaves it to the next.
for (const key of Object.keys(process.env)) if (/^(ARTHUR_|TMUX$|TMUX_PANE$|GIT_NO_REPLACE_OBJECTS$)/.test(key)) delete process.env[key];
for (const name of readdirSync(tmpdir())) {
	const [, pid, suffix] = /^arthur-test-(\d+)-([A-Za-z0-9]{6})$/.exec(name) ?? [];
	if (pid === undefined || alive(Number(pid))) continue;
	const taken = join(tmpdir(), `arthur-test-${process.pid}-${suffix}`);
	try {
		renameSync(join(tmpdir(), name), taken);
		remove(taken);
	} catch (error) {
		// ENOENT: another process took it first.
		if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error(`test kit: kept ${join(tmpdir(), name)}: ${(error as Error).message}`);
	}
}
export const root = mkdtempSync(join(tmpdir(), `arthur-test-${process.pid}-`));
for (const folder of ["home", "tmp"]) mkdirSync(join(root, folder));
writeFileSync(join(root, "gitconfig"), "[user]\n\tname = test\n\temail = test@example.com\n[maintenance]\n\tauto = false\n");
Object.assign(process.env, { TMUX_TMPDIR: root, XDG_CONFIG_HOME: root, HOME: join(root, "home"), TMPDIR: join(root, "tmp"), GIT_CONFIG_GLOBAL: join(root, "gitconfig") });
for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const) process.on(signal, () => process.listenerCount(signal) === 1 && process.exit(128 + constants.signals[signal]));
// Node's compile cache (AR0721), for this process from here on and, from its start, each Node process that inherits the environment: one folder, the checkout's
// own (gitignored with `node_modules/`) or the one `NODE_COMPILE_CACHE` names, made absolute for a child in another folder; one Node cannot write turns it off.
process.env.NODE_COMPILE_CACHE = resolve(process.env.NODE_COMPILE_CACHE || join(import.meta.dirname, "../../../node_modules/.cache/arthur-test-compile"));
enableCompileCache(process.env.NODE_COMPILE_CACHE);

// A new empty folder of the kit's, in its TMPDIR, where a job's sandbox lets it write as in the system's, e.g. a test's home folder instead of a live `.arthur/`.
export function temporaryFolder(): string {
	return mkdtempSync(join(root, "tmp", "folder-"));
}

// A test's own Git repository at `path`, made with its parents (a new folder unless given): branch `main`, its one commit "first" holding `files`, text by path; for null no commit, as `git init` leaves it;
// then each Git call of `setup`. It is a copy, which starts no process, of a template this process makes once for each `files` and `setup` (AR0890): two copies of one hold the same commit, hash included.
const templates = new Map<string, string>();
export function gitRepository(files: Readonly<Record<string, string>> | null = {}, path = temporaryFolder(), setup: readonly (readonly string[])[] = []): string {
	const key = JSON.stringify([files, setup]);
	const template = templates.get(key) ?? temporaryFolder();
	if (!templates.has(key)) {
		const git = (...args: readonly string[]) => execFileSync("git", ["-C", template, "-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args]);
		git("init", "--quiet", "--initial-branch=main");
		for (const [file, text] of Object.entries(files ?? {})) {
			mkdirSync(dirname(join(template, file)), { recursive: true });
			writeFileSync(join(template, file), text);
		}
		if (files !== null) git("add", "--all"), git("commit", "--quiet", "--allow-empty", "-m", "first");
		for (const args of setup) git(...args);
		templates.set(key, template);
	}
	cpSync(template, path, { recursive: true });
	return path;
}

// Whether process `pid` runs: another user's, which this one may not signal, does too.
function alive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

// `path` and all in it removed, a link never followed; when that fails, each folder a test closed (chmod 0, 500 or 555) and
// never opened again is opened for its owner, and the removal is tried once more. No file's mode changes: a hard link's is its file's.
export function remove(path: string): void {
	const all = { recursive: true };
	try {
		rmSync(path, all);
	} catch {
		reopen(path);
		rmSync(path, all);
	}
}

// `folder`, a folder, and each folder in it made rwx for its owner, top down; a link, a file or one that cannot be changed is left as it is.
function reopen(folder: string): void {
	try {
		chmodSync(folder, 0o700);
		for (const entry of readdirSync(folder, { withFileTypes: true })) if (entry.isDirectory()) reopen(join(folder, entry.name));
	} catch {}
}
