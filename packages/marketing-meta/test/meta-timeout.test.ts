import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import type { Draft } from "../src/drafts.ts";
import { TIMEOUT_SECONDS } from "../src/graph-api.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { fakeGraph, PAGE, TOKEN } from "./fake-graph.ts";

// A write Meta never answers in TIMEOUT_SECONDS (spec/roadmap.md, entry 123): the post may already be live, so it is
// recorded `unknown`, never `failed`, and a new yes is asked only after `arthur meta posts` was checked - recording
// `failed` would invite the owner to approve the same post again and publish it twice. This test really waits the
// client's 30 s (`AbortSignal.timeout` cannot be faked), so it lives in its own file, away from the fast tiers.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const PROJECTS = [{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id }) }];

// The plugin on a fake host, `decision.owner` letting every decision through; `run` runs `arthur meta`.
async function load(t: TestContext, url: string) {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	fake.provide("projects", () => PROJECTS);
	fake.provide("decision.owner", () => "");
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	return {
		state: (n: string) => (JSON.parse(readFileSync(join(fake.host.folder, "drafts", "shop", n, "draft.json"), "utf8")) as Draft).states.facebook,
		async run(...args: string[]) {
			const log = t.mock.method(console, "log", () => {});
			try {
				return await command?.run({ args, project: "shop" });
			} finally {
				log.mock.restore();
			}
		},
	};
}

test("a write that gets no answer in 30 s is recorded unknown, never failed, and nothing retries on its own", async (t) => {
	const graph = await fakeGraph(t);
	const { run, state } = await load(t, graph.url);
	const text = join(temporaryFolder(), "slow.txt");
	writeFileSync(text, "Slow post");
	assert.equal(await run("draft", "new", "--networks", "facebook", "--text-file", text), 0);
	graph.scripted.set("feed", "hang");
	const line = `instance (unnamed): no answer in ${TIMEOUT_SECONDS} s from ${graph.url} for the post of shop/1`;
	await assert.rejects(run("publish", "1", "--decision", "SH-D1"), { message: `${line}; facebook recorded unknown on draft shop/1: nothing retries on its own; check arthur meta posts before asking again` });
	assert.deepEqual(state("1"), { state: "unknown", line });
});
