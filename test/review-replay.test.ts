import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fakeAgent, fakeHost, gitRepository, until } from "@arthur/core/testing";
import { delivery } from "@arthur/delivery";
import { reviewReplay } from "../packages/develop/src/review-replay.ts";

// AR0909: delivery does nothing with a replay's verdict. A plugin's own tests never load another plugin; this one, outside every
// package, runs develop's replay beside delivery, started as `arthur run` starts it, in a project that merges a PASS on its own.

const FOLDER = "spec/features/AC0001-shop";

test("a replay's FAIL is not handed back or filed, its PASS not merged, and neither moves the ticket, though its worker's job is still there", async (t) => {
	const board = [{ id: "AC0001", title: "Shop", status: "planned", path: `${FOLDER}/ticket.md`, updated: "2026-01-01T00:00:00Z" }];
	const root = gitRepository({ [`${FOLDER}/ticket.md`]: "# AC0001 - Shop\n", "spec/build.json": JSON.stringify(board) });
	const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-C", cwd, ...args], { encoding: "utf8" }).trim();
	const path = process.env.PATH;
	const agent = (message: string) => void (process.env.PATH = `${dirname(fakeAgent({ steps: [{ message }] }))}${delimiter}${path}`);
	const fake = fakeHost({ name: "delivery", root });
	fake.provide("projects", () => [{ name: "acme", path: root, prefix: "AC", pieces: delivery.project({ autoMerge: true }) }]);
	const plugin = delivery();
	t.after(async () => {
		process.env.PATH = path;
		await plugin.stop?.();
	});
	await fake.setup(plugin);
	const over = async (id: string) => {
		await until(`${id} to end`, () => fake.host.jobs.list().find((job) => job.id === id)?.state === "ended");
		fake.emit("job-ended", { id, kind: "review-replay", project: "acme", state: "ended", reason: "finished" });
	};
	agent("Done.");
	const worker = await fake.host.jobs.spawn({ task: `Ticket: ${FOLDER}/ticket.md` });
	await over(worker.id);
	writeFileSync(join(worker.worktree, "shop.ts"), "export const shop = 1;\n");
	git(worker.worktree, "add", "--all");
	git(worker.worktree, "commit", "--quiet", "-m", "shop");
	const replay = { ticket: "AC0001", commit: git(worker.worktree, "rev-parse", "HEAD"), main: git(root, "rev-parse", "HEAD"), expected: "PASS", words: [] } as const;
	await fake.setup({ setup: (host) => reviewReplay({ ...host, name: "develop" }, [replay]) });
	await plugin.start?.();
	const before = [git(root, "for-each-ref"), readdirSync(join(root, FOLDER)), fake.host.board.get("AC0001")];
	const command = fake.commands.find((each) => each.name === "review-replay");
	// A second FAIL last, so that what the first and the PASS set off had a whole run's time to show.
	for (const verdict of ["FAIL", "PASS", "FAIL"]) {
		agent(`Judged.\n\n${verdict}`);
		const out: string[] = [];
		t.mock.method(console, "log", (line: string) => void out.push(line));
		t.mock.method(console, "error", () => undefined);
		assert.equal(await command?.run({ args: [], project: undefined }), 0);
		t.mock.restoreAll();
		assert.match(out.join("\n"), new RegExp(`^AC0001 \\S+: expected PASS, got ${verdict}; `));
		const [id = ""] = fake.host.jobs.list().map((job) => job.id);
		await over(id);
		const wake = fake.collect("coordinator.wake", { id, kind: "review-replay", project: "acme", state: "ended", reason: "finished" }).filter((line) => line !== undefined);
		assert.equal(wake.length, 1, "delivery's wake says nothing of it");
		assert.match(String(wake[0]), /^A replay of an old review: .* File nothing, hand nothing back, merge nothing; /);
	}
	const kept = readdirSync(fake.host.folder);
	for (const name of ["reviews", "hand-backs", "merge-runs"]) assert.equal(kept.includes(name), false, name);
	assert.deepEqual([git(root, "for-each-ref"), readdirSync(join(root, FOLDER)), fake.host.board.get("AC0001")], before);
	assert.deepEqual(fake.host.jobs.list().map((job) => job.kind), ["review-replay", "review-replay", "review-replay", "worker"]);
	assert.equal(existsSync(join(dirname(fake.host.folder), "jobs", worker.id, "continue")), false, "the worker was not continued");
	assert.equal(readFileSync(join(dirname(fake.host.folder), "jobs", worker.id, "result"), "utf8"), "Done.");
});
