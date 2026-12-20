import type { Requirement } from "@arthur/core/plugin";
import { field, get, type Instance, type Served, text } from "./umami-api.ts";

// The plugin's `arthur doctor` lines (AR0833): per instance its heartbeat and the key's user, per project with a piece its
// website. Each calls Umami, so the owner's setup check sees his setup whole; none is critical, so a dead key never stops
// `arthur run`.

const FIX = "follow the setup steps of packages/umami/docs/umami.md, then run arthur doctor";

export function requirements(servers: readonly Instance[], served: readonly Served[]): Requirement[] {
	const keys = servers.map((instance): Requirement => ({
		name: `umami (${instance.label})`,
		costs: "arthur umami cannot read this instance's websites",
		fix: FIX,
		async check() {
			try {
				await get(instance, "heartbeat", {}, "the heartbeat");
				const user = field(await get(instance, "me", {}, "the key's user"), "user");
				if (typeof field(user, "username") !== "string") return `missing: instance ${instance.label}: the answer for the key's user names no user`;
				const [name, role] = [text(field(user, "username"), instance.token), text(field(user, "role"), instance.token)];
				// An admin's key can also delete websites and users: v3.4.1 gives a key every right of its user.
				if (field(user, "isAdmin") === true) return `ok (user ${name}, admin: this key may also change Umami; a view-only user is recommended)`;
				return `ok (user ${name}, ${role})`;
			} catch (error) {
				return `missing: ${(error as Error).message}`;
			}
		},
	}));
	const sites = served.map(({ name, instance, website }): Requirement => ({
		name: `umami site (${name})`,
		costs: `arthur umami cannot read ${name}'s website`,
		fix: FIX,
		async check() {
			try {
				// v3.4.1 answers null for a website it does not have, when the key's user may see every website.
				const site = await get(instance, `websites/${website}`, {}, `website ${website}`);
				if (site === null) return `missing: instance ${instance.label} has no website ${website}`;
				return `ok (${text(field(site, "name"), instance.token)}, ${text(field(site, "domain"), instance.token)})`;
			} catch (error) {
				return `missing: ${(error as Error).message}`;
			}
		},
	}));
	return [...keys, ...sites];
}
