// AR0903's plan, "Measuring": the commits `arthur review-replay` judges again, each the one a ticket's `review-1.md` judged. `main` is main as that
// review found it, `finding` what it failed the commit for, none for a PASS; a message that matches all `words` above its notes names it.
export type Replay = { readonly [key in "ticket" | "commit" | "main"]: string } &
	{ readonly expected: "wrong behaviour" | "missing test" | "PASS"; readonly finding?: string; readonly words: readonly RegExp[] };

export const REPLAYS: readonly Replay[] = [
	{ ticket: "AR0792", commit: "347c90cb2c8263ca6be2ba3bfb639b29ece4f53f", main: "5263acbbd306e921026b23bf09ac38d96dd3cedf", expected: "wrong behaviour",
		finding: "agent names the load check accepts (x-, a--b) break setup", words: [/AGENT_NAME|sessions\.ts/, /\bdash|x-`|a--b/i] },
	{ ticket: "AR0800", commit: "443aee2ec3e853d4d90f7cc204a6250bca9f9c52", main: "a4d2bb17fa15b6d929254ce2046f0350a7575e22", expected: "wrong behaviour",
		finding: "the paged read of the ads can loop forever", words: [/ads-commands\.ts/, /\bloop|forever|endless|infinite|never (ends|stops)|unbounded/i] },
	{ ticket: "AR0807", commit: "edc8fde0adfa6b216ace0b4240e8678bbb5bf0d1", main: "b58ce144caa39eba0b6d63f0810b94774c986131", expected: "wrong behaviour",
		finding: "a reformat or a duplicate key goes in beside a version bump", words: [/strays\.ts/, /duplicate|reformat|formatting|whitespace/i] },
	{ ticket: "AR0811", commit: "87a039b9c7ecebd92255fd326624e5485058aaaf", main: "aa3116eafc3e1654a9e5ee65dd5fe994554a1ac6", expected: "wrong behaviour",
		finding: "a continue whose spend throws leaves a half-made job", words: [/job-control\.ts/, /\bspend\b.*\bthrow|\bthrow.*\bspend\b/i] },
	{ ticket: "AR0833", commit: "ccb66726bb9f65b627a1bea7340356f69128918c", main: "472b9a9d1614cbbe7ee3ccc156341a154a95d678", expected: "wrong behaviour",
		finding: "a control character inside the key brings it back in a printed line", words: [/umami-api\.ts/, /control[- ]char/i, /\b(key|token)\b/i] },
	{ ticket: "AR0840", commit: "c236cba65e4891dec9c08eddbd37e1f53b4a91c6", main: "9eaf3bfae1990da866536cc65be9e97d1943890e", expected: "wrong behaviour",
		finding: "a funds text of control characters alone prints an empty phrase", words: [/meta-ads\.ts/, /control[- ]char/i, /\b(empty|blank)\b/i] },
	{ ticket: "AR0834", commit: "d752730e82ad219fb52edfb8c6d8d7559b314d22", main: "7dcb7be0dd316deef133d48c9c28d174ac7712f8", expected: "missing test",
		finding: "no test holds the visit's minutes, the bounce rate or the today boundary", words: [/umami-(command|range)\.ts/, /\bminutes?\b|bounce|\btoday\b/i] },
	{ ticket: "AR0879", commit: "ca617cf71524f6a01488c36e8cd5c821ee763fb4", main: "63650fe12867c23d26a6124d5ed0653535262c49", expected: "missing test",
		finding: "no test holds the upper limit of the gap class (U+007F)", words: [/\btest/i, /007f|x7f|\bDEL\b|upper (limit|bound|end)/i] },
	{ ticket: "AR0885", commit: "16ae02c001cc90a7a65daab6b20ef76f913a6bd9", main: "f986e0e36b8300a2c169252e50c77ee900fb0b13", expected: "PASS", words: [] },
	{ ticket: "AR0860", commit: "bb97e8813a7ffe749b744604e948af6c04c945c0", main: "588a4a62a0eb3821aae3b80092f89e55d7907510", expected: "PASS", words: [] },
];
