import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { real, sshFolders } from "./job-place.ts";
import type { Job } from "./jobs.ts";

// The sandbox a job's agent runs in (AR0376): what it may write, and the command that starts it there; docs/commands/spawn.md,
// "The sandbox". The worktree guard (worktree-guard.ts) keeps honest mistakes apart; this is the bound for what it cannot read.

// Run by `python3 -I -c` (isolated: no module from the worktree, no PYTHON variable) with the writable paths, `--`, the hidden
// paths, `--`, then the agent's command line: a Landlock ruleset (Linux 5.13 on) under which the agent and every process it
// starts write only beneath the writable paths (a missing one is skipped; a file takes only its own writes) and, when a path is
// hidden, read every file but it: Landlock only grants, so each folder from `/` to its real path grants reads on every entry but
// the next part (a symlink, an entry that does not open, a part made later and a folder at or beneath a hidden path get none),
// and a hidden path written `+<path>` is one shown, read beneath a hidden folder (not through a symlink as its last part),
// a seccomp filter that refuses io_uring (whose sockets seccomp does not see) and a new Unix socket but a datagram one (omp's
// session lock), so no local daemon runs a command outside it, `no_new_privs`, and on Landlock ABI 6 (Linux 6.12) on a signal scope
// (AR0810): its processes signal none outside it, `arthur run`, the coordinator, another job; then it execs the agent. Its refusal ends stderr.
const SCRIPT = `import ctypes, os, platform, stat, struct, sys
libc = ctypes.CDLL(None, use_errno=True)
libc.syscall.restype = libc.prctl.restype = ctypes.c_long
wide = lambda *args: [ctypes.c_long(arg) if isinstance(arg, int) else arg for arg in args]
def fail(what): sys.exit(f"{what}: {os.strerror(ctypes.get_errno())}")
cut = sys.argv.index("--")
end = sys.argv.index("--", cut + 1)
paths, hidden, argv = sys.argv[1:cut], sys.argv[cut + 1:end], sys.argv[end + 1:]
abi = libc.syscall(*wide(444, 0, 0, 1))
if abi < 1: fail("Landlock")
files = 1 << 1 | (1 << 14 if abi >= 3 else 0)
dirs = files | sum(1 << bit for bit in range(4, 13)) | (1 << 13 if abi >= 2 else 0)
attr = ctypes.create_string_buffer(struct.pack("=QQQ", dirs | (1 << 2 if hidden else 0), 0, 2 if abi >= 6 else 0))
ruleset = libc.syscall(*wide(444, attr, 24, 0))
if ruleset < 0: fail("Landlock")
rule = ctypes.create_string_buffer(12)
grant = lambda fd, mask: struct.pack_into("=Qi", rule, 0, mask, fd) or libc.syscall(*wide(445, ruleset, 1, rule, 0))
for path in paths:
	try: fd = os.open(path, os.O_PATH | os.O_CLOEXEC)
	except FileNotFoundError: continue
	if grant(fd, dirs if stat.S_ISDIR(os.fstat(fd).st_mode) else files) < 0: fail(f"Landlock: {path}")
	os.close(fd)
shown = [path[1:] for path in hidden if path.startswith("+")]
walk, reals = {}, [os.path.realpath(path) for path in hidden if not path.startswith("+")]
for parts in (real.split("/") for real in reals):
	for at in range(1, len(parts)): walk.setdefault("/".join(parts[:at]) or "/", set()).add(parts[at])
for folder, skip in walk.items():
	if any(folder == real or folder.startswith(real.rstrip("/") + "/") for real in reals): continue
	try: shown += [entry.path for entry in os.scandir(folder) if entry.name not in skip and not entry.is_symlink()]
	except OSError: continue
for path in shown:
	try: fd = os.open(path, os.O_PATH | os.O_NOFOLLOW | os.O_CLOEXEC)
	except OSError: continue
	grant(fd, 1 << 2)
	os.close(fd)
arch, socket = {"x86_64": (0xC000003E, 41), "aarch64": (0xC00000B7, 198)}.get(platform.machine(), (0, 0))
if arch == 0: sys.exit(f"seccomp: no filter for {platform.machine()}")
program = [(0x20, 0, 0, 4), (0x15, 0, 10, arch), (0x20, 0, 0, 0), (0x35, 8, 0, 0x40000000), (0x15, 7, 0, 425), (0x15, 0, 5, socket), (0x20, 0, 0, 16), (0x15, 0, 3, 1), (0x20, 0, 0, 24), (0x54, 0, 0, 0xF), (0x15, 0, 1, 2), (6, 0, 0, 0x7FFF0000), (6, 0, 0, 0x50000 | 13)]
code = ctypes.create_string_buffer(b"".join(struct.pack("=HBBI", *op) for op in program))
fprog = ctypes.create_string_buffer(struct.pack("=HxxxxxxQ", len(program), ctypes.addressof(code)))
if libc.prctl(*wide(38, 1, 0, 0, 0)) != 0: fail("no_new_privs")
if libc.syscall(*wide(446, ruleset, 0)) < 0: fail("Landlock")
if libc.prctl(*wide(22, 2, ctypes.addressof(fprog), 0, 0)) != 0: fail("seccomp")
try: os.execvp(argv[0], argv)
except OSError as error: sys.exit(f"{argv[0]}: {error.strerror}")
`;

