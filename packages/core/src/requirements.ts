import { execFile } from "node:child_process";
import { accessSync, constants } from "node:fs";
import { userInfo } from "node:os";
import { basename, dirname, join, relative, sep } from "node:path";
import { noSandbox } from "./job-sandbox.ts";
import { ownHome } from "./own-home.ts";
import type { Requirement } from "./plugin.ts";

// The core's own requirements for `arthur doctor` (spec/roadmap.md, entry 80): git, Node 24 or newer, the agent binary, a
// writable home and the env file ignored by the Git checkout it lies in (AR0343), each critical; the CPU and memory controllers
// delegated to the user manager (entry 13), the env file outside the config's folder and every project's checkout (AR0339), the
// job sandbox, without which a job fails unless `core.jobs.unsandboxed` is on, its signal scope (Landlock ABI 6; AR0810), and each
// model provider's key omp reads set in Arthur's environment, which a job's launch keeps (job-scope.ts drops only `ARTHUR_` ones;
// AR0439), not critical. docs/commands/doctor.md.

const PROVIDER_KEYS = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "AZURE_OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "XAI_API_KEY", "OPENROUTER_API_KEY", "MISTRAL_API_KEY", "GROQ_API_KEY", "DEEPSEEK_API_KEY", "CEREBRAS_API_KEY", "TOGETHER_API_KEY", "FIREWORKS_API_KEY", "PERPLEXITY_API_KEY", "MOONSHOT_API_KEY", "ZAI_API_KEY", "MINIMAX_API_KEY", "OLLAMA_API_KEY", "LM_STUDIO_API_KEY"];

type Ran = { readonly ok: boolean; readonly stdout: string; readonly said: string };

// One command, cut after 10 s; `said`: why it failed, its first line on stderr, else what ended it.
function ran(command: string, args: readonly string[]): Promise<Ran> {
	const { promise, resolve } = Promise.withResolvers<Ran>();
	execFile(command, args, { encoding: "utf8", timeout: 10_000 }, (error, stdout, stderr) => {
		const why = error?.code === "ENOENT" ? `${command} not found on PATH` : error?.killed ? "no answer within 10 s" : `exit code ${error?.code}`;
		resolve({ ok: error === null, stdout, said: stderr.trim().split("\n")[0] || why });
	});
	return promise;
}

