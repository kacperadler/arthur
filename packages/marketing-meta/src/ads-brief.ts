import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, normalize, sep } from "node:path";

// The campaign brief (spec/roadmap.md, entry 126): a JSON file the project's agent writes in the project's repository
// from the owner's words, read with JSON.parse and checked key by key before any request. Every path in it stays
// inside the project's checkout (relative, no .., no symlink or hard link), so a brief never pulls in an outside file.

export type Budget = { readonly total?: number; readonly daily?: number };
export type Places = { readonly countries?: readonly string[]; readonly cities?: readonly { readonly key: string; readonly name: string }[] };
export type AdSet = { readonly name: string; readonly budget: Budget; readonly optimize: string; readonly places: Places; readonly age: readonly [number, number]; readonly interests?: readonly { readonly id: string; readonly name: string }[]; readonly placements: "auto" | readonly string[] };
export type BriefAd = { readonly name: string; readonly adSet: string; readonly text: string; readonly headline?: string; readonly picture: string; readonly link: string; readonly button?: string };
// `days` between start and end; `hash`, 12 characters of sha256 over the file's bytes, pins the brief a creation began from.
export type Brief = { readonly name: string; readonly objective: string; readonly special: readonly string[]; readonly start: string; readonly end: string; readonly days: number; readonly adSets: readonly AdSet[]; readonly ads: readonly BriefAd[]; readonly pictures: ReadonlyMap<string, Buffer>; readonly hash: string };

// The two objectives a brief may name and the optimization goals each allows (the AR0773 plan): any other objective
// needs a pixel or a lead form, which Arthur does not hold, and is refused naming these two.
export const OBJECTIVES: Readonly<Record<string, readonly string[]>> = { OUTCOME_AWARENESS: ["REACH"], OUTCOME_TRAFFIC: ["LINK_CLICKS", "LANDING_PAGE_VIEWS"] };

// A campaign's, ad set's or ad's name: it becomes a folder name and a UTM value, so it stays plain.
export const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const [DAY, MB] = [24 * 60 * 60 * 1000, 1024 * 1024];

// A file of the brief, read only from inside the project's checkout: relative, no `..` (one could climb out and come
// back), no folder, and reached without a symlink or a hard link, either of which could bring in an outside file.
export function fileInside(checkout: string, given: string, what: string): Buffer {
	const refuse: (line: string) => never = (line) => {
		throw new Error(`${what} ${given}: ${line}`);
	};
	if (given === "" || isAbsolute(given) || normalize(given).split(sep).includes("..")) refuse("a path inside the project's checkout: relative, without ..");
	const path = join(realpathSync(checkout), normalize(given));
	const stat = lstatSync(path, { throwIfNoEntry: false });
	if (stat === undefined || stat.isDirectory()) refuse(stat === undefined ? "no such file in the project's checkout" : "a folder, not a file");
	if (!stat.isFile() || stat.nlink > 1 || realpathSync(path) !== path) refuse("a symlink or a hard link, which could bring in a file from outside the checkout; copy the real file into the repository");
	return readFileSync(path);
}

// The most the campaign can spend: each ad set's total, or its daily budget times the campaign's days.
export const most = (brief: Brief): number => brief.adSets.reduce((sum, set) => sum + (set.budget.total ?? (set.budget.daily ?? 0) * brief.days), 0);

// What is wrong with an ad's headline, link or button, and with its picture's bytes: the brief's ads and `ads add`'s alike.
export function adFault(headline: unknown, link: unknown, button: unknown): string | undefined {
	if (headline !== undefined && (typeof headline !== "string" || headline.trim() === "")) return "headline is not a line of text";
	if (typeof link !== "string" || !link.startsWith("https://") || !URL.canParse(link)) return "link is not an https URL";
	if (button !== undefined && (typeof button !== "string" || !/^[A-Z_]{2,30}$/.test(button))) return "button is not one of Meta's call-to-action types, written as SIGN_UP is";
	return undefined;
}

export function pictureFault(image: Buffer): string | undefined {
	if (!(image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff)) return "is not a JPEG (its first bytes are not a JPEG's)";
	return image.length > 8 * MB ? `is ${(image.length / MB).toFixed(1)} MB; at most 8 MB` : undefined;
}

