import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { pathToFileURL } from "node:url";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import type { Draft, NetworkState } from "../src/drafts.ts";
import { slotSweeper } from "../src/instagram-slots.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { fakeGraph, graphError, MEDIA, PAGE, PHOTO, TOKEN } from "./fake-graph.ts";

// A draft being sent (AR0884) on the fake host, against the fake Graph API: each network sent to is `publishing` before the
// first request, no other command and no slot timer changes the draft until the send ends, and what a killed command left
// becomes `unknown`. The live and the killed command are a process of their own. docs/commands/meta.md.

const IG = PAGE.instagram?.id ?? "";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from("ftypisom"), Buffer.from("frames")]);
const SLOT = "2026-12-20T17:00Z";
const LINE = "Arthur stopped while it was publishing it";
const CHECK = `${LINE}; check arthur meta posts and arthur meta scheduled before publishing again`;

// The plugin on a fake host at 2026-12-14T12:00:00Z, its uploadUrl the fake's too. `hold(route)` keeps that route's answer
// back: `asked` waits for its request, `answer` lets it go. `other` runs `arthur meta publish 1` in a process of its own.
async function load(t: TestContext) {
	const graph = await fakeGraph(t);
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: graph.url, uploadUrl: graph.url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: { ARTHUR_MARKETING_META_TOKEN: TOKEN }, now: new Date("2026-12-14T12:00:00Z") });
	const piece = { page: PAGE.id, instagram: IG };
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", pieces: marketingMeta.project(piece) }]);
	const uses: unknown[] = [];
	fake.provide("decision.owner", (use: unknown) => (uses.push(use), ""));
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	const run = async (...args: string[]) => {
		const logs: string[] = [];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		try {
			return { code: await command?.run({ args, project: "shop" }), out: logs.join("\n") };
		} finally {
			log.mock.restore();
		}
	};
	const fixtures = temporaryFolder();
	let wrote = 0;
	const file = (bytes: string | Buffer) => {
		const path = join(fixtures, `fixture-${++wrote}`);
		writeFileSync(path, bytes);
		return path;
	};
	const folder = join(fake.host.folder, "drafts", "shop", "1");
	const written = () => readFileSync(join(folder, "draft.json"), "utf8");
	const instance = { name: undefined, label: "(unnamed)", tokenEnv: "ARTHUR_MARKETING_META_TOKEN", base: graph.url, uploads: { origin: new URL(graph.url).origin, version: "v27.0" }, token: TOKEN, hide: [TOKEN] };
	return {
		graph,
		run,
		uses,
		file,
		folder,
		written,
		setNow: fake.setNow,
		states: () => (JSON.parse(written()) as Draft).states,
		put: (states: Readonly<Record<string, NetworkState>>) => writeFileSync(join(folder, "draft.json"), JSON.stringify({ ...(JSON.parse(written()) as Draft), states })),
		sweep: slotSweeper(fake.host, [{ name: "shop", instance, piece }]),
		told: () => fake.emitted.filter(({ name }) => name === "coordinator-message" || name === "notice").map(({ name, data }) => [name, data]),
		draft: (networks: string, ...more: string[]) => run("draft", "new", "--networks", networks, "--text-file", file("The approved text"), ...more),
		hold(route: string) {
			const { promise, resolve } = Promise.withResolvers<void>();
			let asks = 0;
			graph.scripted.set(route, { after: () => (asks++, promise) });
			return { asked: () => until(`a request to ${route}`, () => asks > 0), answer: resolve };
		},
		other() {
			const script = [
				`import { writeCommand } from ${JSON.stringify(pathToFileURL(join(import.meta.dirname, "..", "src", "meta-writes.ts")).href)};`,
				`const host = { folder: ${JSON.stringify(fake.host.folder)}, call: () => "", clock: { now: () => new Date("2026-12-14T12:00:00Z"), timeZone: "UTC" } };`,
				`await writeCommand(host, ${JSON.stringify(instance)}, ${JSON.stringify(piece)}, "shop", "publish", ["1"], new Map([["--decision", "SH-D1"]]));`,
			].join("\n");
			const child = spawn(process.execPath, ["--input-type=module", "-e", script], { stdio: "inherit" });
			t.after(() => child.kill("SIGKILL"));
			return { child, exited: once(child, "exit") };
		},
	};
}

async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	return error.message;
}

const SCHEDULE = ["schedule", "1", "--at", "2026-12-20T17:00"];
const REEL = ["--kind", "reel"];

