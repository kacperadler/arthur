import type { Host } from "@arthur/core/plugin";
import { field, type Instance, NOTHING } from "./dokploy-api.ts";
import { FLAGS, type Parsed } from "./dokploy-args.ts";

// A write to Dokploy from an agent's session goes out only on the owner's recorded `outside` decision (AR0922), asked of
// orchestration's `decision.owner` with a key that names the write: docs/commands/dokploy.md, "The owner's decision".

// A word of a key as it is, else in JSON's quotes, so no two writes share a key; never a ', which ends the --what '<key>' he is asked with.
const quoted = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : JSON.stringify(word).replaceAll("'", "\\u0027"));

// `instance` as the write `parsed` calls it, `words` those after its verb, the app's id among them: its first request waits for
// the decision, checked and used once then, so a refusal of the call's own words uses none. The owner's terminal needs none; one given is checked.
export function decided(host: Host, instance: Instance, { verb, one }: Parsed, words: readonly string[], project: string | undefined): Instance {
	const id = one("--decision");
	if (id === undefined && host.collect("actor").every((each) => field(each, "actor") === undefined)) return instance;
	const flags = FLAGS.filter((flag) => one(flag) !== undefined && flag !== "--instance" && flag !== "--decision");
	const said = flags.flatMap((flag) => (flag === "--replace-source" ? [flag] : [flag, one(flag) ?? ""]));
	const key = `dokploy ${[verb, ...words, ...said].map(quoted).join(" ")} on instance ${instance.label}`;
	let passed = false;
	const ask = () => {
		if (passed) return;
		const why = host.call<string>("decision.owner", { id: id ?? "", what: key, kind: "outside", use: key, project });
		if (why !== "") throw new Error(`${why}; ${NOTHING}`);
		passed = true;
	};
	return { ...instance, ask };
}
