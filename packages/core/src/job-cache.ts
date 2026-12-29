import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

// `command`, a job's install, after a run of this file in the same shell, so in the job's sandbox (AR0830): it copies the packages the
// lockfile names from the user's shared caches, which no job may write, into the job's own (`cached`, job-sandbox.ts), so the install
// downloads only what is missing. Never hardlinks, through which a job would change the shared files. The wrapper removes the job's own.
export function filled(command: string): string {
	const shared = [process.env.BUN_INSTALL_CACHE_DIR || join(homedir(), ".bun", "install", "cache"), process.env.npm_config_cache || join(homedir(), ".npm")];
	return `${[process.execPath, import.meta.filename, ...shared].map((word) => `'${word.replaceAll("'", "'\\''")}'`).join(" ")}\n${command}`;
}

export function fill(worktree: string, shared: { readonly bun: string; readonly npm: string }, own: typeof shared): void {
	const read = (name: string) => (existsSync(join(worktree, name)) ? readFileSync(join(worktree, name), "utf8") : "");
	const wanted = new Set(Array.from(read("bun.lock").matchAll(/\["([^"]+)"/g), ([, spec = ""]) => build(spec)));
	const names = (path: string) => (existsSync(join(shared.bun, path)) ? readdirSync(join(shared.bun, path)) : []);
	for (const name of names("").flatMap((name) => (name.startsWith("@") ? names(name).map((scoped) => `${name}/${scoped}`) : [name]))) {
		const spec = /^(.+)@@@\d+$/.exec(name)?.[1];
		if (spec !== undefined && wanted.has(build(spec))) take(join(shared.bun, name), join(own.bun, name));
	}
	// 27 characters are the shortest hash, sha1's: a shorter one would name a folder of the cache, not a file.
	for (const [, kind = "", hash = ""] of read("package-lock.json").matchAll(/\b(sha\d+)-([\w+/]{27,})/g)) {
		const hex = Buffer.from(hash, "base64").toString("hex");
		const path = join("_cacache", "content-v2", kind, hex.slice(0, 2), hex.slice(2, 4), hex.slice(4));
		if (existsSync(join(shared.npm, path))) take(join(shared.npm, path), join(own.npm, path));
	}
}

// `<name>@<version>`, a prerelease's or a build's tag cut to `-`: Bun's folder holds a hash in its place, so every one of that version fits.
const build = (spec: string): string => spec.replace(/(@[\d.]+)[-+][^@]*$/, "$1-");

// Copied under another name, then renamed, so a half copy never passes for a package.
function take(source: string, target: string): void {
	if (existsSync(target)) return;
	mkdirSync(dirname(target), { recursive: true });
	copy(source, `${target}.half`);
	renameSync(`${target}.half`, target);
}

// Folders and plain files, each a reflink where the filesystem has one; no symlink, which could lead back into the shared cache.
function copy(source: string, target: string): void {
	const kind = lstatSync(source);
	if (!kind.isDirectory()) return kind.isFile() ? copyFileSync(source, target, constants.COPYFILE_FICLONE) : undefined;
	mkdirSync(target, { recursive: true });
	for (const name of readdirSync(source)) copy(join(source, name), join(target, name));
}

if (import.meta.main) {
	const [bun = "", npm = ""] = process.argv.slice(2);
	try { fill(process.cwd(), { bun, npm }, { bun: process.env.BUN_INSTALL_CACHE_DIR ?? "", npm: process.env.npm_config_cache ?? "" }); } catch (error) {
		console.log(`install cache: not all copied from the shared one, the install downloads the rest: ${(error as Error).message}`);
	}
}
