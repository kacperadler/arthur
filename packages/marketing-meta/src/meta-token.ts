import { call, field, type Instance, PERMISSIONS, RENEWAL } from "./graph-api.ts";

// The Page token's health (spec/roadmap.md, entry 122), read with `debug_token`
// (https://developers.facebook.com/docs/graph-api/reference/debug_token/): `is_valid`, `scopes` and `expires_at`, for
// `arthur meta status`, the doctor requirement and the daily check of `start()`, which tells the owner once a day when
// a token is invalid, lacks a permission, or ends within 14 days.

export type TokenHealth = { readonly valid: boolean; readonly scopes: readonly string[]; readonly expiresAt: number };

// Within how many days of its end a token is worth a notice, so the owner renews it before it dies.
export const WARN_DAYS = 14;

export async function tokenHealth(instance: Instance): Promise<TokenHealth> {
	// input_token is debug_token's own documented parameter, the token being inspected; the caller still authenticates
	// through the Authorization header, and the token is written [token] in every error line.
	const answer = await call(instance, "debug_token", { input_token: instance.token }, "the token's health");
	const data = field(answer, "data");
	const scopes = Array.isArray(field(data, "scopes")) ? (field(data, "scopes") as readonly unknown[]).filter((each) => typeof each === "string") : [];
	const expires = field(data, "expires_at");
	return { valid: field(data, "is_valid") === true, scopes, expiresAt: typeof expires === "number" ? expires : 0 };
}

// `never` for a long-lived Page token's 0, else the day it ends.
export function expiry(expiresAt: number): string {
	return expiresAt === 0 ? "never" : new Date(expiresAt * 1000).toISOString().slice(0, 10);
}

// The permissions of the doc page's setup the token lacks.
export function missing(scopes: readonly string[]): string[] {
	return PERMISSIONS.filter((permission) => !scopes.includes(permission));
}

// What the owner must know of a token: nothing for a healthy one.
export function problems(health: TokenHealth, now: Date): string[] {
	const lines: string[] = [];
	if (!health.valid) lines.push("the Page token is invalid (is_valid false)");
	const lacks = missing(health.scopes);
	if (lacks.length > 0) lines.push(`the Page token lacks ${lacks.join(", ")}`);
	if (health.expiresAt !== 0 && health.expiresAt * 1000 - now.getTime() < WARN_DAYS * 24 * 60 * 60 * 1000) lines.push(`the Page token ends ${expiry(health.expiresAt)}`);
	return lines;
}

// One pass over every instance, run by `start()` once a day: a notice per problem, each naming the instance and the
// renewal steps, the token in none; a `debug_token` call that fails is one notice with its line, which already names both.
export async function dailyCheck(servers: readonly Instance[], now: () => Date, notice: (text: string) => void): Promise<void> {
	for (const instance of servers) {
		try {
			for (const problem of problems(await tokenHealth(instance), now())) notice(`marketing-meta instance ${instance.label}: ${problem}; ${RENEWAL}`);
		} catch (error) {
			notice(`marketing-meta: ${(error as Error).message}`);
		}
	}
}
