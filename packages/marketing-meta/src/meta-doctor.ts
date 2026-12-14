import type { Requirement } from "@arthur/core/plugin";
import { type Instance, PERMISSIONS, RENEWAL } from "./graph-api.ts";
import { adsRequirements } from "./meta-ads.ts";
import { instagramUser, readPage, type Served } from "./meta-page.ts";
import { expiry, missing, tokenHealth } from "./meta-token.ts";

// The plugin's `arthur doctor` requirements (spec/roadmap.md, entries 80, 122 and 125): per instance the Page token,
// its permissions and its expiry; per project with a piece its Page and the linked Instagram account; the ads token
// and the ad account (meta-ads.ts). Each check calls Meta, so the owner's setup check sees his setup whole; none is
// critical, so a dead token never stops `arthur run`.

const FIX = "follow the setup steps of packages/marketing-meta/docs/marketing-meta.md, then run arthur doctor";

export function requirements(servers: readonly Instance[], served: readonly Served[]): Requirement[] {
	const tokens = servers.map((instance): Requirement => ({
		name: `meta token (${instance.label})`,
		costs: "arthur meta cannot read the Pages and Instagram accounts of this instance's projects",
		fix: FIX,
		async check() {
			const health = await tokenHealth(instance).catch((error: Error) => error);
			if (health instanceof Error) return `missing: ${health.message}`;
			if (!health.valid) return `missing: the Page token in ${instance.tokenEnv} is invalid (is_valid false); ${RENEWAL}`;
			const lacks = missing(health.scopes);
			if (lacks.length > 0) return `missing: the Page token lacks ${lacks.join(", ")}; grant them in Graph API Explorer, then ${RENEWAL}`;
			return `ok (expires ${expiry(health.expiresAt)}, all ${PERMISSIONS.length} permissions)`;
		},
	}));
	const pages = served.map(({ name, instance, piece }): Requirement => ({
		name: `meta page (${name})`,
		costs: `arthur meta cannot read ${name}'s posts`,
		fix: FIX,
		async check() {
			try {
				const page = await readPage(instance, piece, name);
				const user = piece.instagram === undefined ? undefined : await instagramUser(instance, piece.instagram, name);
				return `ok (page ${page.name}${user === undefined ? "" : `, instagram @${user}`})`;
			} catch (error) {
				return `missing: ${(error as Error).message}`;
			}
		},
	}));
	return [...tokens, ...pages, ...adsRequirements(servers, served)];
}
