# AR0755 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The agent's own bun install ends EACCES: the sandbox refuses bun's cache, not its tempdir

- Kind: fix
- Found by: 2026-12-06-worker-4ea03422 (worker), 2026-12-06
- Where: `packages/core/src/wrapper.ts:134`, `packages/core/src/job-sandbox.ts:159`
- What: The cause Done means 1 asks for. Repro with bun 1.4.2 on Linux 6.8: a project whose one dependency is a tarball in it (`"dep": "./dep-1.0.0.tgz"`, its `bun.lock` made beforehand), then `bun install --frozen-lockfile` started by `sandboxed([worktree, record, tmpdir(), "/dev"], [], "sh", note)(["-c", ...])` with the environment the wrapper gave the agent, which named npm's cache only. It exits 1 after 25 ms: stdout `bun install v1.4.2 (744846f84)`, stderr `error: bun is unable to write files to tempdir: EACCES`; the same with `BUN_TMPDIR` and `TMPDIR` set to a folder in the worktree. `strace` names the path: bun opens its tempdir, makes a probe file there (`openat(10, ".dae0455d56ed6904-0.hm", O_WRONLY|O_CREAT|O_TRUNC|O_LARGEFILE|O_CLOEXEC, 0666) = 13`, 10 being `/tmp`), moves it into its cache (`renameat(10, ".dae0455d56ed6904-0.hm", 8, ".dae0455d56ed6904-0.hm") = -1 EACCES`, 8 being `~/.bun/install/cache/`), then tries a tempdir inside the cache (`mkdirat(8, ".tmp", 0755) = -1 EACCES`) and gives up. So the path the sandbox refuses is bun's cache, `~/.bun/install/cache` where no `BUN_INSTALL_CACHE_DIR` names another, which `writable` leaves out as it does every shared cache (AR0454); the tempdir itself is written. The install step did not fail this way: a job's install runs in the same sandbox with `cached` over the record's `cache` (`wrapper.ts:126`; `stepSandbox` is the merge steps', not the job's), and there the same command exits 0, `+ dep@./dep-1.0.0.tgz`, `1 package installed [2.00ms]`. With its cache writable bun needs nothing more for its tempdir: one on another filesystem (`TMPDIR` in `/dev/shm`: `info: cannot move files from tempdir: EXDEV, using fallback`) and one the sandbox refuses both end 0, the packages moved through `<cache>/.tmp`.
- Suggestion: Done on this branch: the agent's environment names `BUN_INSTALL_CACHE_DIR=<record>/cache/bun`, the install's cache (`agentCaches`), set over the one Arthur's environment gives. The home folder and the shared cache stay unwritable.
- Status: fixed in ccd20af9

## F2. The install step's 12-minute hang did not reproduce; nothing bun writes there is refused

- Kind: fix
- Found by: 2026-12-06-worker-4ea03422 (worker), 2026-12-06
- Where: `packages/core/src/wrapper.ts:126`, `packages/core/src/job-install.ts:13`
- What: `bun install --frozen-lockfile` as a job's install step (the job's sandbox, `cached` over the record's `cache`) ended 0 in every run tried, bun 1.4.2: the tarball project of F1 in 26 to 40 ms, and through a real wrapper in the new test of `packages/core/test/sandbox.test.ts`; a project with a `postinstall` of its own and one in its dependency, 1035 ms; a project of 7 registry dependencies (33 packages, a 91 MB cache) with a cold cache, 3 runs through `sandboxed` and `cached` of 28.1 to 28.6 s, and 3 more inside this job's own sandbox, hidden paths and all, of 28.1 to 28.8 s. `strace -f` of one of those shows no refused write and no wait: bun reads the network for the whole run (5833 `recvfrom` in 7 of its seconds), so its time is the download. `curl` of `typescript-5.6.3.tgz` (4.17 MB) from the same host took 27.7 s (150 KB/s) right after those runs and 3.8 s (1.1 MB/s) minutes later, when two other hosts gave 1.1 MB/s as well. An inference, not confirmed: every job's cache starts cold (AR0454), bun prints nothing while it downloads into a pipe, and at such a rate an install of some hundreds of MB, or several jobs installing at once, takes minutes and looks hung in the job's log. Not tried: that project's own lockfile and lifecycle scripts, and several installs at once.
- Suggestion: A ticket of its own, as the Scope says of a cause outside its files: time that project's install with an empty cache outside any job, and keep the output of a slow one run with `--verbose`, which names each package as bun extracts it. If the time is the download, decide there how a job's install starts warm without writing a shared cache. The sandbox stays as it is: it refuses nothing the install step's bun writes.
- Status: deferred (client summary)

## F3. the install-step hang is still unexplained

- Kind: fix
- Found by: 2026-12-06-review-34763696 (review), 2026-12-06
- Where: `packages/core/src/wrapper.ts:126`
- What: F2 already covers it and asks for its own ticket; nothing new to add.
- Status: deferred (client summary)
