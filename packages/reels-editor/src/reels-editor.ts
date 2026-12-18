import type { OptionTable, Tool } from "@arthur/core/option-table";
import type { OptionProblem, Options, Plugin } from "@arthur/core/plugin";

// The reels-editor plugin: what it does, with the roadmap entry that builds it. docs/reels-editor.md.

// Its options file too (`./options`), which `arthur setup` reads: what it is in one line, the tools it runs, its options.
export const summary = "reels-editor: what the plugin does, in one line";

export const tools: readonly Tool[] = [];

export const table: OptionTable = {};

export function checkOptions(options: Options): OptionProblem[] {
	return Object.keys(options).map((key) => ({ path: key, problem: "unknown option; reels-editor has no options but enabled" }));
}

export function reelsEditor(options: { readonly enabled?: boolean } = {}): Plugin {
	return {
		name: "reels-editor",
		module: import.meta.url,
		options,
		check: checkOptions,
		setup() {},
	};
}