// What is sent, the route its first or a later request waits on, where the draft then is `publishing`, and its end.
const SENDS: readonly { readonly what: string; readonly networks: string; readonly verb: readonly string[]; readonly route: string; readonly on: string; readonly ends: readonly (string | undefined)[] }[] = [
	{ what: "a Facebook post", networks: "facebook", verb: ["publish", "1"], route: "feed", on: "facebook now", ends: ["published", undefined] },
	{ what: "a scheduled Facebook post", networks: "facebook", verb: SCHEDULE, route: "feed", on: `facebook now, its slot ${SLOT}`, ends: ["scheduled", undefined] },
	{ what: "a reel, before its video id", networks: "facebook", verb: ["publish", "1"], route: "reels-start", on: "facebook now", ends: ["published", undefined] },
	{ what: "a reel, at its finish", networks: "facebook", verb: ["publish", "1"], route: "reels-finish", on: "facebook now", ends: ["published", undefined] },
	{ what: "a scheduled reel, at its finish", networks: "facebook", verb: SCHEDULE, route: "reels-finish", on: `facebook now, its slot ${SLOT}`, ends: ["scheduled", undefined] },
	{ what: "an Instagram post", networks: "instagram", verb: ["publish", "1"], route: "page", on: "instagram now", ends: [undefined, "published"] },
	{ what: "both networks, Facebook first", networks: "facebook,instagram", verb: ["publish", "1"], route: "photos", on: "facebook and instagram now", ends: ["published", "published"] },
	{ what: "both networks, Instagram last", networks: "facebook,instagram", verb: ["publish", "1"], route: "media-publish", on: "instagram now", ends: ["published", "published"] },
	{ what: "both networks scheduled, Instagram's slot only kept", networks: "facebook,instagram", verb: SCHEDULE, route: "photos", on: `facebook now, its slot ${SLOT}`, ends: ["scheduled", "scheduled"] },
];

for (const { what, networks, verb, route, on, ends } of SENDS)
	test(`while ${what} is sent, an edit, a drop, a second publish, a schedule and an unschedule are refused and the draft stays as approved`, async (t) => {
		const { run, uses, file, folder, written, states, draft, hold, sweep, told } = await load(t);
		await draft(networks, ...(route.startsWith("reels") ? [...REEL, "--video", file(MP4)] : networks.includes("instagram") ? ["--picture", file(JPEG)] : []));
		const { asked, answer } = hold(route);
		const sent = run(...verb, "--decision", "SH-D1");
		await asked();
		const kept = written();
		uses.length = 0;
		const busy = `draft shop/1 is publishing on ${on}: arthur meta drafts shows how it ended`;
		for (const args of [["draft", "edit", "1", "--text-file", file("A new text nobody approved")], ["draft", "drop", "1"], ["publish", "1", "--decision", "SH-D2"], [...SCHEDULE, "--decision", "SH-D2"], ["unschedule", "1", "--decision", "SH-D2"]])
			assert.equal(await refusal(run(...args)), busy, args.join(" "));
		// A reader and the slot timer say or change nothing of a live send.
		assert.doesNotMatch((await run("drafts")).out, /unknown/);
		assert.match((await run("draft", "show", "1")).out, /^draft shop\/1\n/);
		await sweep();
		assert.deepEqual([written(), uses, told()], [kept, [], []], "the draft as it was, no decision used, no one told");
		answer();
		assert.equal((await sent).code, 0);
		assert.equal((JSON.parse(written()) as Draft).text, "The approved text");
		assert.deepEqual([states().facebook?.state, states().instagram?.state], ends);
		assert.equal(existsSync(join(folder, "send.lock")), false);
	});

test("a reel Meta took is published in the draft while its processing is read, and neither unschedule nor delete touches it until that ends", async (t) => {
	const { graph, run, file, draft, states, hold, uses } = await load(t);
	await draft("facebook", ...REEL, "--video", file(MP4));
	const { asked, answer } = hold("video-status");
	const sent = run(...SCHEDULE, "--decision", "SH-D1");
	await asked();
	const id = states().facebook?.id ?? "";
	assert.deepEqual(states().facebook, { state: "scheduled", id, at: SLOT });
	uses.length = 0;
	const busy = `draft shop/1 is in use by another arthur (pid ${process.pid}): run this again once it is done`;
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D2")), busy);
	assert.equal(await refusal(run("delete", "facebook", id, "--decision", "SH-D2")), busy);
	assert.deepEqual([uses, graph.seen.filter((each) => each.method === "DELETE")], [[], []]);
	answer();
	assert.equal((await sent).code, 0);
	assert.equal((await run("delete", "facebook", id, "--decision", "SH-D3")).out, `facebook ${id} deleted`);
	assert.deepEqual(states().facebook, { state: "draft" });
});

