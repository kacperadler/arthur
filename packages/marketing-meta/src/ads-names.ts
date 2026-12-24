import { rmSync } from "node:fs";
import { type Kept, readKept, whereCampaign, writeKept } from "./ads-campaign.ts";
import { keptNames } from "./meta-ads.ts";

// An ad's name is the utm_content of its link, and the outcomes command counts by utm_content alone (AR0858): a name is
// one campaign's among those Arthur keeps for a project. `names` holds a campaign's from before Meta is asked, so a
// creation cut short or an answer that never came keeps them; a record written before it has its objects' keys alone.
const held = (kept: Kept): ReadonlySet<string> => new Set([...(kept.names ?? []), ...Object.keys(kept.ids.creatives), ...Object.keys(kept.ids.ads)]);

// One line naming the ad and the campaign when another one holds a name of `wanted`; a broken record, whose names are
// unknown, refuses too.
export function refuseTaken(folder: string, project: string, campaign: string, wanted: readonly string[]): void {
	for (const other of keptNames(folder, project).filter((each) => each !== campaign)) {
		const kept = readKept(folder, project, other);
		const taken = kept === undefined ? undefined : wanted.find((name) => held(kept).has(name));
		if (taken !== undefined) throw new Error(`campaign ${project}/${other} has an ad ${taken} already, and sign-ups are counted by an ad's name alone: give this one another name`);
	}
}

// The record written with the names it takes, then checked: of two commands taking one name at once, at least one sees
// the other's record. A refusal puts back what was there.
export function claim(folder: string, project: string, campaign: string, next: Kept, wanted: readonly string[]): void {
	const before = readKept(folder, project, campaign);
	writeKept(folder, project, campaign, next);
	try {
		refuseTaken(folder, project, campaign, wanted);
	} catch (error) {
		if (before === undefined) rmSync(whereCampaign(folder, project, campaign), { recursive: true, force: true });
		else writeKept(folder, project, campaign, before);
		throw error;
	}
}

// The other campaigns that hold each name. A broken record's names are unknown, so it is left out.
export function namesElsewhere(folder: string, project: string, campaign: string): ReadonlyMap<string, readonly string[]> {
	const holders = new Map<string, string[]>();
	for (const other of keptNames(folder, project).filter((each) => each !== campaign)) {
		let kept: Kept | undefined;
		try {
			kept = readKept(folder, project, other);
		} catch {
			continue;
		}
		for (const name of kept === undefined ? [] : held(kept)) holders.set(name, [...(holders.get(name) ?? []), `${project}/${other}`]);
	}
	return holders;
}

// Whose sign-ups the count under `name` holds besides the ad's own: the other campaigns' with an ad of that name, else
// those of this campaign's other ads of it (one made in Ads Manager, among the names `listed` on Meta).
export function alsoCounted(name: string, elsewhere: ReadonlyMap<string, readonly string[]>, listed: readonly string[]): string | undefined {
	const campaigns = elsewhere.get(name);
	if (campaigns !== undefined) return `those of ad ${name} of campaign${campaigns.length === 1 ? "" : "s"} ${campaigns.join(", ")}`;
	return listed.filter((each) => each === name).length > 1 ? `those of each ad ${name} of this campaign` : undefined;
}
