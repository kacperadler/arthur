import { mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { holds } from "@arthur/core/lock";
import type { Host, Spawn } from "@arthur/core/plugin";
import { put } from "./request.ts";
import type { Session } from "./sessions.ts";

// What the restart guard refused an agent (AR0926): one file per project agent or role agent, `<home>/session/refused/<its
// folder's name>.json`, kept by the process whose spawn or continue was refused, until the next start of `arthur run` that
// clears the restart due tells that agent, once. The coordinator's own restart wakes it: docs/session.md, "The restart guard".

const REFUSED = "refused";
// `session` the agent's session name, `what` each ticket, continued job or spawn without a ticket refused, once.
type Refused = { readonly session: string; readonly what: readonly string[] };

// Nothing is kept outside an agent's session, nor in `arthur run`, whose plugins retry their own, even one an agent started. A
// record that cannot be written leaves the refusal as it is, with a line on stderr.
export function keepRefused(host: Host, sessions: readonly Session[], { id, kind, tickets }: Spawn): void {
	try {
		const actor = host.collect<{ readonly actor: string } | undefined>("actor").find((each) => each !== undefined)?.actor;
		const session = sessions.find(({ name, project }) => project !== undefined && name === actor);
		if (session === undefined || holds(join(dirname(host.folder), "run.pid"))) return;
		const file = join(host.folder, REFUSED, `${basename(session.folder)}.json`);
		// A ticket by its id, whichever of its files the task named.
		const named = tickets.map((path) => /(?:^|\/)spec\/features\/([A-Z]+\d{4,})-[^/]*\//.exec(path)?.[1] ?? path);
		const what = id !== undefined ? [`the continue of job ${id}`] : named.length > 0 ? named : [`a ${kind} job without a ticket`];
		mkdirSync(dirname(file), { recursive: true });
		put(file, JSON.stringify({ session: session.name, what: [...new Set([...(read(file)?.what ?? []), ...what])] } satisfies Refused));
	} catch (error) {
		console.error(`session: what the restart guard refused is not kept, so no message follows the restart: ${(error as Error).message.split("\n")[0]}`);
	}
}

// At a start of `arthur run` with no restart due: one message to each agent a record names, then its record goes. One that
// cannot be read, or names no agent of the config, is logged and goes; none ever stops the start.
export function tellRefused(host: Host, sessions: readonly Session[]): void {
	const folder = join(host.folder, REFUSED);
	if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) return;
	// Not a `put` under way, `<name>.json.<pid>`.
	for (const name of readdirSync(folder).filter((each) => each.endsWith(".json"))) {
		const file = join(folder, name);
		try {
			const kept = read(file);
			const session = sessions.find((each) => each.project !== undefined && each.name === kept?.session);
			if (kept === undefined) console.error(`session: ${file} is not what the restart guard keeps, so it is dropped`);
			else if (session === undefined) console.error(`session: ${file} names ${kept.session}, no agent of the config, so it is dropped`);
			else {
				const text = `A restart of arthur run is no longer due. Refused to you while it was, and can be started now: ${kept.what.join(", ")}. This message approves nothing: start only what the owner approved and what has not been started since.`;
				host.events.emit("coordinator-message", { text, project: session.project, ...(session.agent === undefined ? {} : { agent: session.agent }) });
			}
			rmSync(file, { recursive: true, force: true });
		} catch (error) {
			console.error(`session: ${file}: ${(error as Error).message.split("\n")[0]}`);
		}
	}
}

function read(file: string): Refused | undefined {
	try {
		const { session, what } = JSON.parse(readFileSync(file, "utf8")) as Partial<Record<keyof Refused, unknown>>;
		if (typeof session === "string" && Array.isArray(what) && what.length > 0 && what.every((each) => typeof each === "string")) return { session, what };
	} catch {}
	return undefined;
}
