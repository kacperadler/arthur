import { join } from "node:path";
import { takeLock } from "@arthur/core/lock";
import { type Draft, lockDraft, type Network, readDraft, where, writeDraft } from "./drafts.ts";

// One process at a time works on a draft (AR0884): a command that sends, edits, drops or unschedules it, or the slot timer
// of `arthur run`, holds `send.lock` beside `draft.json` from before it reads the draft until the end is recorded. The lock
// names the live process that holds it, so a network still `publishing` under a lock nobody alive holds was left by one that
// was killed, and becomes `unknown`: Meta may have taken the post. docs/commands/meta.md.

const lockOf = (folder: string, project: string, n: string) => join(where(folder, project, n), "send.lock");
const sending = (draft: Draft): readonly Network[] => draft.networks.filter((network) => draft.states[network]?.state === "publishing");

// `facebook and instagram`, and the slot one of them has.
function on(draft: Draft, networks: readonly Network[]): readonly [string, string] {
	const at = networks.map((network) => draft.states[network]?.at).find((each) => each !== undefined);
	return [networks.join(" and "), at === undefined ? "" : `, its slot ${at}`];
}

export function draftAt(folder: string, project: string, n: string): Draft {
	const draft = readDraft(folder, project, n);
	if (draft === undefined) throw new Error(`draft ${project}/${n} does not exist; arthur meta drafts lists them`);
	return draft;
}

// `run` with the draft as it is, no other process changing it until `run` ends. Refused while a live one holds it (`cause`
// "busy"), and once when a killed one left it `publishing`, so what it may have posted is checked before anything else.
export async function holding<T>(folder: string, project: string, n: string, run: (draft: Draft) => T | Promise<T>): Promise<T> {
	const seen = draftAt(folder, project, n);
	const lock = takeLock(lockOf(folder, project, n));
	if ("heldBy" in lock) {
		const [networks, slot] = on(seen, sending(seen));
		const what = networks === "" ? `draft ${project}/${n} is in use by another arthur (pid ${lock.heldBy}): run this again once it is done` : `draft ${project}/${n} is publishing on ${networks} now${slot}: arthur meta drafts shows how it ended`;
		throw new Error(what, { cause: "busy" });
	}
	try {
		const { draft, stopped } = stop(folder, project, n);
		if (stopped !== undefined) throw new Error(stopped);
		return await run(draft);
	} finally {
		lock.release();
	}
}

// For a reader: what a killed process left `publishing` made `unknown`, and the line that says so; undefined when none did.
export function settle(folder: string, project: string, n: string): string | undefined {
	if (sending(draftAt(folder, project, n)).length === 0) return undefined;
	const lock = takeLock(lockOf(folder, project, n));
	if ("heldBy" in lock) return undefined;
	try {
		return stop(folder, project, n).stopped;
	} finally {
		lock.release();
	}
}

// The caller holds `send.lock`, so whoever left a network `publishing` is dead. A reel's video id stays, for `delete`.
function stop(folder: string, project: string, n: string): { readonly draft: Draft; readonly stopped?: string } {
	return lockDraft(folder, project, n, () => {
		const draft = draftAt(folder, project, n);
		const left = sending(draft);
		if (left.length === 0) return { draft };
		const line = "Arthur stopped while it was publishing it";
		const unknown = left.map((network) => [network, { ...draft.states[network], state: "unknown", key: undefined, line }]);
		writeDraft(folder, project, n, { ...draft, states: { ...draft.states, ...Object.fromEntries(unknown) } });
		const [networks, slot] = on(draft, left);
		return { draft, stopped: `draft ${project}/${n} is unknown on ${networks}${slot}: ${line}; check arthur meta posts and arthur meta scheduled before publishing again` };
	});
}