test("a reel's video is not deleted by its id while it goes up", async (t) => {
	const { graph, run, file, draft, states, hold } = await load(t);
	await draft("facebook", ...REEL, "--video", file(MP4));
	const { asked, answer } = hold("reels-finish");
	const sent = run("publish", "1", "--decision", "SH-D1");
	await asked();
	const id = states().facebook?.id ?? "";
	assert.deepEqual(states().facebook, { state: "publishing", id });
	assert.match(id, /^\d+$/);
	assert.equal(await refusal(run("delete", "facebook", id, "--decision", "SH-D2")), "draft shop/1 is publishing on facebook now: arthur meta drafts shows how it ended");
	assert.deepEqual(graph.seen.filter((each) => each.method === "DELETE"), []);
	answer();
	assert.equal((await sent).code, 0);
});

test("Facebook refused: Instagram, to which nothing went, is again what it was", async (t) => {
	const { graph, run, file, draft, states, put } = await load(t);
	await draft("facebook,instagram", "--picture", file(JPEG));
	graph.scripted.set("photos", graphError(400, 100, "Invalid parameter"));
	const was = { state: "failed" as const, line: "error 9004" };
	put({ facebook: { state: "draft" }, instagram: was });
	assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /facebook recorded failed/);
	assert.deepEqual([states().facebook?.state, states().instagram], ["failed", was]);
	// An Instagram post that already went keeps its id.
	const went = { state: "published" as const, id: MEDIA };
	put({ facebook: { state: "draft" }, instagram: went });
	assert.match(await refusal(run("publish", "1", "--decision", "SH-D2")), /facebook recorded failed/);
	assert.deepEqual(states().instagram, went);
});

test("the slot timer leaves an Instagram publish alone that a live command in another process is sending", async (t) => {
	const { graph, run, file, draft, states, hold, other, sweep, told, written } = await load(t);
	await draft("instagram", "--picture", file(JPEG));
	const { asked, answer } = hold("media-publish");
	const { exited } = other();
	await asked();
	const kept = written();
	assert.deepEqual(states().instagram, { state: "publishing" });
	for (const _ of [1, 2]) await sweep();
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D2")), "draft shop/1 is publishing on instagram now: arthur meta drafts shows how it ended");
	assert.deepEqual([written(), told()], [kept, []]);
	answer();
	assert.deepEqual(await exited, [0, null]);
	assert.equal(states().instagram?.id, MEDIA);
	assert.equal(graph.seen.filter((each) => each.path.endsWith("/media_publish")).length, 1);
});

test("a slot that comes due while an unschedule waits for Meta is left to it, without a word; one that cannot be sent is logged, and the sweep goes on", async (t) => {
	const { graph, run, file, folder, draft, states, hold, sweep, told, setNow } = await load(t);
	await draft("facebook,instagram", "--picture", file(JPEG));
	await run(...SCHEDULE, "--decision", "SH-D1");
	const kept = states();
	setNow(new Date("2026-12-20T16:59:59Z"));
	const { asked, answer } = hold("post");
	const back = run("unschedule", "1", "--decision", "SH-D2");
	await asked();
	setNow(new Date("2026-12-20T17:00:00Z"));
	const logged = t.mock.method(console, "error", () => {});
	await sweep();
	assert.deepEqual([states(), told(), logged.mock.callCount()], [kept, [], 0]);
	answer();
	assert.equal((await back).code, 0);
	assert.deepEqual(states(), { facebook: { state: "draft" }, instagram: { state: "draft" } });
	// A picture that cannot be read: a folder has its name.
	setNow(new Date("2026-12-14T12:00:00Z"));
	for (const _ of [2, 3]) await draft("instagram", "--picture", file(JPEG));
	for (const n of ["2", "3"]) await run("schedule", n, "--at", "2026-12-20T17:00", "--decision", "SH-D3");
	const picture = join(folder, "..", "2", "picture.jpg");
	rmSync(picture);
	mkdirSync(picture);
	setNow(new Date("2026-12-20T17:00:00Z"));
	await sweep();
	assert.deepEqual(logged.mock.calls.map((call) => String(call.arguments).replace(/EISDIR.*/, "EISDIR")), ["marketing-meta: draft shop/2's Instagram slot: EISDIR"]);
	assert.equal(graph.seen.filter((each) => each.path.endsWith("/media_publish")).length, 1, "draft 3 went");
});

