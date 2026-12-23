import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fakeUmami, TOKEN } from "./fake-umami.ts";

// The keys of each answer, recorded in umami-shapes.json from the examples of docs.umami.is and from Umami's source at
// v3.4.1 (its `sources`, read on its `recorded` day). The fake changes shape only through a reviewed change of that file.
const { shapes } = JSON.parse(readFileSync(new URL("umami-shapes.json", import.meta.url), "utf8")) as { shapes: Record<string, unknown> };

// Each key path where `got` and the recorded `shape` differ: `-` a key the record shows and the fake leaves out, `+` one the
// fake adds, or a list or object the fake answers as something else. Each item of a list is held to the recorded first
// item; a null on either side, or a value recorded as neither list nor object, is not compared.
const drift = (got: unknown, shape: unknown, at = ""): string[] => {
	if (got === null || shape === null || typeof shape !== "object") return [];
	if (Array.isArray(shape)) return Array.isArray(got) ? got.flatMap((item, index) => drift(item, shape[0], `${at}[${index}]`)) : [`${at}: not a list`];
	if (typeof got !== "object" || Array.isArray(got)) return [`${at}: not an object`];
	const [has, shown] = [got as Record<string, unknown>, shape as Record<string, unknown>];
	return [
		...Object.keys(shown).filter((key) => !(key in has)).map((key) => `- ${at}.${key}`),
		...Object.keys(has).filter((key) => !(key in shown)).map((key) => `+ ${at}.${key}`),
		...Object.keys(shown).filter((key) => key in has).flatMap((key) => drift(has[key], shown[key], `${at}.${key}`)),
	];
};

test("every route of the fake Umami answers with the keys the documentation's examples and Umami v3.4.1 show, at every depth", async (t) => {
	const team = { id: "1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a", name: "Sites", role: "team-view-only" as const };
	const websites = [
		{ id: "4f9c2c55-6a1e-4b8a-9d3c-2e7f1a0b5c6d", name: "Shop", domain: "shop.example" },
		{ id: "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d", name: "Blog", domain: "blog.example", teamId: team.id },
	];
	const fake = await fakeUmami(t, { websites, teams: [team] });
	const get = async (path: string, key = TOKEN) => {
		const response = await fetch(new URL(path, fake.url), { headers: { Authorization: `Bearer ${key}` } });
		return [response.status, await response.json()] as const;
	};
	const routes: [string, readonly [number, unknown]][] = [
		["heartbeat", await get("/api/heartbeat")],
		["me", await get("/api/me")],
		["websites", await get("/api/websites?includeTeams=1&pageSize=100")],
		["me-teams", await get("/api/me/teams?pageSize=100")],
		["team-websites", await get(`/api/teams/${team.id}/websites?pageSize=100`)],
		["website", await get(`/api/websites/${websites[1]?.id}`)],
		["stats", await get(`/api/websites/${websites[1]?.id}/stats?startAt=0&endAt=1`)],
		["metrics", await get(`/api/websites/${websites[1]?.id}/metrics?type=path&startAt=0&endAt=1`)],
		["city-metrics", await get(`/api/websites/${websites[1]?.id}/metrics?type=city&startAt=0&endAt=1`)],
		["pageviews", await get(`/api/websites/${websites[1]?.id}/pageviews?startAt=0&endAt=1&unit=day`)],
		["error", await get("/api/me", "umami_wrong")],
	];
	assert.deepEqual(routes.map(([name, [status]]) => [name, status]), [...routes.slice(0, -1).map(([name]) => [name, 200]), ["error", 401]]);
	// Each list answers at least one item, so its keys are compared.
	for (const [name, [, body]] of routes.filter(([name]) => name.includes("websites") || name === "me-teams"))
		assert.ok(typeof body === "object" && body !== null && "data" in body && Array.isArray(body.data) && body.data.length > 0, name);
	for (const [name, [, body]] of routes.filter(([name]) => name.endsWith("metrics"))) assert.ok(Array.isArray(body) && body.length > 0, name);
	assert.deepEqual(
		routes.flatMap(([name, [, got]]) => (name in shapes ? drift(got, shapes[name], name) : [`${name} not recorded`])),
		[],
	);
});

test("the comparison names a key the fake leaves out, one it adds, a list or object answered as something else, at any depth and in any item, and takes null for any shape", () => {
	const shape = { id: null, user: { name: null }, data: [{ id: null }], replayConfig: { sampleRate: null } };
	assert.deepEqual(drift({ id: 1, user: { name: "a" }, data: [{ id: "x" }], replayConfig: null }, shape), []);
	assert.deepEqual(drift({ user: { name: "a", token: "t" }, data: [{ id: "x" }, {}], replayConfig: {} }, shape), ["- .id", "+ .user.token", "- .data[1].id", "- .replayConfig.sampleRate"]);
	assert.deepEqual(drift({ id: 1, user: "a", data: { id: "x" }, replayConfig: [] }, shape), [".user: not an object", ".data: not a list", ".replayConfig: not an object"]);
});
