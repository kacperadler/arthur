import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { marketingMeta } from "../src/marketing-meta.ts";
import { fakeGraph, PAGE, TOKEN } from "./fake-graph.ts";

// Entry 133: a reel's processing is read a bounded number of times, then the reel Meta took stays published, saying so.
// This really waits the reads' 27 s, so it lives in its own file, beside the other tiers.

test("a reel still processing after 10 reads is published, saying Meta was still processing it", async (t) => {
	const graph = await fakeGraph(t, { processing: ["in_progress"] });
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: graph.url, uploadUrl: graph.url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: { ARTHUR_MARKETING_META_TOKEN: TOKEN } });
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id }) }]);
	fake.provide("decision.owner", () => "");
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	const video = join(temporaryFolder(), "reel.mp4");
	writeFileSync(video, Buffer.from("\0\0\0\u0014ftypisom frames"));
	const lines: string[] = [];
	t.mock.method(console, "log", (line: string) => void lines.push(line));
	const run = (...args: string[]) => command?.run({ args, project: "shop" });
	await run("draft", "new", "--kind", "reel", "--networks", "facebook", "--video", video);
	assert.equal(await run("publish", "1", "--decision", "SH-D1"), 0);
	assert.equal(graph.seen.filter((each) => each.query.fields === "status").length, 10);
	assert.match(lines.at(-1) ?? "", /^facebook: published reel \d+ https:\/\/www\.facebook\.com\/reel\/\d+\/ \(Meta was still processing it after 10 reads, 3 s apart\)$/);
});
