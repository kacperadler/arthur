import type { Command, Host, PhoneFrom } from "@arthur/core/plugin";
import { adsReport } from "./ads-report.ts";
import type { Instance } from "./graph-api.ts";
import { metaCommand, servedOf } from "./meta-command.ts";
import type { Project, Served } from "./meta-page.ts";

// How the ads report reaches the owner (spec/roadmap.md, entry 129): the phone command `/ads [project]`, answered
// without a model (`arthur ads` from a shell), and `ads.reportAt`'s daily message to each project's agent.
// docs/commands/ads.md.

// One message, as board-commands and Telegram count it.
const MESSAGE = 4096;

// The report within `limit`: as many whole lines as fit, then how many proposed commands were cut with the rest and the
// command that prints it whole.
export function cutReport(lines: readonly string[], limit: number, project: string): string {
	const whole = lines.join("\n");
	if (whole.length <= limit) return whole;
	for (let kept = lines.length - 1; ; kept--) {
		const lost = lines.slice(kept).filter((line) => line.startsWith("  arthur meta ads ")).length;
		const note = `\n… cut${lost === 0 ? "" : `, ${lost} proposed command${lost === 1 ? "" : "s"} with it`}; arthur meta ads report --project ${project} prints it whole`;
		const text = `${lines.slice(0, kept).join("\n")}${note}`;
		if (text.length <= limit || kept === 0) return text;
	}
}

export function adsCommand(host: Host, servers: readonly Instance[], projects: readonly Project[]): Command {
	return {
		name: "ads",
		doc: new URL("../docs/commands/ads.md", import.meta.url),
		phone: {
			about: "each ad's verdict and the proposed changes, from the ads report: /ads [project]",
			async reply(words: string, from: PhoneFrom) {
				const [named, ...rest] = words.split(/\s+/).filter(Boolean);
				if (rest.length > 0) return "usage: /ads [project]";
				const target = named ?? from.project ?? projects[0]?.name ?? "";
				const lines = await adsReport(host, servedOf(servers, projects, target), projects.find((each) => each.name === target)?.path ?? "", undefined);
				return cutReport(lines, MESSAGE, target);
			},
		},
		// The shell's way is `arthur meta ads report`, with its rule of who may run it.
		run({ args, project }) {
			if (args.length > 1 || args[0]?.startsWith("-") === true) {
				console.error("usage: arthur ads [<project>]");
				return 2;
			}
			return metaCommand(host, servers, projects, () => host.collect("actor"), ["ads", "report"], args[0] ?? project);
		},
	};
}

// One `coordinator-message` to each project's agent with a campaign running, its report cut to one message.
export function dailyReport(host: Host, served: readonly Served[], projects: readonly Project[]): () => Promise<void> {
	return async () => {
		for (const each of served) {
			if (each.piece.ads === undefined || each.instance.ads === undefined) continue;
			const lines = await adsReport(host, each, projects.find((project) => project.name === each.name)?.path ?? "", undefined, true).catch((error: Error) => [`the ads report failed: ${error.message}`]);
			if (lines.length === 0) continue;
			const head = `marketing-meta: the daily ads report of project ${each.name}. Send it to the owner, and ask him each pause, budget and end it proposes as an outside decision: the command without --decision prints the line to ask with, and after his yes run it with --decision <id>. A new ad (ads add) is created paused without a decision and starts through ads resume, on his yes.`;
			host.events.emit("coordinator-message", { text: `${head}\n\n${cutReport(lines, MESSAGE - head.length - 2, each.name)}`, project: each.name });
		}
	};
}
