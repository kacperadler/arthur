import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";
import { type Box, sessionFor } from "./sessions.ts";

// Who owns a job (spec/roadmap.md, entry 117): the session that started it, the `by.actor` of its `job-started`. A job no
// session started (delivery's next review, the terminal, a plugin) takes the owner of the newest earlier job of one of its
// tickets, else its project's lead. `<folder>/owners/<job id>` holds the owner's session name, written once, whole, by the
// first process that gets the event: a continue, or the event delivered again, keeps it.

// A job id, also a safe file name: an event's data is a plugin's, so anything else never reaches the folder.
const ID = /^[\w-]+$/;

const fileOf = (host: Host, id: string) => join(host.folder, "owners", id);

function recorded(host: Host, id: unknown): string | undefined {
	if (typeof id !== "string" || !ID.test(id)) return undefined;
	try {
		return readFileSync(fileOf(host, id), "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
		throw error;
	}
}

// The session that hears about job `id`: its owner; with none recorded, or one removed since, the lead of `project` (read from
// the job's record when not given), else the coordinator, first in the list.
export function ownerOf(host: Host, sessions: readonly Box[], id: unknown, project: unknown): Box {
	const name = recorded(host, id);
	const found = sessions.find((each) => each.name === name);
	return found ?? sessionFor(sessions, { project: project ?? (id === undefined ? undefined : host.jobs.list().find((each) => each.id === id)?.project) });
}

// The owner of the newest job spawned before `id` on one of its tickets; the list is in the order of the spawns, newest first.
function earlier(host: Host, id: string): string | undefined {
	const jobs = host.jobs.list();
	const at = jobs.findIndex((each) => each.id === id);
	const job = jobs[at];
	const before = job && jobs.slice(at + 1).find((each) => each.project === job.project && each.tickets.some((ticket) => job.tickets.includes(ticket)));
	return recorded(host, before?.id);
}

export function keepOwners(host: Host, sessions: readonly Box[]): void {
	host.events.on("job-started", ({ by, data }) => {
		const { id, project } = (data ?? {}) as Readonly<Record<string, unknown>>;
		if (typeof id !== "string" || !ID.test(id) || existsSync(fileOf(host, id))) return;
		const starter = sessions.find((each) => each.name === by?.actor)?.name;
		const draft = join(host.folder, "owners", `.${id}-${process.pid}`);
		mkdirSync(join(host.folder, "owners"), { recursive: true });
		writeFileSync(draft, starter ?? earlier(host, id) ?? `agent:${String(project)}`);
		renameSync(draft, fileOf(host, id));
	});
}
