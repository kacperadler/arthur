import type { Plugin } from "@arthur/core/plugin";
import { type Served, server, UUID } from "./umami-api.ts";
import { umamiCommand } from "./umami-command.ts";
import { requirements } from "./umami-doctor.ts";
import { checkOptions, TIMEOUT_SECONDS } from "./umami-options.ts";

// The umami plugin (AR0833 to AR0836, T1 to T4 of the AR0831 plan): the owner's self-hosted Umami servers as instances,
// each read with an API key of the user Arthur reads as, and each project's `umami.project({ instance?, website })` naming
// its website. `arthur umami sites` lists the websites; `arthur umami stats`, `metrics` and `pageviews` show a project's
// numbers, `report` every project's last week; `arthur doctor` checks each key and each website. It never writes to
// Umami. docs/umami.md, docs/commands/umami.md. It needs the project list: `projects` first.

export type InstanceOptions = { readonly name?: string; readonly url: string; readonly tokenEnv: string };
// A project's piece: its Umami website, on the instance it names, else the unnamed one.
export type UmamiPiece = { readonly instance?: string; readonly website: string };

export type UmamiOptions = { readonly enabled?: boolean; readonly instances: readonly InstanceOptions[]; readonly timeoutSeconds?: number };

export function umami(options: UmamiOptions): Plugin {
	return {
		name: "umami",
		module: import.meta.url,
		options,
		requires: ["projects"],
		check: checkOptions,
		// A refusal names the project and the key, never the value given.
		piece(value, options) {
			// A value that is no object has no `website`, so it is refused below.
			const { instance, website, ...rest } = (value ?? {}) as Readonly<Record<string, unknown>>;
			if (Object.keys(rest).length > 0 || typeof website !== "string" || (instance !== undefined && typeof instance !== "string")) return "expected { instance?, website }, each a string";
			if (!UUID.test(website)) return "website is not an Umami website id: a UUID, as arthur umami sites prints it";
			const names = (options as UmamiOptions).instances.map((each) => each.name);
			const known = `umami's instances: ${names.map((name) => name ?? "(unnamed)").join(", ")}`;
			if (!names.includes(instance)) return instance === undefined ? `it names no instance and umami has no unnamed one; ${known}` : `its instance is not an instance of umami; ${known}`;
			return undefined;
		},
		setup(host) {
			const { instances, timeoutSeconds = TIMEOUT_SECONDS } = host.options as UmamiOptions;
			const servers = instances.map((each, index) => server(host.env, each, index, timeoutSeconds));
			const [list] = host.collect<readonly { readonly name: string; readonly pieces?: { readonly umami?: UmamiPiece } }[]>("projects");
			const served = (list ?? []).flatMap(({ name, pieces }): Served[] => {
				const piece = pieces?.umami;
				const instance = servers.find((each) => each.name === piece?.instance);
				return piece === undefined || instance === undefined ? [] : [{ name, instance, website: piece.website }];
			});
			const doc = new URL("../docs/commands/umami.md", import.meta.url);
			// The first project is the main one, which a call without `--project` means.
			host.commands.register({ name: "umami", doc, run: ({ args, project }) => umamiCommand(host.clock, servers, served, list?.[0]?.name, () => host.collect("actor"), args, project) });
			host.provide("doctor", () => requirements(servers, served));
			// Built every turn, so no call to Umami.
			host.provide("coordinator.context", () => "`arthur umami stats` shows a project's website visitors, visits and pageviews (`arthur umami --help`).");
		},
	};
}

// A project file's piece: `umami.project({ website: "4f9c2c55-..." })`, `instance` left out for the unnamed one.
umami.project = (piece: UmamiPiece) => ({ umami: piece });
