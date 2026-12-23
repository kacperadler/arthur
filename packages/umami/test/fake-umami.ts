import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";

// The fake Umami the umami tests share: a `node:http` server on a port the OS picks, answering as Umami v3.4.1 does, every
// field of each answer that test/umami-shapes.json records from the documentation's examples.

// An API key as v3.4.1 makes one: `umami_` and 32 letters and digits.
export const TOKEN = "umami_k7Q2mX9pL4vR8sT1wY6zA3bC5dE0fG2h";
export const USER_ID = "8b0c3a2e-1f4d-4e5a-9b6c-7d8e9f0a1b2c";
const DAY = "2026-12-01T08:00:00.000Z";

// A website: its team's id when a team holds it, else the key's user's own.
export type FakeSite = { readonly id: string; readonly name: string; readonly domain: string; readonly teamId?: string };
// A team the key's user is a member of, with its team role: `includeTeams` lists a team's websites only for an owner or manager.
export type FakeTeam = { readonly id: string; readonly name: string; readonly role: "team-owner" | "team-manager" | "team-member" | "team-view-only" };
// What a path answers in place of its own: a status and body, a redirect to `location`, no answer at all, or text that is not JSON.
export type Scripted = { readonly status: number; readonly body: unknown } | { readonly redirect: string } | "hang" | "not-json";
export type Seen = { readonly method: string; readonly path: string; readonly query: Readonly<Record<string, string>>; readonly authorization: string | undefined };

// src/lib/response.ts unauthorized(), as the owner's server answered it.
export const UNAUTHORIZED = { error: { message: "Unauthorized", code: "unauthorized", status: 401 } };

const REPLAY = { blockSelector: null, heatmapEnabled: false, heatmapSampleRate: 0, maskLevel: "moderate", maxDuration: 0, replayEnabled: false, sampleRate: 0 };

// What `websites/<id>/stats` answers unless a test scripts its own.
export const STATS = { pageviews: 420, visitors: 120, visits: 150, bounces: 60, totaltime: 14250, comparison: { pageviews: 400, visitors: 100, visits: 160, bounces: 80, totaltime: 19200 } };

// What `websites/<id>/metrics` answers: the documented row, `t` among its keys, which v3.4.1's queries leave out. A city
// comes with its country (getSessionMetrics), and every channel whatever `limit` says (getChannelMetrics).
export const ROWS = [{ t: "2026-12-01T08:00:00Z", x: "/", y: 40 }, { t: "2026-12-01T09:00:00Z", x: "/pricing", y: 12 }];
export const CITIES = [{ x: "Warsaw", y: 9, country: "PL" }, { x: "Warsaw", y: 2, country: "US" }];
// What `websites/<id>/pageviews` answers without `compare`: only the days with events, as v3.4.1's queries group them.
export const PAGEVIEWS = { pageviews: [{ x: "2026-12-16T00:00:00Z", y: 40 }, { x: "2026-12-19T00:00:00Z", y: 7 }], sessions: [{ x: "2026-12-16T00:00:00Z", y: 12 }] };

function siteRecord(site: FakeSite, username: string) {
	return { createdAt: DAY, createdBy: USER_ID, deletedAt: null, domain: site.domain, id: site.id, name: site.name, recorderEnabled: false, replayConfig: REPLAY, resetAt: null, shareId: null, teamId: site.teamId ?? null, updatedAt: DAY, user: { id: USER_ID, username }, userId: site.teamId === undefined ? USER_ID : null };
}

function teamSiteRecord(site: FakeSite, team: FakeTeam, username: string) {
	const { user, ...rest } = siteRecord(site, username);
	return { ...rest, createUser: { id: USER_ID, username }, team: { members: [{ role: team.role, userId: USER_ID }] }, user };
}

const teamRecord = (team: FakeTeam) => ({ createdAt: DAY, deletedAt: null, id: team.id, logoUrl: null, name: team.name, twoFactorRequired: false, updatedAt: DAY, accessCode: `team_${team.id.slice(0, 8)}` });

// A page as pagedQuery (src/lib/prisma.ts) cuts it: `pageSize` items from `page`, `count` all of them; the teams' and a
// team's websites with the documentation's `isCapped` and `sortDescending`.
function paged(items: readonly unknown[], query: URLSearchParams, more: object = {}) {
	const [page, pageSize] = [Number(query.get("page") ?? 1), Number(query.get("pageSize") ?? 20)];
	return { count: items.length, data: items.slice((page - 1) * pageSize, page * pageSize), orderBy: "name", page, pageSize, search: query.get("search") ?? null, ...more };
}

