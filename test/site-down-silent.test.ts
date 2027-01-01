import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { test } from "node:test";
import { fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { orchestration } from "@arthur/orchestration";
import { uptime } from "@arthur/uptime";

// AR0929: uptime beside the real orchestration, on one fake host: the chat uptime's notices go to is the one orchestration lists,
// and the key they carry is the one its silent mode lets through. A plugin's own tests never load another plugin; this one,
// outside every package, loads both, uptime first, as a config may list them.

test("with silent mode on, at night, the down and the up notice of a site are let through, to its project's lead's chat or the main place; every other notice is held", async (t) => {
	let status = 500;
	const http = createServer((_, response) => void response.writeHead(status).end());
	await once(http.listen(0, "127.0.0.1"), "listening");
	t.after(() => (http.closeAllConnections(), http.close()));
	const url = (name: string) => `http://127.0.0.1:${(http.address() as AddressInfo).port}/${name}`;

	const fake = fakeHost({ name: "orchestration", root: gitRepository(null), now: new Date("2026-01-01T23:00:00Z"), quietHours: { from: "22:00", to: "07:30" } });
	const lead = { chat: { plugin: "telegram", instance: "shop-bot", place: "4" }, agents: { ads: { chat: { plugin: "telegram", instance: "ads-bot", place: "5" } } } };
	const project = (name: string, prefix: string, pieces: object) => ({ name, prefix, path: temporaryFolder(), folder: join(fake.host.folder, name), pieces: { ...pieces, ...uptime.project([{ url: url(name), everySeconds: 1 }]) } });
	fake.provide("projects", () => [project("shop", "SH", { orchestration: lead }), project("docs", "DC", {})]);
	const sites = uptime({ probes: [] });
	await fake.setup({ setup: (host) => sites.setup({ ...host, options: { probes: [] } }) });
	await fake.setup(orchestration());

	const silent = async (verb: string) => {
		const logged = t.mock.method(console, "log", () => {});
		await fake.commands.find((command) => command.name === "silent")?.run({ args: [verb], project: undefined });
		logged.mock.restore();
		return String(logged.mock.calls[0]?.arguments[0]);
	};
	assert.match(await silent("on"), /^silent: on until /);
	// What a channel sends: each notice for which `coordinator.silent` does not answer true, as telegram and discord ask it.
	const sent: Record<string, unknown>[] = [];
	fake.host.events.on("notice", (event) => void (fake.call("coordinator.silent", event.data) !== true && sent.push(event.data as Record<string, unknown>)));
	fake.emit("notice", { text: "machine gpu: offline" });
	await sites.start?.();
	t.after(() => sites.stop?.());
	await until("both down notices", () => sent.length >= 2);
	status = 200;
	await until("both up notices", () => sent.length >= 4);

	const to = (name: string) => sent.filter(({ text }) => String(text).includes(`(project ${name})`)).map(({ text, channel, instance, place }) => [/ (is down|answers again)\b/.exec(String(text))?.[1], channel, instance, place]);
	assert.deepEqual(to("shop"), [["is down", "telegram", "shop-bot", "4"], ["answers again", "telegram", "shop-bot", "4"]]);
	assert.deepEqual(to("docs"), [["is down", undefined, undefined, undefined], ["answers again", undefined, undefined, undefined]]);
	assert.equal(sent.length, 4, "the machine's notice is held");
	assert.equal(await silent("off"), "silent: off, meanwhile: 1 notice held:\n- machine gpu: offline");
});
