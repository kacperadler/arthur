import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Host, JobRecord } from "@arthur/core/plugin";
import { FEATURE } from "./plans.ts";
import { type Box, sessionFor } from "./sessions.ts";

// Who owns a job (spec/roadmap.md, entry 117): the session that started it, the `by.actor` of its `job-started`. A job no session
// started (delivery's next review, the terminal, a plugin) takes the owner of the newest earlier job of one of its tickets, else its
// project's lead. `<folder>/owners/<job id>` holds that session's name, written once, whole, so a continue or a replay keeps it.

// A job id, also a safe file name: an event's data is a plugin's, so anything else never reaches the folder.
const ID = /^[\w-]+$/;

const fileOf = (host: Host, id: string) => join(host.folder, "owners", id);

// The owner recorded for `id`, undefined when none; a file is written once, whole, and never removed.
function recorded(host: Host, id: unknown): string | undefined {
	if (!ID.test(String(id))) return undefined;
	const file = fileOf(host, String(id));
	return existsSync(file) ? readFileSync(file, "utf8") : undefined;
}

// The session that hears about job `id`: its owner; with none recorded, or one removed since, the role agent `agent` of `project`
// (read from the job's record when not given), else that project's lead, else the coordinator, first in the list.
export function ownerOf(host: Host, sessions: readonly Box[], id: unknown, project: unknown, agent?: unknown): Box {
	const name = recorded(host, id);
	const owner = sessions.find((each) => each.name === name);
	if (owner !== undefined) return owner;
	const where = project ?? host.jobs.list().find((each) => each.id === id)?.project;
	return sessions.find((each) => each.project === where && each.agent === agent) ?? sessionFor(sessions, { project: where });
}

// The ticket folders a job's `Ticket:` paths lie in, so a job on a ticket's plan.md and one on its ticket.md share the ticket.
const folders = (job: JobRecord | undefined) => job?.tickets.flatMap((path) => FEATURE.exec(path)?.[1] ?? []) ?? [];

// The owner of the newest job spawned before `id` on one of its tickets; the list is in the order of the spawns, newest first.
function earlier(host: Host, id: string): string | undefined {
	const jobs = host.jobs.list();
	const at = jobs.findIndex((each) => each.id === id);
	const mine = folders(jobs[at]);
	return recorded(host, jobs.slice(at + 1).find((each) => folders(each).some((folder) => mine.includes(folder)))?.id);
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