// `core` as the config holds it; `folders`: the config's and each project's checkout; `node`, the version that runs this; `env`, Arthur's environment.
export function coreRequirements({ home, envFile, agent: { command: agent }, jobs: { unsandboxed } }: { readonly home: string; readonly envFile: string; readonly agent: { readonly command: string }; readonly jobs: { readonly unsandboxed: boolean } }, folders: () => readonly string[], node = process.versions.node, env: Readonly<Record<string, string | undefined>> = process.env): Requirement[] {
	const user = userInfo().username;
	let [manager, tracked] = [true, false];
	return [
		{
			name: "git",
			check: async () => {
				const git = await ran("git", ["--version"]);
				return git.ok ? "ok" : `missing: ${git.said}`;
			},
			costs: "no worktree, so no job, and no ticket board",
			fix: "sudo apt-get install -y git (docs/setup.md, step 2)",
			critical: true,
		},
		{
			name: "node",
			check: () => (Number(node.split(".")[0]) >= 24 ? "ok" : `missing: Node ${node} runs arthur; it needs 24 or newer`),
			costs: "Arthur's code may not run",
			fix: "nvm install 24 && nvm alias default 24, then write ~/.config/arthur.env again (docs/setup.md, steps 2 and 8)",
			critical: true,
		},
		{
			name: basename(agent),
			// Found, never run: no model is asked.
			check: async () => ((await ran("sh", ["-c", 'command -v "$0"', agent])).ok ? "ok" : `missing: ${agent} not found on PATH`),
			costs: "no coordinator and no job",
			fix: `install ${agent} on the PATH arthur run has (docs/setup.md, steps 2 and 8)`,
			critical: true,
		},
		{
			name: "home",
			check: () => {
				try {
					ownHome(home);
					accessSync(home, constants.W_OK);
					return "ok";
				} catch (error) {
					return `missing: ${home} is not writable (${(error as NodeJS.ErrnoException).code ?? String(error)})`;
				}
			},
			costs: "nothing is kept: no job record, no event log, no plugin's state",
			fix: `sudo chown -R ${user} ${home}, or set core.home in arthur.config.ts to a folder ${user} can write`,
			critical: true,
		},
		{
			name: "controllers",
			check: async () => {
				const environment = await ran("systemctl", ["--user", "show-environment"]);
				manager = environment.ok;
				if (!manager) return `missing: no systemd user manager, so no job scope and no user service (${environment.said})`;
				const shown = await ran("systemctl", ["show", `user@${process.getuid?.()}.service`, "-p", "DelegateControllers", "--value"]);
				if (!shown.ok) return `missing: systemctl show user@${process.getuid?.()}.service: ${shown.said}`;
				const delegated = shown.stdout.trim().split(/\s+/);
				return ["cpu", "memory"].every((name) => delegated.includes(name)) ? "ok" : `missing: the user manager has the controllers "${shown.stdout.trim()}", not cpu and memory`;
			},
			costs: "jobs run without the joint limit of core.jobs.cpu and core.jobs.memory, and what a job leaves behind is not killed at its end",
			// The fix of this run's reason.
			get fix() {
				return manager ? "delegate them (docs/setup.md, step 10), then reboot" : `sudo loginctl enable-linger ${user}; none on macOS or in a container, where jobs run bare`;
			},
		},
		{
			// Where an agent works, a recursive search (`grep -r KEY .`) reaches the file, whose name the env guard never sees then.
			name: "env",
			check: () => {
				const inside = folders().find((folder) => relative(folder, envFile).split(sep)[0] !== "..");
				return inside === undefined ? "ok" : `missing: the env file ${envFile} lies inside ${inside}`;
			},
			costs: "a recursive search the coordinator or a job runs there prints its values into the agent's transcript, which the model provider keeps",
			fix: "move it to ~/.config/arthur/.env and remove core.envFile from arthur.config.ts (docs/setup.md, step 6)",
		},
		{
			// A commit of the checkout (`git add -A`, the coordinator's in the config's folder) takes in a file Git does not ignore; one it tracks no .gitignore line ignores. Each fix runs as pasted (AR0531): a folder or name is one shell `word`, the .gitignore line escapes its own syntax (`\`, `[`, a leading `#` or `!`, a trailing space).
			name: "env ignored",
			check: async () => {
				const [folder, name] = [dirname(envFile), basename(envFile)];
				const checkout = await ran("git", ["-C", folder, "rev-parse", "--show-toplevel"]);
				if (!checkout.ok || (await ran("git", ["-C", folder, "check-ignore", "-q", "--", name])).ok) return "ok";
				tracked = (await ran("git", ["-C", folder, "ls-files", "--error-unmatch", "--", name])).ok;
				return `missing: the env file ${envFile} ${tracked ? "is tracked by" : "lies in"} the Git checkout ${checkout.stdout.trim()}, ${tracked ? "so no .gitignore line ignores it, and every commit that holds it keeps its values" : "which does not ignore it"}`;
			},
			costs: "a commit there takes its values into the repository, and a push sends them to every clone",
			get fix() { const word = (text: string) => `'${text.replaceAll("'", "'\\''")}'`; return tracked ? `git -C ${word(dirname(envFile))} rm --cached -- ${word(basename(envFile))}, commit, and rotate every value it held: the history keeps them` : `printf '\\n%s\\n' ${word(basename(envFile).replace(/[\\[]|^[#!]| $/g, "\\$&"))} >> ${word(join(dirname(envFile), ".gitignore"))}, or move it to ~/.config/arthur/.env and remove core.envFile from arthur.config.ts (docs/setup.md, step 6)`; },
			critical: true,
		},
		{
			name: "sandbox",
			check: () => { const why = noSandbox([], "sh"); return why === undefined ? "ok" : unsandboxed ? `ok (no sandbox: ${why}; core.jobs.unsandboxed is on, so a job writes wherever ${user} can)` : `missing: no sandbox: ${why}`; },
			costs: "every job fails at its start, failed: no sandbox",
			fix: "run Arthur on Linux 5.13 or later with python3 (docs/deploy.md), or set core.jobs.unsandboxed: true in arthur.config.ts to run jobs without one, with the writes of your user",
		},
		{
			// Where the sandbox does not stand, its own line says what a job runs with.
			name: "signals",
			check: async () => {
				if (noSandbox([], "sh") !== undefined) return "ok (no sandbox here, as core sandbox says)";
				const abi = Number((await ran("python3", ["-I", "-c", "from ctypes import CDLL, c_long as n; print(CDLL(None).syscall(n(444), n(0), n(0), n(1)))"])).stdout);
				return abi >= 6 ? "ok" : `missing: Landlock ABI ${abi} has no signal scoping (Linux 6.12), so a job's process can signal every process of ${user}`;
			},
			costs: "a process of a job (its agent's command, a test, a mutant) can kill arthur run, the coordinator and every other job",
			fix: "on Ubuntu 24.04: sudo apt install linux-generic-hwe-24.04, then reboot (docs/setup.md, step 10)",
		},
		// Named, never its value.
		...PROVIDER_KEYS.filter((key) => (env[key] ?? "") !== "").map((key) => ({
			name: `provider key ${key}`,
			check: () => `missing: ${key} is set in Arthur's environment, which every job and each of its tool calls inherits`,
			costs: "a program a job runs, or text from outside that steers it, can read the key and send it anywhere",
			fix: `unset ${key} where arthur run starts; log omp in with its own login instead (omp login, kept in ~/.omp), or give a job its key through the models plugin's prepare (keyEnv, packages/models/docs/models.md)`,
		})),
	];
}
