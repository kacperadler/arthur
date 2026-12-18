import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ADS_TOKEN, fakeGraph, graphError, PAGE, PAGE_TOKEN, TOKEN } from "./fake-graph.ts";

// `arthur meta stats` on the fake host (spec/roadmap.md, entry 125): each recent post's reach and engagement with the
// Page token, the deprecated metrics replaced, a post with no data yet all zeros. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const IG = PAGE.instagram?.id ?? "";
const POSTS = [
	{ id: `${PAGE.id}_2`, created_time: "2026-12-08T09:00:00+0000", permalink_url: `https://www.facebook.com/${PAGE.id}/posts/2` },
	{ id: `${PAGE.id}_1`, created_time: "2026-12-10T18:00:00+0000", message: "Winter sale", permalink_url: `https://www.facebook.com/${PAGE.id}/posts/1` },
];
const MEDIA = [{ id: "17895695668004550", caption: "Bronzed fonzes #sale", timestamp: "2026-12-09T22:36:43+0000", permalink: "https://www.instagram.com/p/CMebAChB/" }];
const PROJECTS = [
	{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id, instagram: IG }) },
	{ name: "site", prefix: "SI", pieces: marketingMeta.project({ page: PAGE.id }) },
];

async function load(t: TestContext, url: string) {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	fake.provide("projects", () => PROJECTS);
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	return async (project: string | undefined, ...args: string[]) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command?.run({ args, project });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
}

async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	for (const secret of [TOKEN, PAGE_TOKEN, ADS_TOKEN]) assert.ok(!error.message.includes(secret), `a token appears in: ${error.message}`);
	return error.message;
}

test("stats merges both networks, the newest first, each post's numbers from its insights; the reactions map is summed and the token stays in the header", async (t) => {
	const graph = await fakeGraph(t, { posts: POSTS, media: MEDIA });
	const run = await load(t, graph.url);
	const { code, out, err } = await run("shop", "stats");
	assert.deepEqual([code, err], [0, ""]);
	assert.deepEqual(out.split("\n"), [
		`facebook ${PAGE.id}_1 2026-12-10T18:00:00+0000 reach 412 views 598 reactions 11 clicks 31`,
		"instagram 17895695668004550 2026-12-09T22:36:43+0000 reach 321 views 654 likes 12 comments 3 shares 2 saved 5 interactions 22",
		`facebook ${PAGE.id}_2 2026-12-08T09:00:00+0000 reach 412 views 598 reactions 11 clicks 31`,
	]);
	// The Page read that checks the linked account sits between the two networks' asks; every insights ask is one per post.
	assert.deepEqual(
		graph.seen.map(({ path }) => path),
		[`/v27.0/${PAGE.id}/published_posts`, `/v27.0/${PAGE.id}_2/insights`, `/v27.0/${PAGE.id}_1/insights`, `/v27.0/${PAGE.id}`, `/v27.0/${IG}/media`, "/v27.0/17895695668004550/insights"],
	);
	for (const { path, query, auth } of graph.seen) {
		assert.equal(auth, `Bearer ${TOKEN}`, path);
		assert.ok(!("access_token" in query), `a token in the URL of ${path}`);
	}
	assert.ok(!out.includes(TOKEN) && !out.includes(PAGE_TOKEN), "no token and no paging.next in the output");
});

test("--network keeps one network and --limit cuts the list; instagram on a Facebook-only project is refused; no posts is said", async (t) => {
	const graph = await fakeGraph(t, { posts: POSTS, media: MEDIA });
	const run = await load(t, graph.url);
	const facebook = await run("shop", "stats", "--network", "facebook", "--limit", "1");
	assert.deepEqual(facebook.out.split("\n"), [`facebook ${PAGE.id}_1 2026-12-10T18:00:00+0000 reach 412 views 598 reactions 11 clicks 31`]);
	assert.ok(graph.seen.every(({ path }) => !path.includes("/media")), "the other network is asked nothing");
	const instagram = await run("shop", "stats", "--network", "instagram");
	assert.deepEqual(instagram.out.split("\n"), ["instagram 17895695668004550 2026-12-09T22:36:43+0000 reach 321 views 654 likes 12 comments 3 shares 2 saved 5 interactions 22"]);
	assert.equal(await refusal(run("site", "stats", "--network", "instagram")), "project site names no instagram in its marketingMeta.project(...); its Facebook Page alone");
	const empty = await load(t, (await fakeGraph(t)).url);
	assert.equal((await empty("shop", "stats")).out, "no posts");
	assert.equal((await run("shop", "stats", "--network", "x")).code, 2, "a wrong network is usage");
});

test("a post with no data yet is all zeros, never a crash: Meta answers an empty data set, not 0", async (t) => {
	const graph = await fakeGraph(t, { posts: [POSTS[0] ?? { id: "", created_time: "", permalink_url: "" }] });
	graph.scripted.set("post-insights", { status: 200, body: { data: [] } });
	const run = await load(t, graph.url);
	assert.equal((await run("shop", "stats", "--network", "facebook")).out, `facebook ${PAGE.id}_2 2026-12-08T09:00:00+0000 reach 0 views 0 reactions 0 clicks 0`);
});

test("a deprecated metric gets Meta's invalid-metric error in one line, and a Page token without the insights permissions names each", async (t) => {
	const graph = await fakeGraph(t, { posts: POSTS, media: MEDIA });
	const run = await load(t, graph.url);
	graph.scripted.set("post-insights", graphError(400, 100, "(#100) The value must be a valid insights metric", undefined, undefined, {}));
	assert.equal(await refusal(run("shop", "stats", "--network", "facebook")), `instance (unnamed): error 100 for the stats of shop's post ${PAGE.id}_2: (#100) The value must be a valid insights metric`);
	graph.scripted.delete("post-insights");
	graph.scripted.set("post-insights", graphError(403, 200, "(#200) Requires read_insights"));
	assert.match(await refusal(run("shop", "stats", "--network", "facebook")), /the token lacks read_insights: grant it in Graph API Explorer/);
	graph.scripted.delete("post-insights");
	graph.scripted.set("instagram-media-insights", graphError(403, 10, "(#10) Application does not have permission for this action"));
	assert.match(await refusal(run("shop", "stats", "--network", "instagram")), /the token lacks instagram_manage_insights: grant it in Graph API Explorer/);
});
