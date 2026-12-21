import { field, get, type Instance, type Served, text, UUID } from "./umami-api.ts";

// `arthur umami sites` (AR0833): every website the key's user sees on each instance, its own and its teams', with the
// project that names it: docs/commands/umami.md. A project's agent (`agent:<p>`, a role agent `agent:<p>/<name>` too) may
// not list every website; inside a job the CLI refuses the command before it acts, and a job's process never reads the key.
// Only GET, and every printed line writes the key `[token]`.

export const USAGE = "usage: arthur umami sites";

// How many websites one call asks for, and the most `sites` prints.
const PAGE = 100;

// Writes its output; a refusal throws one line, wrong usage is exit code 2.
export async function umamiCommand(servers: readonly Instance[], served: readonly Served[], actors: () => readonly unknown[], args: readonly string[]): Promise<number> {
	if (args.length !== 1 || args[0] !== "sites") {
		console.error(USAGE);
		return 2;
	}
	// Who runs it: the owner's shell and the coordinator; an agent is refused before any request.
	const actor = String(field(actors().find((each) => field(each, "actor") !== undefined), "actor") ?? ""), agent = /^agent:([^/]+)/.exec(actor);
	if (agent !== null) throw new Error(`arthur umami sites lists every website; the agent of project ${agent[1]} may not run it: a project's agent reads its own project alone`);
	let code = 0;
	for (const [index, instance] of servers.entries()) {
		console.log(`${index > 0 ? "\n" : ""}instance ${instance.label}`);
		try {
			for (const line of await sites(instance, served)) console.log(line);
		} catch (error) {
			console.error((error as Error).message);
			code = 1;
		}
	}
	return code;
}

// The websites of the key's user (`includeTeams`: those of the teams it owns or manages) and of each team it is a member
// of, each once, by name: `<id> <name> (<domain>): <project>`; past `PAGE`, how many more Umami counted.
async function sites(instance: Instance, served: readonly Served[]): Promise<string[]> {
	const query = { pageSize: String(PAGE) };
	const own = await get(instance, "websites", { includeTeams: "1", ...query }, "the websites");
	// v3.4.1's includeTeams leaves out the teams the user is only a member of: a view-only user sees those through each team.
	const teams = list(await get(instance, "me/teams", query, "the key's teams")).map((team) => field(team, "id"));
	const ids = teams.filter((id): id is string => typeof id === "string" && UUID.test(id));
	const pages = [own, ...(await Promise.all(ids.map((id) => get(instance, `teams/${id}/websites`, query, `team ${id}'s websites`))))];
	const found = new Map<string, unknown>();
	let more = 0;
	for (const page of pages) {
		const data = list(page);
		for (const site of data) if (!found.has(text(field(site, "id"), instance.token))) found.set(text(field(site, "id"), instance.token), site);
		const count = field(page, "count");
		more += typeof count === "number" && count > data.length ? count - data.length : 0;
	}
	if (found.size === 0 && more === 0) return ["no websites"];
	const lines = [...found].map(([id, site]) => {
		const names = served.filter((each) => each.instance === instance && each.website.toLowerCase() === id.toLowerCase()).map((each) => each.name);
		const [name, domain] = [text(field(site, "name"), instance.token), text(field(site, "domain"), instance.token)];
		return { name, line: `${id} ${name} (${domain}): ${names.length === 0 ? "no project" : `project ${names.join(", ")}`}` };
	});
	const shown = lines.toSorted((a, b) => a.name.localeCompare(b.name)).slice(0, PAGE);
	more += lines.length - shown.length;
	return [...shown.map((each) => each.line), ...(more > 0 ? [`and ${more} more`] : [])];
}

function list(page: unknown): readonly unknown[] {
	const data = field(page, "data");
	return Array.isArray(data) ? data : [];
}
