import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { type TestContext, test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";
import { type FakeHost, fakeHost, until } from "@arthur/core/testing";
import { inbox } from "../src/inbox.ts";
import { orchestration } from "../src/orchestration.ts";
import { STUCK_MS, stuckLines, watchdog } from "../src/watchdog.ts";
import { fakeTmux } from "./fake-tmux.ts";

// The watchdog of `arthur run` (AR0799, part d): orchestration's `messages.stuck` lines, the minute's tick that tells the owner
// over `channel.alert`, and the plugin that wires both.

const PATH = process.env.PATH ?? "";
const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000];
const NOW = new Date("2026-12-16T13:21:00Z");
const said = (text: string) => ({ channel: "discord", parts: [{ kind: "text", text, mime: "text/plain" }] });
const at = (fake: FakeHost, ms: number) => fake.host.clock.local(new Date(ms)).time;

// The orchestration's lines on a fake host at real time, its inbox not started unless `start`, its sweep on a mocked interval.
function lines(t: TestContext, start = false) {
	t.mock.timers.enable({ apis: ["setInterval"] });
	t.mock.method(console, "error", () => {});
	const fake = fakeHost({ name: "orchestration", now: new Date() });
	const box = inbox(fake.host, [{ name: "coordinator", folder: fake.host.folder }]);
	if (start) {
		box.start();
		t.after(() => box.stop());
	}
	const stuck = stuckLines(fake.host, [{ name: "coordinator", folder: fake.host.folder }], box);
	const time = (seq: number) => Date.parse(fake.host.events.read(seq)[0]?.time ?? "");
	return { fake, stuck, time, box, folder: fake.host.folder };
}

test("a message of the last day counts from 5 minutes on until no session's inbox queued, handed over or answered it; one that is no message never", (t) => {
	const { fake, stuck, time, folder } = lines(t);
	const first = fake.emit("message-received", said("Status?")).seq;
	fake.emit("message-received", { channel: "discord" });
	fake.setNow(new Date(time(first) + STUCK_MS));
	assert.deepEqual(stuck(), [], "5 minutes are not over 5 minutes");
	fake.setNow(new Date(time(first) + STUCK_MS + 1));
	assert.deepEqual(stuck(), [`1 message from you not delivered since ${at(fake, time(first))}`]);
	const second = fake.emit("message-received", said("And now?")).seq;
	fake.setNow(new Date(time(second) + STUCK_MS + 1));
	assert.deepEqual(stuck(), [`2 messages from you not delivered since ${at(fake, time(first))}`], "since the oldest");
	for (const [box, of] of [["queued", folder], ["turn", folder], ["answered", join(folder, "agents", "shop")]] as const) {
		mkdirSync(join(of, "inbox", box), { recursive: true });
		writeFileSync(join(of, "inbox", box, `${first}-${time(first)}`), "{}");
		assert.deepEqual(stuck(), [`1 message from you not delivered since ${at(fake, time(second))}`], box);
		rmSync(join(of, "inbox", box), { recursive: true });
	}
	fake.setNow(new Date(time(first) + DAY));
	assert.deepEqual(stuck(), [`2 messages from you not delivered since ${at(fake, time(first))}`], "a day old still counts");
	fake.setNow(new Date(time(second) + DAY + 1));
	assert.deepEqual(stuck(), [], "older than a day: answered/ may have dropped it");
});

