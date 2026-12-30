import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { takeLock } from "@arthur/core/lock";
import { NAME } from "./ads-brief.ts";
import { whereCampaign } from "./ads-campaign.ts";

// One process at a time creates, adds an ad to or discards a campaign (AR0885): it holds the campaign's lock from before it
// reads the record until it ends, so two of them never post the same object twice. The lock is `<campaign>.lock` beside the
// campaign's folder, not in it: a discard and a refused claim of names (ads-names.ts) remove that folder whole.

// A name the user gave, held to a name's shape before any path is made of it.
export function checkName(name: string): void {
	if (!NAME.test(name)) throw new Error(`${name} is not a campaign name; arthur meta ads status lists them`);
}

export async function holding<T>(folder: string, project: string, name: string, run: () => Promise<T>): Promise<T> {
	checkName(name);
	const path = `${whereCampaign(folder, project, name)}.lock`;
	mkdirSync(dirname(path), { recursive: true });
	const lock = takeLock(path);
	if ("heldBy" in lock) throw new Error(`campaign ${project}/${name} is in use by another arthur (pid ${lock.heldBy}): run this again once it is done`);
	try {
		return await run();
	} finally {
		lock.release();
	}
}
