// What `arthur meta` takes: the usage lines wrong words print, and each verb's flags and words, which meta-command.ts
// holds a call to before anything is asked of Meta.

export const USAGE = [
	"usage: arthur meta status|posts [--network facebook|instagram] [--limit <n>]|scheduled|stats [--network facebook|instagram] [--limit <n>]",
	"       arthur meta ads status|ads targeting interest|place <words>|ads create <brief path>|ads show <campaign>|ads discard <campaign>|ads start <campaign> [--decision <id>]|ads stats [<campaign>] [--days <n>]|ads report [<campaign>]",
	"       arthur meta ads pause|resume <campaign> <ad> [--decision <id>]|ads budget <campaign> <ad set> <amount> [--decision <id>]|ads end <campaign> [--decision <id>]",
	"       arthur meta ads add <campaign> <ad set> --name <n> --text-file <f> --picture <jpeg> --link <url> [--headline <line>] [--button <type>]",
	"       arthur meta drafts|draft new --networks <nets> --text-file <f> [--picture <jpeg>] [--alt <text>] [--ai]|draft edit <n> [--text-file <f>] [--picture <jpeg>] [--networks <nets>] [--alt <text>] [--ai|--no-ai]|draft show <n>|draft drop <n>",
	"       arthur meta draft new --kind reel --networks <nets> --video <mp4|mov> [--cover <jpeg>] [--text-file <f>] [--ai]|draft edit <n> [--video <mp4|mov>] [--cover <jpeg>]",
	"       arthur meta publish <n>|schedule <n> --at <time>|unschedule <n>|delete facebook|instagram <post id>, each [--decision <id>]",
	"       each [--project <name>]",
].join("\n");

// Each verb's flags, those it cannot go without, and how many bare words it takes (`most`: up to that many).
export const SPEC: Readonly<Record<string, { readonly flags: readonly string[]; readonly need?: readonly string[]; readonly words: number; readonly most?: number }>> = {
	...Object.fromEntries(["status", "scheduled", "drafts", "ads status"].map((verb) => [verb, { flags: [], words: 0 }])),
	"ads targeting": { flags: [], words: 2, most: Number.POSITIVE_INFINITY },
	"ads stats": { flags: ["--days"], words: 0, most: 1 },
	"ads report": { flags: [], words: 0, most: 1 },
	...Object.fromEntries(["draft show", "draft drop"].map((verb) => [verb, { flags: [], words: 1 }])),
	...Object.fromEntries(["publish", "unschedule"].map((verb) => [verb, { flags: ["--decision"], words: 1 }])),
	...Object.fromEntries(["ads create", "ads show", "ads discard"].map((verb) => [verb, { flags: [], words: 1 }])),
	...Object.fromEntries(["ads start", "ads end"].map((verb) => [verb, { flags: ["--decision"], words: 1 }])),
	...Object.fromEntries(["ads pause", "ads resume"].map((verb) => [verb, { flags: ["--decision"], words: 2 }])),
	"ads budget": { flags: ["--decision"], words: 3 },
	"ads add": { flags: ["--name", "--text-file", "--picture", "--link", "--headline", "--button"], need: ["--name", "--text-file", "--picture", "--link"], words: 2 },
	...Object.fromEntries(["posts", "stats"].map((verb) => [verb, { flags: ["--network", "--limit"], words: 0 }])),
	// A post needs --text-file too (meta-command.ts); a reel may go without a text.
	"draft new": { flags: ["--networks", "--text-file", "--picture", "--alt", "--kind", "--video", "--cover", "--ai"], need: ["--networks"], words: 0 },
	"draft edit": { flags: ["--networks", "--text-file", "--picture", "--alt", "--video", "--cover", "--ai", "--no-ai"], words: 1 },
	schedule: { flags: ["--at", "--decision"], need: ["--at"], words: 1 },
	delete: { flags: ["--decision"], words: 2 },
};

// The flags that take no value.
export const BARE = ["--ai", "--no-ai"];
