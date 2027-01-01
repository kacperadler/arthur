import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
import { schedule } from "../src/schedule.ts";

// AR0927: an agent's session schedules no worker on no ticket; the owner's own terminal does.

const [APPROVED, PLANNING] = ["spec/features/SH0001-cart/ticket.md", "spec/features/SH0002-logo/ticket.md"];
// Tasks that name no file in a ticket's folder: no `Ticket:`, the path without it or past the closing backtick, and files of no ticket.
const LOOSE = ["Fix the cart.", `Fix ${APPROVED}`, "Ticket:", `NoTicket: ${APPROVED}`, `Ticket: \`README.md\`/${APPROVED}`, ...["README.md", "spec/features/SH0001-cart.md", "spec/features/SH001-x/ticket.md", "myspec/features/SH0001-cart/ticket.md"].map((path) => `Ticket: ${path}`)];
const ON_TICKET = [`Ticket: ${APPROVED}`, `Fix it.\nTicket: \`${APPROVED}\`.`, `Ticket: README.md\nTicket: ${APPROVED}`, `Ticket: ./${APPROVED}`];
const REFUSED = {
	message: "cannot add fix: an agent schedules a worker only on an approved ticket, named on a line Ticket: spec/features/<id>-<slug>/ticket.md, and the task names no file in a ticket's folder: make a ticket with arthur ticket new '<title>', get it approved, then add the entry on it",
};

// The plugin on a fake host with the project `shop`, the process being `actor`'s, as orchestration answers it.
async function load(t: TestContext, actor: string | undefined) {
	const board = [APPROVED, PLANNING].map((path, index) => ({ id: `SH000${index + 1}`, title: "Fix", status: index === 0 ? "planned" : "planning", path, updated: "2026-01-01T00:00:00.000Z" }));
	const root = gitRepository({ "spec/build.json": JSON.stringify(board), [APPROVED]: "# Cart\n", [PLANNING]: "# Logo\n" }, join(temporaryFolder(), "shop"));
	const file = join(temporaryFolder(), "schedule.json");
	const plugin = schedule({ file });
	const fake = fakeHost({ name: "schedule", options: plugin.options, now: new Date("2026-01-01T08:00:00Z"), root });
	fake.provide("projects", () => [{ name: "shop", path: root, prefix: "SH" }]);
	// Another plugin that provides `actor`, asked first, answers nothing, as t3code outside T3 Code.
	fake.host.provide("actor", () => undefined);
	fake.provide("actor", () => (actor === undefined ? undefined : { actor, on: [] }));
	await fake.setup(plugin);
	t.after(() => plugin.stop?.());
	t.mock.method(console, "log", () => {});
	const command = fake.commands.find((each) => each.name === "schedule");
	return {
		fake,
		plugin,
		file,
		add: (id: string, ...args: string[]) => command?.run({ args: ["add", id, "09:00", ...args], project: undefined }),
		jobs: () => JSON.parse(readFileSync(file, "utf8")).map((entry: { readonly job?: unknown }) => entry.job),
	};
}

for (const [who, actor] of [["the coordinator's", "coordinator"], ["a project agent's", "agent:shop"], ["a role agent's", "agent:shop/app"]] as const)
	test(`from ${who} session schedule add refuses a worker on no ticket, its kind named or left out, before the file is there; one on a ticket, another kind and a message go in`, async (t) => {
		const box = await load(t, actor);
		for (const task of LOOSE) {
			assert.throws(() => box.add("fix", "--task", task), REFUSED, task);
			assert.throws(() => box.add("fix", "--task", task, "--kind", "worker"), REFUSED, `${task}, the kind named`);
		}
		assert.equal(existsSync(box.file), false);
		for (const [index, task] of ON_TICKET.entries()) assert.equal(box.add(`on-${index}`, "--task", task), 0, task);
		assert.equal(box.add("audit", "--task", "Audit the code.", "--kind", "audit"), 0);
		assert.equal(box.add("note", "--message", "Fix the cart."), 0);
		assert.deepEqual(box.jobs(), [...ON_TICKET.map((task) => ({ task })), { task: "Audit the code.", kind: "audit" }, undefined]);
	});

test("from the owner's own terminal schedule add takes a worker on no ticket, with orchestration loaded", async (t) => {
	const box = await load(t, undefined);
	assert.equal(box.add("fix", "--task", "Fix the cart."), 0);
	assert.equal(box.add("named", "--task", "Ticket: README.md", "--kind", "worker"), 0);
	assert.deepEqual(box.jobs(), [{ task: "Fix the cart." }, { task: "Ticket: README.md", kind: "worker" }]);
});

test("an entry an agent added on a ticket not approved is refused when it starts, and no job is made", async (t) => {
	const box = await load(t, "coordinator");
	assert.equal(box.add("logo", "--task", `Ticket: ${PLANNING}`), 0);
	// The sweep `arthur run` makes at its start, first before the entry's time, then at it.
	for (const at of ["2026-01-01T08:59:00Z", "2026-01-01T09:00:00Z"]) {
		box.fake.setNow(new Date(at));
		await box.plugin.start?.();
		await box.plugin.stop?.();
	}
	const messages = () => box.fake.emitted.filter((event) => event.name === "coordinator-message").map((event) => (event.data as { readonly text: string }).text);
	await until("the refusal's message", () => messages().length === 1);
	assert.match(messages()[0] ?? "", /^\[scheduled logo\] Its job \(kind worker\) did not start: refused by core: SH0002 is planning, which cannot move to in-progress; /);
	assert.deepEqual(box.fake.host.jobs.list(), []);
});
