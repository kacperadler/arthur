import { dirname, join, resolve } from "node:path";
import { holds } from "@arthur/core/lock";
import type { OptionTable, Tool } from "@arthur/core/option-table";
import type { OptionProblem, Options, Plugin } from "@arthur/core/plugin";
import { serve } from "./mcp-server.ts";
import { readTools } from "./read-tools.ts";
import { inT3Thread } from "./t3-thread.ts";

// The t3code plugin (spec/roadmap.md, entry 137): `arthur mcp`, the MCP server a T3 Code thread reads Arthur's state from; the
// actor `t3code`; and, in a process started from T3 Code, the refusal of every command a job may not run. docs/t3code.md.

// Its options file too (`./options`), which `arthur setup` reads: what it is in one line, the tools it runs, its options.
export const summary = "t3code: arthur mcp, an MCP server over stdio that lets a T3 Code thread read the board, tickets, jobs and open decisions";

export const tools: readonly Tool[] = [];

export const table: OptionTable = {};

const USAGE = "usage: arthur mcp [--from <folder>] [--project <name>]";
const REFUSAL = "refused in a process started from T3 Code: it runs only the commands a job may run, and arthur mcp; run it in a terminal outside T3 Code, or ask the coordinator";

export function checkOptions(options: Options): OptionProblem[] {
	return Object.keys(options).map((key) => ({ path: key, problem: "unknown option; t3code has no options but enabled" }));
}

export function t3code(options: { readonly enabled?: boolean } = {}): Plugin {
	return {
		name: "t3code",
		module: import.meta.url,
		options,
		check: checkOptions,
		setup(host) {
			let serving = false;
			// Looked for once: a process's parents that count do not change.
			let found: boolean | undefined;
			const inThread = () => (found ??= inT3Thread());
			const daemon = join(dirname(host.folder), "run.pid");
			host.provide("actor", () => (serving || (inThread() && !holds(daemon)) ? { actor: "t3code" } : undefined));
			host.provide("command.refuse", ({ command, inJob }: { readonly command: string; readonly inJob: boolean }) => {
				if (command === "mcp" || !inThread()) return undefined;
				if (!inJob) return REFUSAL;
				// A command a job may run refuses what a job may not do with it by itself (`arthur schedule add`), asking `insideJob`: so it does here.
				process.env.ARTHUR_JOB ||= "t3code-thread";
			});
			host.commands.register({
				name: "mcp",
				doc: new URL("../docs/commands/mcp.md", import.meta.url),
				async run({ args, project }) {
					const [flag, folder = process.cwd()] = args;
					if (args.length > 0 && (args.length !== 2 || flag !== "--from" || folder === "")) {
						console.error(USAGE);
						return 2;
					}
					serving = true;
					// A client that ends the server by a signal gets the same end as one that closes its stdin, `command-ran` logged.
					process.once("SIGTERM", () => process.stdin.destroy());
					await serve(process.stdin, process.stdout, readTools(host, resolve(folder), project), host.secrets);
				},
			});
		},
	};
}