// The fake with `websites` and the key user's `teams`, its `user` (`role` admin, user or view-only); `scripted` what a path
// (`me`, `websites`, ...) answers instead of its own, changed by a test as it goes; `seen` every request, in order.
export async function fakeUmami(t: TestContext, { websites = [] as readonly FakeSite[], teams = [] as readonly FakeTeam[], user = { username: "arthur", role: "view-only" }, token = TOKEN } = {}) {
	const [seen, scripted] = [[] as Seen[], new Map<string, Scripted>()];
	const send = (response: ServerResponse, status: number, body: unknown) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
	const fake = createServer((request: IncomingMessage, response: ServerResponse) => {
		const url = new URL(request.url ?? "/", "http://localhost");
		const authorization = request.headers.authorization;
		seen.push({ method: request.method ?? "", path: url.pathname, query: Object.fromEntries(url.searchParams), authorization });
		const path = url.pathname.replace(/^.*?\/api\//, "");
		const script = scripted.get(path);
		if (script === "hang") return;
		if (script === "not-json") return response.writeHead(200, { "Content-Type": "text/html" }).end("<!DOCTYPE html><title>Umami</title>");
		if (script !== undefined && "redirect" in script) return response.writeHead(301, { Location: script.redirect }).end();
		if (script !== undefined) return send(response, script.status, script.body);
		// Next.js answers a method a route does not export with 405.
		if (request.method !== "GET") return response.writeHead(405).end();
		if (path === "heartbeat") return send(response, 200, { ok: true });
		// checkAuth: the Bearer word after the first space; a key it does not know is no auth.
		if (authorization?.split(" ")[1] !== token) return send(response, 401, UNAUTHORIZED);
		const admin = user.role === "admin";
		const member = (id: string | undefined) => teams.find((team) => team.id === id);
		if (path === "me") return send(response, 200, { token, apiKey: { id: "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b", name: "arthur" }, authType: "api-key", passwordChangeRequired: false, shareToken: null, twoFactorSetupPending: false, user: { id: USER_ID, isAdmin: admin, role: user.role, username: user.username } });
		if (path === "me/teams") return send(response, 200, paged(teams.map(teamRecord), url.searchParams, { isCapped: false, sortDescending: false }));
		if (path === "websites") {
			const manages = (site: FakeSite) => ["team-owner", "team-manager"].includes(member(site.teamId)?.role ?? "");
			const listed = websites.filter((site) => site.teamId === undefined || (url.searchParams.has("includeTeams") && manages(site)));
			return send(response, 200, paged(listed.map((site) => siteRecord(site, user.username)), url.searchParams));
		}
		const team = /^teams\/([^/]+)\/websites$/.exec(path);
		if (team !== null) {
			// canViewTeam: a member of the team, whatever its team role.
			const joined = member(team[1]);
			if (joined === undefined) return send(response, 401, UNAUTHORIZED);
			const held = websites.filter((site) => site.teamId === team[1]);
			return send(response, 200, paged(held.map((site) => teamSiteRecord(site, joined, user.username)), url.searchParams, { isCapped: false, sortDescending: false }));
		}
		const one = /^websites\/([^/]+)$/.exec(path);
		if (one !== null) {
			const site = websites.find((each) => each.id === one[1]);
			const sees = site !== undefined && (site.teamId === undefined || member(site.teamId) !== undefined);
			if (sees) return send(response, 200, siteRecord(site, user.username));
			return admin ? send(response, 200, null) : send(response, 401, UNAUTHORIZED);
		}
		const read = /^websites\/([^/]+)\/(stats|metrics|pageviews)$/.exec(path);
		if (read !== null) {
			// withDateRange (src/lib/schema.ts) refuses a call without its range, metrics' route one without its type.
			if (!url.searchParams.has("startAt") || !url.searchParams.has("endAt") || (read[2] === "metrics" && !url.searchParams.has("type"))) return send(response, 400, { error: { message: "Bad request", code: "bad-request", status: 400 } });
			const site = websites.find((each) => each.id === read[1]);
			const sees = site !== undefined && (site.teamId === undefined || member(site.teamId) !== undefined);
			if (!sees && !admin) return send(response, 401, UNAUTHORIZED);
			if (read[2] !== "metrics") return send(response, 200, read[2] === "stats" ? STATS : PAGEVIEWS);
			const type = url.searchParams.get("type");
			const rows = type === "city" ? CITIES : ROWS;
			return send(response, 200, type === "channel" ? rows : rows.slice(0, Number(url.searchParams.get("limit") ?? 500)));
		}
		send(response, 404, { error: { message: "Not found", code: "not-found", status: 404 } });
	});
	fake.listen(0, "127.0.0.1");
	await once(fake, "listening");
	t.after(() => {
		fake.closeAllConnections();
		fake.close();
	});
	return { url: `http://127.0.0.1:${(fake.address() as AddressInfo).port}`, seen, scripted };
}