test("only a retry takes a stuck message again, into received/, the cause its failure; a reply over 5 minutes in an outbox is a line too", (t) => {
	const { fake, stuck, time, folder } = lines(t);
	mkdirSync(join(folder, "inbox"));
	writeFileSync(join(folder, "inbox", "received"), "a file where the folder goes");
	const seq = fake.emit("message-received", said("Status?")).seq;
	fake.setNow(new Date(time(seq) + STUCK_MS + 1));
	const since = `1 message from you not delivered since ${at(fake, time(seq))}`;
	assert.deepEqual(stuck(), [since], "no retry: no cause yet");
	const [line] = stuck({ retry: true });
	assert.equal(line, `${since}, cause: EEXIST: file already exists, mkdir '${join(folder, "inbox", "received")}'`);
	assert.equal(stuck()[0], line, "the cause stays until the next retry");
	rmSync(join(folder, "inbox", "received"));
	assert.deepEqual(stuck({ retry: true }), [since], "taken into received/, which still waits to queue it");
	assert.deepEqual(stuck(), [since]);
	const now = fake.host.clock.now().getTime();
	mkdirSync(join(folder, "outbox"));
	for (const [ms, n] of [[now - STUCK_MS, 1], [now - STUCK_MS - 1, 2], [now - STUCK_MS - 2, 3]] as const) writeFileSync(join(folder, "outbox", `${ms}-00000${n}.json`), "{}");
	writeFileSync(join(folder, "outbox", `.${now - HOUR}-000004`), "{}");
	assert.deepEqual(stuck(), [since, `2 replies of coordinator not sent since ${at(fake, now - STUCK_MS - 2)}`]);
});

test("a pass over received/ that failed is the cause until one goes through; a retry asks for the pass again", async (t) => {
	const { fake, stuck, time, box, folder } = lines(t, true);
	mkdirSync(join(folder, "inbox"), { recursive: true });
	writeFileSync(join(folder, "inbox", "queued"), "a file where the folder goes");
	const seq = fake.emit("message-received", said("Status?")).seq;
	fake.setNow(new Date(time(seq) + STUCK_MS + 1));
	const line = await until("the failed pass", () => stuck()[0]?.includes("cause:") && stuck()[0]);
	const failure = `EEXIST: file already exists, mkdir '${join(folder, "inbox", "queued")}'`;
	assert.equal(line, `1 message from you not delivered since ${at(fake, time(seq))}, cause: ${failure}`);
	assert.equal(box.failure(), failure);
	rmSync(join(folder, "inbox", "queued"));
	stuck({ retry: true });
	assert.deepEqual(await until("queued", () => stuck().length === 0 && stuck()), []);
	assert.equal(box.failure(), "", "a pass that went through clears it");
});

// The watchdog alone: the test answers `messages.stuck` with `answer` and takes `channel.alert`, its clock at NOW in UTC.
function dog(t: TestContext) {
	t.mock.timers.enable({ apis: ["setInterval"] });
	const errors = t.mock.method(console, "error", () => {});
	const fake = fakeHost({ name: "orchestration", now: NOW });
	const state = { answer: [] as unknown, asked: [] as unknown[], alerts: [] as string[], refuse: "" as "" | "reject" | "throw", pending: undefined as PromiseWithResolvers<void> | undefined };
	fake.provide("messages.stuck", (asked: unknown) => {
		state.asked.push(asked);
		if (state.answer instanceof Error) throw state.answer;
		return state.answer;
	});
	fake.provide("channel.alert", (text: string) => {
		state.alerts.push(text);
		if (state.refuse === "throw") throw new Error("channel.alert: expected a text");
		if (state.refuse === "reject") return Promise.reject(new Error("POST /channels/{id}/messages: 503"));
		return state.pending?.promise;
	});
	const watch = watchdog(fake.host, [{ name: "coordinator", folder: fake.host.folder }]);
	watch.start();
	t.after(() => watch.stop());
	// One minute on: the clock at `ms` after NOW, the interval's tick, and every promise it began settled.
	const minute = async (ms: number) => {
		fake.setNow(new Date(NOW.getTime() + ms));
		t.mock.timers.tick(MINUTE);
		await nextTurn();
	};
	return { fake, state, minute, watch, errors: () => errors.mock.calls.map((call) => String(call.arguments[0])) };
}

