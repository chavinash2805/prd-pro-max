# Revisions — review comments, test findings, line edits

All three re-enter the phases: a change to requirements is phase 3 work, a change to screens is phase 4 work. Finish every revision with a humanizer pass on the changed sections only and `--budget --lint`.

## Answering review comments on a PRD
Triggers: "read the comment from <name> on <KEY>", "the dev replied", "validate these claims". Start with SKILL.md § Starting any session (fetch the ticket **with comments**).

1. **Locate the folder by key** (`ls "$PRD_DRAFTS" | grep <KEY>`, then the archive: `prd-archive.sh list`). Still `NOKEY-…` → rename it and rebuild the prototype. No folder → create `<KEY>-<slug from the ticket title>`, pull the description into `PRD.md`, and write a `status.md` (`phase: revision`).
2. **Freshness check.** Note the PRD's date, fetch the code, look at what merged in the affected areas since (`git log --since`). An old PRD needs a gap pass against today's product, not only against the comment.
3. **Number every point** as the reviewer did (Q1, G1…) or A1, A2… Re-fetch before each later round; reviewers post again mid-session.
4. **Validate every claim against the code** — for "X is used by Y" claims, find the callers (the repo's index if fresh, else search) and confirm in the source; a parallel search agent per cluster only when the search spans many unknown locations. Mark each true / partly true / false / not checkable.
5. **One decision table** — point · reviewer says · code says · recommendation · options — then batch the genuine decisions into question rounds. Explain a point in depth only when asked.
6. **Apply decisions** to `notes.md` § Solution, `PRD.md` and the prototype as settled facts (no "per <name>'s comment"); out-of-scope answers become §4 Non-goals with an owner. If the prototype changed, one batched rebuild + QA + shoot (phase 4 rules).
7. **Closure check before offering to push:** every numbered point has a decision or a non-goal — list any that do not. Diff local `PRD.md` against the live ticket description and summarise what changed.
8. **Draft the reply locally** (`reply-<reviewer>.md` in the PRD folder): one line per point with the decision, plus anything the reviewer must act on (re-estimate, discard a branch, turn on a flag).

## Test findings feed the PRD
Whoever tests the change — against the prototype before development, or the build after — tests §7's copy and §9's criteria.
- A decision made during testing goes into the PRD as settled fact in its section (a focus rule into §7, "helper text on the create form only" into §7's placement lines, a won't-fix into §4 Non-goals). Rebuild and re-shoot if the prototype changed.
- A test report that disagrees with the PRD means one is wrong — fix the PRD so the developer and the next round read one source.

## Line edits to an existing PRD
- **Never narrate edit history** ("earlier this said X", "updated:"). State the current decision as fact.
- **A scope cut must not silently delete a requirement.** If a removed section carried one (security above all) not restated elsewhere, move it and tell the user.
- **Re-check cross-references** after a structural edit: grep for `§`, confirm each resolves to a real heading and every captioned screenshot exists.
- **Cutting for budget** follows the cut order in `prd-template.md`.
- Finish on what changed: humanise rewritten or moved text (a pure deletion needs none), `--budget --lint`, report the change. Re-propose the title only if the scope changed.
