# The umami plugin

The owner's self-hosted Umami analytics servers (AR0833 to AR0836, T1 to T4 of the AR0831 plan), one entry per server, named or unnamed, each with its address and the variable holding its API key, so no key passes through a chat; a project names its website with its piece, `umami.project({ instance?, website })` in its project file. `arthur umami sites` lists the websites the key's user sees; `arthur umami stats` shows a project's visitors, visits, pageviews, bounce rate and visit length over a range of days, with their change; `arthur umami metrics` shows its top pages, referrers, countries, events and more; `arthur umami pageviews` its pageviews and sessions per day or month; `arthur umami report` every project's last week against the week before, marking a drop, which the morning report shows on Mondays; `arthur doctor` checks each key and each project's website. Arthur only reads: it never writes to Umami, never calls `/api/send`, and listens on no port.

```ts
// arthur.config.ts
umami({
	instances: [
		{ url: "https://analytics.example.com", tokenEnv: "ARTHUR_UMAMI_TOKEN" },
		{ name: "client", url: "https://umami.client.example", tokenEnv: "ARTHUR_UMAMI_CLIENT_TOKEN" },
	],
}),

// projects/shop/project.config.ts
export default [
	projects.project({ prefix: "SH", path: "../../shop" }),
	umami.project({ website: "4f9c2c55-6a1e-4b8a-9d3c-2e7f1a0b5c6d" }), // `instance` left out: the unnamed one
];
```

It needs the `projects` plugin, which sets up first.

## Setup

The key is an Umami API key (Umami v3.4.0 and later, self-hosted): `umami_` and 32 letters and digits, which never expires and carries every right of its user. So Arthur reads as a user that may only read:

1. In Umami, as an admin: create the user `arthur` with the role "View only"; add it with the team role "View only" to a team that holds the owner's websites (a website moves there with its Transfer).
2. Sign in as `arthur`, create an API key (its "API keys" screen), and put the line `ARTHUR_UMAMI_TOKEN=umami_...` into the env file on the server (`core.envFile`, `~/.config/arthur/.env` by default), never into a chat.
3. Add `umami({ instances: [...] })` to the plugins of `arthur.config.ts`, then run `arthur config check` and `arthur doctor`.
4. `arthur umami sites` prints each website's id; a project's file names its own with `umami.project({ website })`. `arthur umami stats --project <name>` then shows its numbers, `arthur umami metrics path --project <name>` its top pages, and `arthur umami report` every project's last week.

`arthur doctor` names the key's user and its role, and says so when the key is an admin's.

## Options

- `instances`: the Umami servers, at least one, each `{ name?, url, tokenEnv }`, at most one without a name, each name once. `name` is the one a project's `umami.project({ instance })` gives: lowercase letters, digits and single dashes, from a letter. `url` is the server's address (`https://analytics.example.com`, or under a path, `https://host/umami`); calls go to `<url>/api/...` and nowhere else. `tokenEnv` names the variable holding the API key.
- `timeoutSeconds`: how long one call to Umami may take before it is given up. Default 30, at most 600.

`url` is `https` to any host; `http` only on loopback, a private or a Tailscale address (`localhost`, 127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 100.64.0.0/10, `::1`, fc00::/7, a `*.ts.net` name; never the cloud metadata addresses inside them), since elsewhere the key would cross the network in plain text.

## Refused at load

Each names the option, never the value it holds:

- `instances[1].url: expected an https url, or an http one on loopback, a private or a Tailscale address (...), without a user, query or fragment; the url given is not shown`;
- `instances[1]: instances[0] has no name either; at most one instance is unnamed`; `instances[2].name: client is the name of instances[0] too`;
- `instances[0].tokenEnv: ARTHUR_UMAMI_TOKEN does not hold an Umami API key (umami_...): it is empty, lacks the umami_ prefix, or holds a space or a character outside ASCII`;
- a project's piece, naming the project and the helper: `project shop: umami.project(...): website is not an Umami website id: a UUID, as arthur umami sites prints it`, `... its instance is not an instance of umami; umami's instances: (unnamed), client`, `... it names no instance and umami has no unnamed one; ...`, `... expected { instance?, website }, each a string`.

A variable that is not set refuses the start, naming the option and the variable, as for every plugin (`arthur config check`); inside a job, whose CLI reads no env file, the plugin is not loaded at all.

Its page, what `arthur umami --help` prints, is [`commands/umami.md`](commands/umami.md), with the commands, their output, who may run them, their refusals and the `arthur doctor` lines.