test("the watchdog asks every minute with retry; tells at the first stuck line, again only an hour after the last told, and once when all is clear", async (t) => {
	const { state, minute } = dog(t);
	t.mock.timers.tick(MINUTE - 1);
	assert.deepEqual(state.asked, [], "nothing before the minute");
	await minute(0);
	assert.deepEqual([state.asked, state.alerts], [[{ retry: true }], []], "nothing stuck, nothing told");
	state.answer = ["1 message from you not delivered since 13:21, cause: ENOSPC", 7];
	await minute(MINUTE);
	assert.deepEqual(state.alerts, ["Arthur is stuck: 1 message from you not delivered since 13:21, cause: ENOSPC"]);
	state.answer = ["3 messages from you not delivered since 13:21", "1 Discord message not sent since 13:25"];
	await minute(MINUTE + HOUR - 1);
	assert.equal(state.alerts.length, 1, "not again within the hour");
	await minute(MINUTE + HOUR);
	assert.deepEqual(state.alerts.at(-1), "Arthur is stuck: 3 messages from you not delivered since 13:21; 1 Discord message not sent since 13:25");
	state.answer = "not a list";
	await minute(2 * HOUR);
	assert.deepEqual(state.alerts.at(-1), "Arthur works again: nothing is stuck any more (stuck since 13:22)");
	await minute(2 * HOUR + MINUTE);
	assert.equal(state.alerts.length, 3, "told once");
	state.answer = ["1 reply of coordinator not sent since 15:22"];
	await minute(2 * HOUR + 2 * MINUTE);
	assert.deepEqual(state.alerts.at(-1), "Arthur is stuck: 1 reply of coordinator not sent since 15:22", "a new stuck spell tells at once");
	assert.equal(state.asked.length, 7);
});

test("an alert that fails is tried at the next minute; one under way holds the next tick; a provider that throws is a line naming it; a tick that throws is a line", async (t) => {
	const { fake, state, minute, errors } = dog(t);
	state.answer = new Error("outbox unreadable");
	state.refuse = "reject";
	await minute(0);
	assert.deepEqual(state.alerts, ["Arthur is stuck: test: messages.stuck failed: outbox unreadable"]);
	assert.ok(errors().includes("orchestration: watchdog: test's channel.alert failed: POST /channels/{id}/messages: 503"), errors().join("\n"));
	state.refuse = "";
	state.pending = Promise.withResolvers<void>();
	await minute(MINUTE);
	assert.equal(state.alerts.length, 2, "tried again");
	await minute(2 * MINUTE);
	assert.equal(state.asked.length, 2, "the tick under way holds the next");
	state.pending.resolve();
	await nextTurn();
	await minute(3 * MINUTE);
	assert.deepEqual([state.asked.length, state.alerts.length], [3, 2], "taken: not again within the hour");
	state.answer = [];
	state.refuse = "throw";
	await minute(4 * MINUTE);
	assert.ok(errors().includes("orchestration: watchdog: test's channel.alert failed: channel.alert: expected a text"), errors().join("\n"));
	state.refuse = "reject";
	await minute(5 * MINUTE);
	state.refuse = "";
	await minute(6 * MINUTE);
	assert.deepEqual(state.alerts.slice(2), Array(3).fill("Arthur works again: nothing is stuck any more (stuck since 13:21)"), "works again is tried until taken");
	await minute(7 * MINUTE);
	assert.equal(state.alerts.length, 5);
	// silent.json a folder: the read throws, the tick is one line, and the next tick runs.
	mkdirSync(join(fake.host.folder, "silent.json"));
	state.answer = ["1 message from you not delivered since 13:29"];
	await minute(8 * MINUTE);
	assert.ok(errors().some((line) => line.startsWith("orchestration: watchdog: EISDIR")), errors().join("\n"));
	rmSync(join(fake.host.folder, "silent.json"), { recursive: true });
	await minute(9 * MINUTE);
	assert.deepEqual([state.asked.length, state.alerts.at(-1)], [9, "Arthur is stuck: 1 message from you not delivered since 13:29"]);
});