// The brief as written, or one line naming the brief and the first thing wrong with it.
export function readBrief(checkout: string, path: string): Brief {
	const bytes = fileInside(checkout, path, "the brief");
	let raw: unknown;
	try {
		raw = JSON.parse(bytes.toString("utf8"));
	} catch (error) {
		throw new Error(`brief ${path} is not JSON: ${(error as Error).message}`);
	}
	const bad: (line: string) => never = (line) => {
		throw new Error(`brief ${path}: ${line}`);
	};
	// Only known keys, at every level: a misspelled key would otherwise silently drop what the owner asked for.
	const record = (value: unknown, keys: readonly string[], at: string): Readonly<Record<string, unknown>> => {
		if (typeof value !== "object" || value === null || Array.isArray(value)) bad(`${at} is not an object of { ${keys.join(", ")} }`);
		const extra = Object.keys(value as object).find((key) => !keys.includes(key));
		if (extra !== undefined) bad(`${at}.${extra}: unknown key; keys: ${keys.join(", ")}`);
		return value as Readonly<Record<string, unknown>>;
	};
	const named = (value: unknown, at: string): string => (typeof value === "string" && NAME.test(value) ? value : bad(`${at} is not a name: lowercase letters, digits and dashes, from a letter or digit, at most 40`));
	const top = record(raw, ["name", "objective", "special", "start", "end", "adSets", "ads"], "the brief");
	const name = named(top.name, "name");
	const goals = typeof top.objective === "string" ? OBJECTIVES[top.objective] : undefined;
	if (goals === undefined) bad("objective is not allowed: OUTCOME_TRAFFIC (link clicks or landing page views) or OUTCOME_AWARENESS (reach)");
	const { special, start, end } = top;
	if (!Array.isArray(special) || special.some((one) => typeof one !== "string" || !/^[A-Z_]+$/.test(one))) bad("special must be written out: a list of Meta's special ad categories, [] for none");
	if (typeof start !== "string" || !DATE.test(start) || typeof end !== "string" || !DATE.test(end)) bad("start and end are always required, YYYY-MM-DD each");
	const days = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY;
	if (!Number.isInteger(days) || days < 1) bad("end is not a real day after start");
	if (!Array.isArray(top.adSets) || top.adSets.length === 0) bad("adSets is not a list of at least one ad set");
	const adSets = (top.adSets as readonly unknown[]).map((value, index): AdSet => {
		const at = `adSets[${index}]`;
		const set = record(value, ["name", "budget", "optimize", "places", "age", "interests", "placements"], at);
		const budget = record(set.budget, ["total", "daily"], `${at}.budget`) as Budget;
		const kind = Object.values(budget);
		if (kind.length !== 1 || typeof kind[0] !== "number" || !Number.isFinite(kind[0]) || kind[0] <= 0) bad(`${at}.budget is { total } or { daily }, one positive amount in the account's currency`);
		if (typeof set.optimize !== "string" || !goals.includes(set.optimize)) bad(`${at}.optimize is not a goal of ${String(top.objective)}: ${goals.join(" or ")}`);
		const places = record(set.places, ["countries", "cities"], `${at}.places`) as Places;
		if (places.countries === undefined && places.cities === undefined) bad(`${at}.places names no countries and no cities`);
		if (places.countries !== undefined && (!Array.isArray(places.countries) || places.countries.length === 0 || places.countries.some((code) => typeof code !== "string" || !/^[A-Z]{2}$/.test(code)))) bad(`${at}.places.countries is a list of two-letter codes`);
		for (const [index2, city] of (Array.isArray(places.cities) ? places.cities : places.cities === undefined ? [] : bad(`${at}.places.cities is not a list`)).entries()) {
			const spot = record(city, ["key", "name"], `${at}.places.cities[${index2}]`);
			if (typeof spot.key !== "string" || !/^\d{1,20}$/.test(spot.key) || typeof spot.name !== "string") bad(`${at}.places.cities[${index2}] is { key, name }, the key Meta's id from arthur meta ads targeting place`);
		}
		const age = set.age;
		if (!Array.isArray(age) || age.length !== 2 || age.some((year) => !Number.isInteger(year) || year < 13 || year > 65) || Number(age[0]) > Number(age[1])) bad(`${at}.age is [from, to], each 13 to 65`);
		for (const [index2, interest] of (Array.isArray(set.interests) ? set.interests : set.interests === undefined ? [] : bad(`${at}.interests is not a list`)).entries()) {
			const one = record(interest, ["id", "name"], `${at}.interests[${index2}]`);
			if (typeof one.id !== "string" || !/^\d{1,20}$/.test(one.id) || typeof one.name !== "string") bad(`${at}.interests[${index2}] is { id, name }, the id Meta's from arthur meta ads targeting interest`);
		}
		const placements = set.placements;
		if (placements !== "auto" && (!Array.isArray(placements) || placements.length === 0 || placements.some((spot) => typeof spot !== "string" || !/^[a-z_]+:[a-z_]+$/.test(spot)))) bad(`${at}.placements is "auto" or a list of <platform>:<position>`);
		return { name: named(set.name, `${at}.name`), budget, optimize: set.optimize, places, age: [Number(age[0]), Number(age[1])], ...(set.interests === undefined ? {} : { interests: set.interests as AdSet["interests"] }), placements: placements as AdSet["placements"] };
	});
	if (new Set(adSets.map((set) => set.name)).size !== adSets.length) bad("two ad sets share a name");
	if (!Array.isArray(top.ads) || top.ads.length === 0) bad("ads is not a list of at least one ad");
	const pictures = new Map<string, Buffer>();
	const ads = (top.ads as readonly unknown[]).map((value, index): BriefAd => {
		const at = `ads[${index}]`;
		const ad = record(value, ["name", "adSet", "text", "headline", "picture", "link", "button"], at);
		if (!adSets.some((set) => set.name === ad.adSet)) bad(`${at}.adSet names no ad set of the brief`);
		if (typeof ad.text !== "string" || ad.text.trim() === "") bad(`${at}.text is not the ad's text`);
		const fault = adFault(ad.headline, ad.link, ad.button);
		if (fault !== undefined) bad(`${at}.${fault}`);
		if (typeof ad.picture !== "string") bad(`${at}.picture is not a path`);
		const picture = ad.picture as string;
		if (!pictures.has(picture)) {
			const image = fileInside(checkout, picture, `${at}.picture`);
			const wrong = pictureFault(image);
			if (wrong !== undefined) bad(`${at}.picture ${picture} ${wrong}`);
			pictures.set(picture, image);
		}
		return { name: named(ad.name, `${at}.name`), adSet: ad.adSet as string, text: ad.text, ...(ad.headline === undefined ? {} : { headline: ad.headline as string }), picture, link: ad.link as string, ...(ad.button === undefined ? {} : { button: ad.button as string }) };
	});
	if (new Set(ads.map((ad) => ad.name)).size !== ads.length) bad("two ads share a name");
	return { name, objective: top.objective as string, special: special as string[], start, end, days, adSets, ads, pictures, hash: createHash("sha256").update(bytes).digest("hex").slice(0, 12) };
}
