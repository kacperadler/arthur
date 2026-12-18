# arthur take-main

Usage: `arthur take-main [--decision <id>] [--project <name>]`. Comes with the `delivery` plugin (AR0441). For one project, the main one unless `--project` names another. A job may not run it.

Takes main as it is, on the owner's word: `arthur merge` refuses a branch while main has a commit that changes code since the last merge `arthur merge` made, or no longer holds that merge on its first-parent line (`arthur merge --help`, "Refused, touching nothing"). A release commit that changes only the `"version"` of `package.json` files, beside `spec/`, `CHANGELOG.md` and `*.md`, is no code and needs no take-main (AR0807); any other change to a `package.json`, or a lock file, still does. Once the owner has read those commits and keeps them, this command records main's HEAD in `<delivery folder>/<project>/last-merge` (`.arthur/delivery/<project>/last-merge`), the file each merge that went in writes with its merge commit, written under a temporary name and renamed; the next `arthur merge` lists main's commits from there. It prints `took main of <project> as it is at <commit>: the next arthur merge lists code commits from there`. It changes nothing in the repository: no commit, no merge.

Only with `--decision <id>`, the owner's recorded decision of kind `merge`, for no ticket and no job, which the orchestration plugin checks (`call("decision.owner", { id, what: "arthur take-main", kind: "merge", use })`, `arthur decision --help`, "What only the owner's decision lets through"); a decision is used once. Record it first, `<his words>` his answer quoted from his own channel message, which names the decision id, never only the id, a sign or one word (`arthur decision --help`, "Answering"):

```sh
arthur decision ask --kind merge --question 'Take main as it is at <commit>, with <commits>?' --option 'Take it' --option 'Not yet'
arthur decision answer <id> --decided 'take main as it is' --picked 1 '<his words>'
arthur take-main --decision <id>
```

Refused, exit 1, nothing written:

- No decision, or one orchestration refuses (an answer that did not pick option 1, its approval, included: AR0677): `<orchestration's refusal>; nothing taken`. Without `--decision` the refusal names the ask to make, `arthur take-main needs the owner's decision: arthur decision ask --kind merge --question '<what he decides>' --option '<the approval>', his answer recorded with arthur decision answer <its id> --picked 1, then arthur take-main --decision <its id>`.
- The project's checkout whose own Git config sets a key that may name a program, as `arthur merge` refuses it: `<file> sets <key>, …; nothing taken`.
- A project not in the list: `no project <name> in the project list`.

Wrong usage (any word but `--decision <id>`, `--decision` without a value) prints the usage line and exits 2.