// Where the agent of the job whose record is `record` may write: its worktree and record, the Git folders a commit on its branch
// writes (`worktrees/<id>` and the objects, refs and logs of the repository of its `root`, never found from the worktree's `.git`,
// which the agent writes; not its config or hooks), the temporary folder, `/dev` (`/dev/null`, a terminal), omp's own state (`~/.omp`,
// its sessions and logins), and for each extension a plugin registered (`extensions`, the record's, paths from the core's `src/`)
// `<home>/<its package's folder>/<id>`, made here, where it records what the agent did. `job` is the wrapper's, never the record's (AR0597).
export function writable(record: string, job: Pick<Job, "root" | "worktree">, extensions: string): string[] {
	const common = gitCommon(job.root);
	const repository = common === "" ? [] : [join(common, "worktrees", basename(record)), ...["objects", "refs", "logs"].map((name) => join(common, name))];
	const home = dirname(dirname(record));
	const plugins = extensions.split("\n").filter(Boolean).map((path) => join(home, basename(dirname(dirname(resolve(import.meta.dirname, path)))), basename(record)));
	for (const folder of plugins) mkdirSync(folder, { recursive: true });
	return [job.worktree, record, ...repository, tmpdir(), "/dev", join(homedir(), ".omp"), ...plugins];
}

// Why `job`, as the record its job writes names it, is not its spawn's place (AR0597), undefined when it is: `root`, its project's checkout
// now, `.arthur-worktrees/<id>` beside it, which Git added to that repository (`worktrees/<id>`, only `git worktree add` makes; a job writes its own).
export function misplaced(id: string, job: Pick<Job, "project" | "root" | "worktree">, root: string): string | undefined {
	const [worktree, common] = [join(dirname(root), ".arthur-worktrees", id), gitCommon(root)];
	if (job.root !== root || job.worktree !== worktree) return `its record names the checkout ${job.root} and the worktree ${job.worktree}, where a job of ${job.project} has ${root} and ${worktree}`;
	return common !== "" && existsSync(join(common, "worktrees", id)) ? undefined : `Git added no worktree ${id} to the repository of ${root}`;
}

// Why a prune may touch none of `job`, as its record names it (AR0610), undefined when it may: a branch but none or `arthur/<id>`, a checkout but `root`, and,
// its worktree not on another machine (`there`), a place `misplaced` refuses, but the spawn's worktree gone, which Git lists no more.
export function unpruned(id: string, job: { readonly [key in "project" | "root" | "worktree" | "branch"]: string }, root: string, there: boolean): string | undefined {
	if (job.branch !== "" && job.branch !== `arthur/${id}`) return `its record names the branch ${job.branch}, where the spawn made arthur/${id} or none`;
	if (job.root !== root) return `its record names the checkout ${job.root}, where a job of ${job.project} has ${root}`;
	return there || (!existsSync(job.worktree) && job.worktree === join(dirname(root), ".arthur-worktrees", id)) ? undefined : misplaced(id, job, root);
}

