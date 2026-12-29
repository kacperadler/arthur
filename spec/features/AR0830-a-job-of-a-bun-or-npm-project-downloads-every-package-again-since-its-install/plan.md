# AR0830 - Plan

- Job: 2026-12-29-plan-f8afbf97
- Planned at: f7b042b162ef24e6a7be6a4bebfb9ad7f055a7d8

## Approach

**Way chosen.** Before a job's install, Arthur copies into the job's own cache only the packages the project's lockfile names, taken from the shared cache. The install then downloads only what is missing. The job never gets write access to the shared cache.

**Measured on this server** (ext4, Bun 1.4.2, npm 11.19.0, Node 24.21). I used made-up projects in `/tmp` with a prototype of the copy. They are removed now. Lifecycle scripts were off.

| | Empty cache (today) | Lockfile copy, then install | Disk |
|---|---|---|---|
| Bun, 1116 packages | 707 s | 7.3 s copy + 0.7 s install, with `--offline` | about 1.1 GB both ways. Bun hardlinks `node_modules` to the job's own cache, so it adds only 27 MB |
| npm, 1207 packages | 198 s | 0.3 s copy + 11.4 s install, with `--offline` | cache 225 MB today, 215 MB copied; `node_modules` 863 MB both ways |

- The cold times depend on the registry. The Bun run shared the network with a first npm run, which failed after 442 s on an idle timeout. The npm figure is a second run, alone.
- The copies came from files written shortly before, so the disk cache was warm.
- With 20 Bun packages removed from the copy, an online install took 1.1 s.
- 750 packages (2.0 GB) from the real shared Bun cache copied in 11 s.

**Ways not chosen**
- **Copy the whole shared cache:** the Bun one alone is 4.1 GB and took 45.5 s, for every job. `~/.npm` is another 4.2 GB.
- **Hardlinks or links to the shared files:** a job could change shared files wherever the sandbox is off.
- **An overlay mount:** this host restricts user namespaces (`unshare -Ur` fails in a job).

**How it works**
1. `job-install.ts` runs a small new script, `job-cache.ts`, just before the install command. It runs in the same sandbox and process group, so a stop or time limit ends it too. The sandbox can read the shared cache and cannot write it.
2. **Bun:** it reads the `name@version` entries of `bun.lock` and copies the matching package folders. Bun names prereleases with a hash, so for those it copies every cached build of that base version.
3. **npm:** it reads the `integrity` values of `package-lock.json` and copies those files from `_cacache/content-v2`. It never copies `_npx`.
4. Each package is copied under a temporary name, then renamed, so a half copy is never taken for a package.
5. If the copy fails, the log gets one line and the install runs as it does today.

**Without reflinks.** The copy uses Node's `COPYFILE_FICLONE`: a reflink where the filesystem has one, a plain copy elsewhere. This server has none (`cp --reflink=always`: `Operation not supported`), so the times above are plain copies.

**Cleaning finished jobs**
- The wrapper deletes `<record>/cache` when a run ends as `ended`. It keeps the cache when the job is `blocked`, since that job will continue.
- For npm this frees the cache at once.
- For Bun it frees almost nothing until the worktree goes, because `node_modules` holds the same files. In today's 958 MB worker cache, 931 MB is hardlinked that way.
- A job whose process died keeps its cache until it is pruned, as now.

**Tickets.** One: AR0830 itself, copy and cleaning together. Core counts 7745 lines and may hold 7750. The budget goes to 7800, for at most 55 new lines.

**Left alone**
- What a job may write.
- The pnpm, uv and Composer caches.
- The caches of `arthur merge`'s checks on main, which still start empty.
- Prune.

## Not available directly
- none

## Files
- `packages/core/src/job-cache.ts` (new, about 45 lines): finds the shared caches and copies what the lockfile names. The ticket's Scope names `job-sandbox.ts` or `wrapper.ts`, but they count 217 and 219 lines, and 220 is the limit.
  - Shared Bun cache: Arthur's `BUN_INSTALL_CACHE_DIR`, else `~/.bun/install/cache`.
  - Shared npm cache: Arthur's `npm_config_cache`, else `~/.npm`.
  - Targets: the same two variables as `cached` sets them for the install.
- `packages/core/src/job-install.ts`: `install` puts the copy before the command it hands to `sandbox`. The logged command and the failure reason keep the project's own command.
- `packages/core/src/wrapper.ts`: at the end, beside the removal of `mcp`, remove `cache` when the state is `ended`. The file must stay at 220 counted lines or fewer.
- `packages/core/test/sandbox.test.ts`: the tests below.
- `test/structure.test.ts`: `core` from 7740 to 7800.
- `packages/core/docs/commands/spawn.md` ("Each job starts with a cold cache, which goes with its record") and `docs/deploy.md` (the package caches in the threat model): say what is copied and when it is removed.

## Risks
- **The shared cache goes stale.** Jobs and merges never write it, so a new dependency is downloaded by every job until someone installs it in a checkout outside Arthur. The same holds on another machine whose shared cache is empty. Such a job is as slow as today for those packages, never wrong.
- **A hostile lockfile.** It is branch text. Bun entries are only compared with folder names that exist, and npm hashes are turned into hex, so neither can build a path. The copy also runs inside the sandbox.
- **Sandbox off (`core.jobs.unsandboxed`, macOS).** The copy still makes separate files, so writing to the job's copy leaves the shared one alone. Such a job can still write the shared cache by its path, as today.
- **An ended job that is continued,** such as a worker after a failed review, has no cache. `node_modules` is still there, but an `npm ci` it runs itself downloads again. Keeping the cache until prune would avoid that and hold the npm disk longer.
- **Lockfiles below the top folder, and Git or private-registry packages in Bun,** are not matched and are downloaded as today.
- **Disk full during the copy.** Only whole packages are renamed into place. The install then fails with its own error.

## How to test
- **Done means 1 (`plan.md`):** the way, measurements, reflinks, cleaning, ticket and budget are in Approach.
- **Done means 2 (copy, never hardlinks):** in the prototype, shared and copied files had different inodes, and a write through `node_modules` left the source's checksum unchanged. Inside the real `sandboxed()`, the copy worked, while a write to the shared file and a hardlink of it were both refused.
- **Done means 3 (the building ticket's test),** in `sandbox.test.ts`, with a fake shared cache and a registry address that refuses connections:
  - a real `npm ci` and a real `bun install --frozen-lockfile` pass (Bun's skips where `bun` is missing);
  - the job then changes its copy, and the shared file keeps its content and inode.
- **Edge cases:**
  - no lockfile, a broken lockfile, a missing shared cache, and a package not in it: the install still runs;
  - a Bun prerelease and a scoped package are copied;
  - an npm entry without `integrity` is skipped;
  - a copy that fails midway leaves no package folder under its final name;
  - `_npx` is never copied.
- **Cleaning:** `cache` is gone after `ended` and still there after `blocked`. If a job replaced `cache` with a link, only the link is removed.
- **Existing tests:** the AR0454, AR0456 and AR0755 tests keep their claims about the shared cache. Those that read `<record>/cache` after the job ended must check it from the agent while it runs.
- **Whole:** `npm run check` and `npm test` pass, then one real Bun job, its install time read from its log.

## Open questions
- none