test("while silent is on, the alert says how many replies it held since it went on; stopped, no tick; without any channel.alert, the line is on stderr once an hour", async (t) => {
	const { fake, state, minute, watch, errors } = dog(t);
	writeFileSync(join(fake.host.folder, "silent.json"), JSON.stringify({ since: NOW.toISOString(), seq: 0, work: "AR0799" }));
	mkdirSync(join(fake.host.folder, "outbox", "held"), { recursive: true });
	for (const ms of [NOW.getTime() - 1, NOW.getTime(), NOW.getTime() + 1]) writeFileSync(join(fake.host.folder, "outbox", "held", `${ms}-000001.json`), "{}");
	state.answer = ["1 message from you not delivered since 13:21"];
	await minute(0);
	assert.deepEqual(state.alerts, ["Arthur is stuck: 1 message from you not delivered since 13:21; silent mode is on: 2 replies held"]);
	watch.stop();
	await minute(HOUR);
	assert.equal(state.asked.length, 1, "stopped: no tick");
	const alone = fakeHost({ name: "orchestration", now: NOW });
	alone.provide("messages.stuck", () => ["1 message from you not delivered since 13:21"]);
	const quiet = watchdog(alone.host, []);
	quiet.start();
	for (const ms of [0, HOUR - 1, HOUR]) {
		alone.setNow(new Date(NOW.getTime() + ms));
		t.mock.timers.tick(MINUTE);
		await nextTurn();
	}
	quiet.stop();
	assert.equal(errors().filter((line) => line === "orchestration: watchdog: Arthur is stuck: 1 message from you not delivered since 13:21").length, 2, "at the first minute, and an hour on, none between");
});

// The plan's case: an owner's message whose inbox write fails (`received` made a file), through the plugin `arthur run` starts.
test("arthur run's watchdog tells the owner over channel.alert of a message not delivered within 5 minutes, retries it, and says when it works again", async (t) => {
	const tmux = fakeTmux();
	process.env.PATH = `${tmux.bin}${delimiter}${PATH}`;
	t.mock.timers.enable({ apis: ["setInterval"] });
	t.mock.method(console, "log", () => {});
	t.mock.method(console, "error", () => {});
	const options = { coordinator: { exitWaitSeconds: 1, restartDelaySeconds: 1, tmux: { session: "coord", socket: `arthur-test-${process.pid}-watchdog` } } };
	const fake = fakeHost({ name: "orchestration", options, now: new Date() });
	const plugin = orchestration(options);
	t.after(async () => {
		try {
			await plugin.stop?.();
		} finally {
			tmux.end();
			process.env.PATH = PATH;
		}
	});
	await fake.setup(plugin);
	const alerts: string[] = [];
	fake.provide("channel.alert", (text: string) => void alerts.push(text));
	const { folder } = fake.host;
	mkdirSync(join(folder, "inbox"));
	writeFileSync(join(folder, "inbox", "received"), "a file where the folder goes");
	await plugin.start?.();
	const event = fake.emit("message-received", said("Are you there?"));
	const time = Date.parse(event.time);
	const minute = async (ms: number) => {
		fake.setNow(new Date(time + ms));
		t.mock.timers.tick(MINUTE);
		await nextTurn();
	};
	await minute(STUCK_MS);
	assert.deepEqual(alerts, [], "not within 5 minutes");
	await minute(STUCK_MS + 1);
	assert.deepEqual(alerts, [`Arthur is stuck: 1 message from you not delivered since ${at(fake, time)}, cause: EEXIST: file already exists, mkdir '${join(folder, "inbox", "received")}'`]);
	rmSync(join(folder, "inbox", "received"));
	await minute(STUCK_MS + MINUTE);
	await until("the retry queued it", () => fake.collect<string[]>("messages.stuck")[0]?.length === 0);
	await minute(STUCK_MS + 2 * MINUTE);
	assert.deepEqual(alerts.slice(1), [`Arthur works again: nothing is stuck any more (stuck since ${at(fake, time + STUCK_MS + 1)})`]);
	await plugin.stop?.();
	const asked: unknown[] = [];
	fake.provide("messages.stuck", (given: unknown) => void asked.push(given));
	await minute(STUCK_MS + 3 * MINUTE);
	assert.deepEqual(asked, [], "stopped: no tick");
});