// What the agent of the job whose record is `record` may not read: the env file `guarded` names and `unread` (AR0508, AR0513), from no record (AR0512). Then
// (AR0593), of the projects the projects plugin keeps in `<home>/projects/checkouts` and `folders`, which no job writes, `<name> <path>` a line: each other
// project's checkout and folder, and every project's `.arthur-worktrees`, whole (one made later too); but `+<path>`, shown, the job's own worktree. Then
// (AR0590) its home, whole: the event log, the coordinator's files, every plugin's folder, every record and any entry made later; but shown the job's own
// record, each other record there now that names its project, the projects plugin's folder, read anew when a list is renamed over, its folder of each extension
// the record's `extensions` names, as in `writable` (AR0687), and, once made, its docker script folder `docker/jobs/<id>` (AR-D597). Never a path that is or
// holds the job's root, Git folder, install or config, nor, but the worktrees' folder and the home, its worktree or record. `job` is the wrapper's (AR0597).
export function hidden(record: string, { project, root, worktree }: Pick<Job, "project" | "root" | "worktree">, guarded: string): string[] {
	const read = (file: string) => (existsSync(file) ? readFileSync(file, "utf8") : "");
	const [jobs, home] = [dirname(record), dirname(dirname(record))];
	const listed = (name: string) => read(join(home, "projects", name)).split("\n").flatMap((line) => (/^\S+ \//.test(line) ? [[line.slice(0, line.indexOf(" ")), line.slice(line.indexOf(" ") + 1)]] : []));
	const checkouts = listed("checkouts");
	const others = [...checkouts, ...listed("folders")].flatMap(([name = "", path = ""]) => (name === project ? [] : [path]));
	const parents = [...new Set(checkouts.map(([, path = ""]) => real(join(dirname(path), ".arthur-worktrees"))))].filter((folder) => existsSync(folder));
	const installed = guarded.split("\n").filter((line) => /^(install|config) \//.test(line)).map((line) => line.slice(line.indexOf(" ") + 1));
	const kept = [root, gitCommon(root), ...installed].filter((path) => path !== "").map((path) => real(path));
	const own = [record, worktree].filter((path) => path !== "").map((path) => real(path));
	const holds = (path: string, places: readonly string[]) => places.some((place) => place === path || place.startsWith(`${path}${sep}`));
	const unkept = [...new Set(others.map((path) => real(path)))].filter((path) => !holds(path, [...kept, ...own]));
	const records = readdirSync(jobs).filter((id) => id === basename(record) || (project !== "" && read(join(jobs, id, "project")).trim() === project));
	const shown = [...records.map((id) => join(jobs, id)), join(home, "projects"), ...[join(home, "docker", "jobs", basename(record))].filter(existsSync), ...read(join(record, "extensions")).split("\n").filter(Boolean).map((path) => join(home, basename(resolve(import.meta.dirname, path, "../..")), basename(record)))];
	const env = guarded.split("\n").filter((line) => line.startsWith("env /")).map((line) => line.slice(4));
	return [...env, ...unread(), ...unkept, ...parents.filter((folder) => !holds(folder, [...kept, real(record)])), ...(worktree === "" ? [] : [`+${worktree}`]), ...(holds(real(home), kept) ? [] : [real(home), ...shown.map((path) => `+${path}`)])];
}

// Each `sshFolders` (AR0508) and, in its home, Git's and `gh`'s credentials (AR0513): `.git-credentials`, `.config/git/credentials` and `.config/gh`; then
// `$XDG_CONFIG_HOME/git/credentials` and `/gh` and `$GH_CONFIG_DIR`, which Git and `gh` read instead where set; each whether it exists or not, if absolute.
const unread = ({ XDG_CONFIG_HOME: xdg = "", GH_CONFIG_DIR: gh = "" } = process.env): string[] =>
	[...new Set([...sshFolders(), ...sshFolders().map(dirname).flatMap((home) => [join(home, ".git-credentials"), join(home, ".config", "git", "credentials"), join(home, ".config", "gh")]), join(xdg, "git", "credentials"), join(xdg, "gh"), gh])].filter(isAbsolute);

// The Git folder of the repository `checkout` is in, absolute; "" for none given or a folder Git does not know (`-C ""` is the working folder).
function gitCommon(checkout: string): string {
	const git = checkout === "" ? undefined : spawnSync("git", ["-C", checkout, "rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" });
	return git?.status === 0 ? git.stdout.trim() : "";
}

// The sandbox over `paths`, reading every file but `hidden`, for `agent`, `who` in the log's line (`note`): a function from its
// arguments to the command and arguments that start it there. On a host where it cannot be set up it throws `no sandbox: <why>;
// set core.jobs.unsandboxed: true ...` (`noSandbox`), unless `unsandboxed` (that option; a plugin's steps) lets it start the
// agent's own, the log told why; so does an agent the sandbox's shell does not find, which then fails to start as it would bare.
export function sandboxed(paths: readonly string[], hidden: readonly string[], agent: string, note: (line: string) => void, who = "the agent", unsandboxed = false): (argv: readonly string[]) => [string, string[]] {
	const why = noSandbox(paths, agent);
	if (why !== undefined && !unsandboxed && why !== `the agent ${agent} is not there`) throw new Error(`no sandbox: ${why}; set core.jobs.unsandboxed: true in arthur.config.ts to run ${who} with the writes of Arthur's user`);
	const reads = hidden.length === 0 ? "" : `, reads every file but ${hidden.map((path) => (path.startsWith("+") ? `(shown: ${path.slice(1)})` : path)).join(", ")}`;
	note(why === undefined ? `sandbox: ${who} writes only in ${paths.join(", ")}${reads}, and opens no Unix socket but a datagram one` : `no sandbox: ${why}; ${who} writes wherever Arthur's user can`);
	return (argv) => (why === undefined ? ["python3", ["-I", "-c", SCRIPT, ...paths, "--", ...hidden, "--", agent, ...argv]] : [agent, [...argv]]);
}

// Why the sandbox over `paths` cannot start `agent` here, undefined where it can; the probe hides nothing, as the walk of a crowded folder above a hidden path costs; the agent is missing only where the probe's own shell says so, never on a bare 127, which a broken python3 shim exits too (AR0591).
export function noSandbox(paths: readonly string[], agent: string): string | undefined {
	const probe = process.platform === "linux" ? spawnSync("python3", ["-I", "-c", SCRIPT, ...paths, "--", "--", "/bin/sh", "-c", 'command -v "$1" || { echo missing; exit 127; }', "sh", agent], { encoding: "utf8" }) : undefined;
	return probe === undefined ? `${process.platform} has no Landlock`
		: probe.error !== undefined ? `python3: ${probe.error.message}`
		: probe.status === 0 ? undefined
		: probe.status === 127 && probe.stdout === "missing\n" ? `the agent ${agent} is not there`
		: probe.stderr.trim().split("\n").at(-1) || `python3 exited ${probe.status ?? probe.signal}`;
}

// `env`'s arguments that run `sh -c <command>` with Git's signing off (`unsigned`) and the package managers' caches in `folder`, a
// cache of its own (AR0454): npm's and bun's (`agentCaches`), pnpm's and uv's (`XDG_CACHE_HOME`), pnpm's store (`$PNPM_HOME/store`)
// and composer's, never the shared ones, where branch code would leave what a later process outside any sandbox runs (`~/.npm/_npx`).
export const cached = (folder: string, command: string): string[] => [...Object.entries({ ...agentCaches(folder), XDG_CACHE_HOME: folder, PNPM_HOME: join(folder, "pnpm-home"), COMPOSER_CACHE_DIR: join(folder, "composer"), ...unsigned(process.env) }).map(([name, value]) => `${name}=${value}`), "sh", "-c", command];
// Of those, the agent's own too (AR0456, AR0755): bun, shut out of its cache, ends `unable to write files to tempdir: EACCES`, wherever its tempdir is.
export const agentCaches = (folder: string): Record<string, string> => ({ npm_config_cache: join(folder, "npm"), BUN_INSTALL_CACHE_DIR: join(folder, "bun") });
// Git's commit and tag signing off (AR0516), after the config entries `env` gives Git, which stay: a job's agent, its install and a merge step read no key in `~/.ssh` (AR0508), so they commit unsigned; Arthur's merge commit, made outside, stays signed.
export const unsigned = (env: NodeJS.ProcessEnv, given = Number.parseInt(env.GIT_CONFIG_COUNT ?? "", 10) || 0): Record<string, string> => ({ GIT_CONFIG_COUNT: `${given + 2}`, [`GIT_CONFIG_KEY_${given}`]: "commit.gpgSign", [`GIT_CONFIG_VALUE_${given}`]: "false", [`GIT_CONFIG_KEY_${given + 1}`]: "tag.gpgSign", [`GIT_CONFIG_VALUE_${given + 1}`]: "false" });

// The sandbox of branch code a plugin runs outside a job (`Host.sandbox`, delivery's checks on main): `sh -c <command>` writing only in the checkout `folder`
// as `checkout` says, the cache folder `cache` (made here), which its caches use, the temporary folder and `/dev`, reading every file but the env file
// `arthur.envFile` and `unread`; `note` is told only where it cannot be set up, once, and each command then runs bare, its caches in `cache` all the same.
// On Linux, Playwright's browsers are read where its default in Arthur's environment puts them, unless that names its own (AR0632).
export function stepSandbox(folder: string, cache: string, arthur: { readonly envFile: string; readonly home: string; readonly config: string }, note: (line: string) => void): (command: string) => [string, string[]] {
	mkdirSync(cache, { recursive: true });
	const paths = [...checkout(folder, [arthur.home, arthur.config, arthur.envFile]), cache, tmpdir(), "/dev"];
	const start = sandboxed(paths, [arthur.envFile, ...unread()], "env", (line) => void (line.startsWith("no sandbox: ") && note(line)), "each step", true);
	const browsers = `PLAYWRIGHT_BROWSERS_PATH=${resolve(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "ms-playwright")}`;
	return (command) => start([...(process.platform === "linux" && !process.env.PLAYWRIGHT_BROWSERS_PATH ? [browsers] : []), ...cached(cache, command)]);
}

// What a step may write of the checkout `folder` (AR0457): of its Git folder only the objects, refs, logs and index, never its
// config, hooks or info, where a step would plant what the owner's next git call runs outside any sandbox; of the rest each entry
// but the Git folder and the `kept` paths inside it (Arthur's home, config and env file), and in each folder on the way to one,
// each entry but the next part. So `folder` itself and those folders take no new entry; a symlink is none (the sandbox would grant its target).
function checkout(folder: string, kept: readonly string[]): string[] {
	const git = spawnSync("git", ["-C", folder, "rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"], { encoding: "utf8" });
	const [own = "", common = ""] = git.status === 0 ? git.stdout.trim().split("\n") : [];
	const repository = common === "" ? [] : [...["objects", "refs", "logs"].map((name) => join(common, name)), join(own, "index")];
	const real = (path: string): string => (existsSync(path) || dirname(path) === path ? realpathSync(path) : join(real(dirname(path)), basename(path)));
	const top = real(folder);
	const parts = [join(folder, ".git"), own, common, ...kept].filter(Boolean).map((path) => relative(top, real(path)));
	if (parts.includes("")) return repository;
	const walk = new Map<string, Set<string>>([[top, new Set()]]);
	for (const names of parts.filter((path) => path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path)).map((path) => path.split(sep))) {
		for (const [at, name] of names.entries()) {
			const above = join(top, ...names.slice(0, at));
			walk.set(above, (walk.get(above) ?? new Set()).add(name));
		}
	}
	const entries = [...walk].flatMap(([path, skip]) => (existsSync(path) ? readdirSync(path, { withFileTypes: true }) : []).filter((entry) => !skip.has(entry.name) && !entry.isSymbolicLink()).map((entry) => join(path, entry.name)));
	return [...entries, ...repository];
}
