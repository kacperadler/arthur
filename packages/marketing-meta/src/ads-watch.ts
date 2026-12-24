import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";
import { readKept, whereCampaign } from "./ads-campaign.ts";
import { every } from "./ads-commands.ts";
import { adsView, call, field, text } from "./graph-api.ts";
import { amount, keptNames } from "./meta-ads.ts";
import type { Served } from "./meta-page.ts";

// The money watch (spec/roadmap.md, entry 128), only in `arthur run`: each hour, each started campaign's spend since its
// start against the piece's capPerCampaign, and its ads' effective_status. One notice at 80% of the cap; at 100% or more
// one notice and a coordinator-message to the project's agent proposing `ads end`; one notice per ad Meta disapproved.
// The two reads are apart: what Meta refuses of one holds back nothing the other tells (AR0860).
// What was told is kept in watch.json beside campaign.json, written by the watch alone, so it never writes over a
// command's record. Nothing is changed on Meta. docs/commands/meta.md.

// `near` and `reached` are told for one cap, `cap` in hundredths; another cap has nothing told.
type Told = { near: boolean; reached: boolean; cap: number | undefined; readonly disapproved: string[] };

// Meta's reasons for a disapproval, global and per placement (the adgroup-review-feedback reference), as one line.
export function feedback(ad: unknown, hide: readonly string[]): string {
	const review = field(ad, "ad_review_feedback");
	const specific = field(review, "placement_specific");
	const maps = [field(review, "global"), ...(typeof specific === "object" && specific !== null ? Object.values(specific) : [])];
	const reasons = maps.flatMap((map) => (typeof map === "object" && map !== null ? Object.entries(map).map(([key, said]) => `${text(key)}: ${text(said)}`) : []));
	const line = hide.reduce((kept, secret) => (secret === "" ? kept : kept.replaceAll(secret, "[token]")), reasons.join("; "));
	return line === "" ? "Meta gave no reason" : line.slice(0, 300);
}

// One pass over every served project's campaigns; a pass still waiting for Meta is not doubled, and a campaign Meta does
// not answer for is logged and read again in an hour, the others read all the same.
export function spendWatch(host: Host, served: readonly Served[]): () => Promise<void> {
	let busy = false;
	return async () => {
		if (busy) return;
		busy = true;
		try {
			for (const each of served) {
				if (each.piece.ads === undefined || each.instance.ads === undefined) continue;
				for (const name of keptNames(host.folder, each.name))
					await watch(host, each, name, each.piece.ads.capPerCampaign).catch((error: Error) => console.error(`marketing-meta: the money watch of ${each.name}/${name}: ${error.message}`));
			}
		} finally {
			busy = false;
		}
	};
}

async function watch(host: Host, { name: project, instance }: Served, name: string, capPerCampaign: number): Promise<void> {
	const kept = readKept(host.folder, project, name);
	if (kept?.state !== "started") return;
	const view = adsView(instance);
	const [which, id] = [`${project}/${name}`, kept.ids.campaign ?? ""];
	const path = join(whereCampaign(host.folder, project, name), "watch.json");
	const told = readTold(path);
	const before = JSON.stringify(told);
	const spending = async () => {
		// date_preset=maximum: without it Meta answers the last 30 days alone.
		const answer = await call(view, `${id}/insights`, { fields: "spend,account_currency", date_preset: "maximum" }, `the spend of ${which}`, "ads_read");
		const row = (field(answer, "data") as readonly unknown[] | undefined)?.[0];
		// In hundredths, the minor units of every currency the plugin takes.
		const [spent, cap] = [Math.round(Number(field(row, "spend") ?? 0) * 100), Math.round(capPerCampaign * 100)];
		// A file from before AR0860 names no cap: what it told stays told, unless the spend is under that mark, which a raised cap explains.
		const another = told.cap === undefined ? (told.reached && spent < cap) || (told.near && spent * 5 < cap * 4) : told.cap !== cap;
		if (another) told.near = told.reached = false;
		const money = (units: number) => amount(units, text(field(row, "account_currency")));
		const said = `marketing-meta: campaign ${which} has spent ${money(spent)}`;
		if (spent >= cap && !told.reached) {
			const reached = `${said}, its cap of ${money(cap)} (capPerCampaign) or more`;
			host.events.emit("notice", { text: `${reached}; Arthur changes nothing on Meta by itself` });
			host.events.emit("coordinator-message", { text: `${reached}. Propose to the owner to end it: arthur meta ads end ${name} --project ${project} prints the line to ask him with; after his yes run it with --decision <id>`, project });
			told.near = told.reached = true;
		} else if (spent * 5 >= cap * 4 && !told.near) {
			host.events.emit("notice", { text: `${said}, 80% or more of its cap of ${money(cap)} (capPerCampaign)` });
			told.near = true;
		}
		if (told.near || told.reached) told.cap = cap;
	};
	const disapproving = async () => {
		const ads = await every(view, `${id}/ads`, { fields: "name,effective_status,ad_review_feedback" }, `the ads of ${which}`, Object.keys(kept.ids.ads).length);
		for (const ad of ads) {
			const adId = String(field(ad, "id"));
			if (field(ad, "effective_status") !== "DISAPPROVED" || told.disapproved.includes(adId)) continue;
			const adName = Object.entries(kept.ids.ads).find(([, each]) => each === adId)?.[0] ?? text(field(ad, "name"));
			host.events.emit("notice", { text: `marketing-meta: Meta disapproved ad ${adName} of campaign ${which}: ${feedback(ad, instance.hide)}` });
			told.disapproved.push(adId);
		}
	};
	for (const read of [spending, disapproving]) await read().catch((error: Error) => console.error(`marketing-meta: the money watch of ${which}: ${error.message}`));
	if (JSON.stringify(told) === before) return;
	writeFileSync(`${path}.${process.pid}`, `${JSON.stringify(told)}\n`);
	renameSync(`${path}.${process.pid}`, path);
}

// What was told already; a missing or broken file is nothing told, so a notice is repeated rather than lost.
function readTold(path: string): Told {
	try {
		const parsed = JSON.parse(readFileSync(path, "utf8")) as Told;
		return { near: parsed.near === true, reached: parsed.reached === true, cap: typeof parsed.cap === "number" ? parsed.cap : undefined, disapproved: Array.isArray(parsed.disapproved) ? parsed.disapproved : [] };
	} catch {
		return { near: false, reached: false, cap: undefined, disapproved: [] };
	}
}