test("drafts, draft show and a sweep write nothing in the folder of a draft nobody sends", async (t) => {
	const { run, folder, draft, sweep } = await load(t);
	await draft("facebook");
	const before = statSync(folder, { bigint: true }).mtimeNs;
	await run("drafts");
	await run("draft", "show", "1");
	await sweep();
	assert.equal(statSync(folder, { bigint: true }).mtimeNs, before, "a reader takes no lock another command would be refused for");
});

test("a killed command's publishing is unknown from the next command or sweep on, which says to check arthur meta posts first; a new yes then publishes", async (t) => {
	const { graph, run, uses, file, folder, draft, states, put, hold, other, sweep, told } = await load(t);
	await draft("facebook,instagram", "--picture", file(JPEG));
	const { asked } = hold("photos");
	const { child, exited } = other();
	await asked();
	child.kill("SIGKILL");
	await exited;
	graph.scripted.delete("photos");
	const left = states();
	assert.deepEqual(left, { facebook: { state: "publishing" }, instagram: { state: "publishing" } });
	assert.ok(existsSync(join(folder, "send.lock")), "the killed command's lock is left");
	graph.seen.length = 0;
	const stopped = `draft shop/1 is unknown on facebook and instagram: ${CHECK}`;
	const unknown = { facebook: { state: "unknown", line: LINE }, instagram: { state: "unknown", line: LINE } };
	for (const args of [["publish", "1"], ["publish", "1", "--decision", "SH-D2"], [...SCHEDULE, "--decision", "SH-D2"], ["unschedule", "1", "--decision", "SH-D2"], ["draft", "edit", "1", "--text-file", file("x")], ["draft", "drop", "1"]]) {
		put(left);
		assert.equal(await refusal(run(...args)), stopped, args.join(" "));
		assert.deepEqual(states(), unknown, args.join(" "));
	}
	put(left);
	assert.equal((await run("drafts")).out, `${stopped}\nshop/1 facebook:unknown instagram:unknown The approved text`);
	put(left);
	assert.deepEqual((await run("draft", "show", "1")).out.split("\n").slice(0, 5), [stopped, "draft shop/1", "networks: facebook, instagram", `facebook: unknown (${LINE})`, `instagram: unknown (${LINE})`]);
	put(left);
	await sweep();
	assert.deepEqual(states(), unknown);
	assert.deepEqual(told(), [["coordinator-message", { text: `marketing-meta: ${stopped}`, project: "shop" }], ["notice", { text: `marketing-meta: ${stopped}` }]]);
	await sweep();
	assert.equal(told().length, 2, "told once");
	assert.deepEqual([graph.seen, uses], [[], []], "nothing sent, no decision used");
	assert.deepEqual(readdirSync(folder).toSorted(), ["draft.json", "picture.jpg"]);
	assert.equal(await refusal(run("draft", "drop", "1")), "draft shop/1 is unknown on facebook: a scheduled, publishing, published or unknown draft is not edited or dropped");
	assert.equal((await run("publish", "1", "--decision", "SH-D3")).code, 0);
	assert.deepEqual([states().facebook?.id, states().instagram?.id], [`${PAGE.id}_${PHOTO}`, MEDIA]);
});

test("a killed reel keeps its video id and its slot, and delete removes what Meta holds of it", async (t) => {
	const { run, file, draft, states, put, hold, other } = await load(t);
	await draft("facebook", ...REEL, "--video", file(MP4));
	const { asked } = hold("reels-finish");
	const { child, exited } = other();
	await asked();
	child.kill("SIGKILL");
	await exited;
	const id = states().facebook?.id ?? "";
	put({ facebook: { state: "publishing", id, at: SLOT } });
	const stopped = `draft shop/1 is unknown on facebook, its slot ${SLOT}: ${CHECK}`;
	assert.equal(await refusal(run("delete", "facebook", id, "--decision", "SH-D2")), stopped);
	assert.deepEqual(states().facebook, { state: "unknown", id, at: SLOT, line: LINE });
	assert.equal((await run("delete", "facebook", id, "--decision", "SH-D2")).out, `facebook ${id} deleted`);
	assert.deepEqual(states().facebook, { state: "draft" });
});
