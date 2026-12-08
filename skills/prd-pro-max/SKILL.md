---
name: prd-pro-max
version: 1.2.0
description: 'Use when the user asks to write, improve, rewrite, or "make product-grade" a PRD, requirement, user story, or the description of a tracker ticket — or to brainstorm, explore or validate a feature/change against the code before drafting requirements — or to answer a reviewer''s comments on a PRD ticket. Repo-, product- and project-agnostic: it resolves its own paths, discovers how the repo wants to be navigated, and grounds every claim in the code. Works in gated phases (frame the problem → research + options → iterate solutions → baseline requirements → UX + prototype), or end to end without stops when the user explicitly says "fast track". Drafts locally and only writes to the tracker when explicitly asked; offers a clickable journey prototype for UI changes and embeds current-vs-proposed UI screenshots in the PRD.'
---

# prd-pro-max — research-grounded PRDs, in any repo, in four phases

## Core principle

**Product-out, code-validated.** Every claim about current behaviour, the problem and feasibility is checked against the code; the finished PRD contains **zero code, file, function or class names**. Research like an engineer, write like a PM.

Non-negotiables:
1. **Phases run in order, and each ends at the user's sign-off.** Frame the problem → research + options → iterate solutions → baseline requirements → UX + prototype. Never research before the problem is framed, never draft requirements before the solution is approved, never design screens before the baseline is approved. The one exception is **fast track** (below), and only when the user asks for it by name.
2. **A wrong, incomplete or trapped proposal is said out loud**, with a corrected alternative — never quietly fixed inside the PRD, and never a PRD written around it.
3. **Local first. No tracker writes of any kind until the user explicitly asks for the push.** Reading is fine. Holds in every mode, including review rounds. Never ask for an API token in chat.

**When to use:** "improve / rewrite the description of \<any ticket key\>", "write a PRD for \<feature\>", "understand how X works and turn this into a proper PRD", any raw user story that needs to become build-ready requirements, or reviewer comments on a PRD ticket. **Not for:** implementation, code review, or design docs that *should* carry technical detail.

## The phases

Load each phase file **when that phase starts**, not before. Each phase writes its output into the PRD folder and updates `status.md`, so a phase can start in a fresh session from the folder alone.

| Phase | Read | Output in `$D` | Gate — the user… |
|---|---|---|---|
| **1a. Frame the problem** (no code yet) | `phase-1-brainstorm.md` § 1a | `notes.md` § Problem | agrees the problem statement |
| **1b. Research + options** | `phase-1-brainstorm.md` § 1b | `notes.md` § Options, § Code | picks 1–2 directions |
| **2. Iterate solutions** | `phase-2-solution.md` | `notes.md` § Solution (decisions only) | approves the solution |
| **3. Baseline requirements** | `phase-3-requirements.md` (+ `prd-template.md`, `jira-push.md` § Markdown subset + § Size limit) | `PRD.md` without detailed UX | approves the baseline |
| **4. UX + prototype** | `phase-4-ux-prototype.md` (+ `ux-craft.md`; `journey-prototype.md` only if a prototype is built) | §7 design, `journey.html`, `screens/` | is ready to push |
| Review in a Claude Doc (optional, Claude Docs connector only) | `doc-review.md` | an editable doc, one tab per ticket, screenshots included | edits or comments, then asks for the push |
| Push | `jira-push.md` | ticket description + attachments | explicitly asked |

Phase 1b **always produces several options**, even when the ticket names a solution and the code confirms it — the named solution is one of the options. Phase 4 is skipped for a PRD with no UI change.

"Signed off" means an explicit yes to that gate's question. A reply that answers a different question, or trails off, is not one — ask again. Each pass is recorded in `status.md` as one `signoff:` line — gate, date, the user's words — and the lines accumulate across gates.

Ask questions with the agent's structured-question tool where it has one (up to four per round, the recommended answer first), otherwise as a short numbered list.

## Fast track — only when the user says so

Runs every phase end to end with **no gates**, stopping just before the push. Only when the user explicitly asks ("fast track", "fast-track <KEY>"). Never offer it, never infer it from a ticket looking simple.

What changes, phase by phase:
- **1a Problem** — framed by the agent alone from the ticket, no question round.
- **1b Research + options** — research as usual; options as usual; the agent picks its recommendation.
- **2 Solution** — every open question decided with its recommended default. Each such line in `notes.md` § Solution ends `(auto)`.
- **3 Requirements** — as usual: template, code stripped, size check, title proposal.
- **4 UX + prototype** — only if there is a UI change. Prototype yes. Legacy-stack screen → keep the existing design. Layout options are built and judged by the agent: it picks one and logs it in `notes.md` § UX decisions as `(auto)`. Critique pass and all QA as usual; no review rounds.
- **Finish** — humanizer once, `--budget --lint`, archive, `status.md` → `phase: done — fast track, awaiting review`.

**It stops early only for** a ticket proposal that is wrong or trapped (non-negotiable 2), or a scope that is two tickets. It says which, with the corrected alternative, and waits.

**The final report is one review pack**, so the user can check everything at once:
1. Problem statement (one sentence) and the option chosen, with the ones rejected in a line each.
2. Every `(auto)` decision, numbered `A1, A2…`, so the user can override by number.
3. PRD path, budget, proposed title.
4. If a prototype was built: open the contact sheet and the prototype, and list the layout picked.
5. The offer: review in a Claude Doc (`doc-review.md`, only with that connector), or go straight to the push. The doc is built only on a yes.

Overrides re-enter like revisions (`revisions.md` § Line edits; UI changes as phase 4 work), then the PRD waits for the push. Fast track never pushes.

Other entry points (read `revisions.md`): **review comments** on a pushed PRD, **test findings**, **line edits** to an existing PRD. They re-enter at phase 3 (requirement changes) or phase 4 (UI changes).

## Starting any session

**1. Find this skill's folder.** Every command in this skill and its companion files writes the folder as `$PRD_PRO_MAX_DIR`. Resolve it once per session:

```bash
for d in "${PRD_PRO_MAX_DIR:-}" ~/.agents/skills/prd-pro-max ~/.claude/skills/prd-pro-max ~/.codex/skills/prd-pro-max; do [ -f "$d/SKILL.md" ] && echo "$d" && break; done
```

It prints the folder; use that real path in place of `$PRD_PRO_MAX_DIR` in every later command — shell variables do not carry between commands. Nothing printed → the skill is installed somewhere else: set `PRD_PRO_MAX_DIR` to that folder and run it again.

**2. Resolve the workspace.** Nothing in this skill hardcodes a path. From inside the target repo:

```bash
A="$PRD_PRO_MAX_DIR/assets"
eval "$(bash "$A/workspace.sh")"
# → PRD_WORKSPACE  repo root (git toplevel, else the cwd)
#   PRD_REPO       repo folder name — namespaces the archive
#   PRD_DRAFTS     where PRD folders go (<repo-root>/prds by default)
#   PRD_ARCHIVE    durable mirror for this repo
#   PRD_CHROME     browser for the journey runners
```

Re-run the `eval` in each command or substitute the literal values once you have them. `PRD_DRAFTS` is **`<repo-root>/prds`** — override with `PRD_DRAFTS_DIR` or `draftsDir` in `.prd-pro-max/config.json`. The preflight reports whether git ignores it and does not decide for you: committing PRDs is legitimate and so is ignoring them, but a PRD folder holds research notes and screenshots that can quote real customer data, so make it a deliberate per-repo choice the first time and say which one you made.

**3. Discover how the repo wants to be navigated** — once per repo, before any research:

```bash
bash "$A/discover-repo.sh"
```

It lists the repo's agent/contributor convention files, any prebuilt code index (with how stale it is), the docs entry points, the monorepo topology, and the **product register signals** (`ux-craft.md` §0). **Read what it names before researching anything** — a repo's own `CLAUDE.md` / `AGENTS.md` frequently prescribes a research order, and that order wins over anything in this skill. Nested convention files apply to their subtree.

**4. Fetch the ticket** if a key is given, read-only, with whatever tracker tool the agent has (an Atlassian MCP server, a CLI): full fields and comments. **Take the project key from what the user gave you** — any `<PROJECT>-<number>` is valid; never infer a key from habit, and never push to a key you reconstructed rather than read. Capture verbatim: story, stated problem, proposed solution, existing criteria.

**5. Find the folder.** `D="$PRD_DRAFTS/<KEY>-<kebab-headline>"`; one folder per ticket; `NOKEY-<headline>` until a key exists — on getting a key rename the folder **and** rebuild the prototype. **If the folder is missing, check the archive before starting over** (`prd-archive.sh list`). Working files sit beside `PRD.md`: `status.md`, `notes.md`, journey sources, shot list, `qa-artifacts/`. `notes.md` is the one working-notes file, sections in this order: **§ Problem**, **§ Options** (phase 1), **§ Code** (branch/commit header, flags, `file:line`, test data), **§ Solution** (phase 2), **§ UX decisions** (phase 4); it is never pushed. If `status.md` exists, read it and resume at the phase it names — do not redo finished phases.

**6. Name the session** if it is worth naming: the model cannot invoke slash commands, so say it in one line and let the user type `/rename <KEY>-<short-requirement>`. Never block on it.

`status.md` is five lines overwritten at every gate, plus the accumulating `signoff:` lines (and a `doc:` line when a Claude Doc exists), which are kept:
```
phase: 2 — iterate solutions (in progress)
commit: <short sha researched against>
approved: direction B (reuse the existing export flow)
next: decide where the result opens; edge cases for archived items
updated: <date>
signoff: G1 <date> "<user's words>"
signoff: G2 <date> "<user's words>"
```

## Code research — shared by every phase

- **Start from a current checkout.** `git fetch`, and say which branch and commit you researched against (the default branch unless the user names another). Record the commit in `status.md` and `notes.md` § Code.
- **Follow the repo, in this order**, from what `discover-repo.sh` found:
  1. **The repo's own rules.** A convention file that prescribes a research order, a preferred index, or which docs are authoritative beats every generic habit, including the rest of this list.
  2. **The freshest prebuilt index, if there is one** — a knowledge graph, a GitNexus index, a generated wiki, `llms.txt`, ctags, a repomix dump. Go concept → nodes/pages → files, then **confirm every hit in the source**: an index tells you *where*, never what the code does today. Check its staleness first — an index older than HEAD answers confidently and wrongly; if nothing is fresh, treat it as absent. Never read a huge index file whole; query it.
  3. **Parallel search agents, one per subsystem**, where the agent supports them and the repo's rules allow them — asked for *user-facing behaviour + exact UI labels/terms + flags and defaults + file:line*, not code dumps, under ~400 words. The default when the repo has no index, and the fastest route for breadth even when one exists. If a result fails (error, no file:line, "could not find" on something load-bearing), re-run that one on a stronger model and say so in one line.
  4. **Glob/grep last**, scoped to the packages the topology says are relevant.
- **Confirm load-bearing claims yourself** (a default, a gate, a validation rule) by reading the exact lines. Summaries are lossy; a wrong summary becomes a wrong requirement.
- Code locations, flags and test data go into `notes.md` § Code as you find them — never into `PRD.md`.
- "How are A and B connected" questions: trace the actual end-to-end path rather than reading each end in isolation.

## Archive — a working folder is not durable storage

The PRD body survives on the ticket once pushed. The research notes, the prototype sources and the shot list exist nowhere else, and a folder inside a repo is one `git clean -fdx`, one branch switch or one impatient `rm -rf` away from gone. Mirror the folder to `$PRD_ARCHIVE` — outside the repo, namespaced per repo — **at the end of phase 3, after every prototype build round, and after the push**:

```bash
bash "$A/prd-archive.sh" save    "$D"          # or just the slug
bash "$A/prd-archive.sh" list
bash "$A/prd-archive.sh" restore <KEY>-<slug>
```

It is `rsync --delete`, so re-running is idempotent and cheap; `qa-artifacts/` is excluded. After a restore, rebuild the prototype: an archived `journey.html` may predate the last source edit.

## Prerequisites — nothing to install

This skill vendors **no dependencies**. The journey runners drive an already-installed Chrome over the DevTools Protocol and audit accessibility with the host project's axe-core when the repo has one, else a built-in subset. No `node_modules`, no `npm install`, no browser download. Everything is **optional and feature-scoped** — drafting a PRD needs none of it. The preflight reports what is present and never blocks:

```bash
bash "$PRD_PRO_MAX_DIR/assets/workspace.sh" --check
```

| Need | For | Only when |
|---|---|---|
| Node 22+ | the journey runners (built-in WebSocket) | the PRD changes a screen |
| Chrome / Chromium / Edge / Brave | journey QA + screenshots | the PRD changes a screen |
| Python 3.9+ | `--budget --lint`, publishing to the tracker | drafting checks, and the push |
| `rsync` | mirroring a PRD folder to the archive | archiving |
| bash | the shell helpers — macOS/Linux, or Windows via WSL/Git Bash | always |

If something needed is missing, say so once with the command to install it and carry on with the parts that do work. `QUICKSTART.md` is for humans; `CHANGELOG.md` records each version and the known gaps. The version lives in this file's frontmatter and is read from there by everything else (`node assets/version.mjs`, `--version` on each runner, the preflight header). **MAJOR is reserved for a breaking change to what other repos have committed** — the `.prd-pro-max/` directory, its config keys, or the `data-journey-*` selector contract.

## Token discipline

- **Never read a PNG during build/QA/shoot loops.** QA output is the gate. `shoot-journey.mjs` writes `qa-artifacts/contact-sheet.png` (every shot, downscaled, captioned) — look at that one image once per shoot round; open a full-size PNG only for a defect the sheet cannot show.
- **Batch prototype edits**: one build + one QA + one shoot per batch of changes, never per tweak. No shoot until QA is clean.
- Run the build/QA/shoot loop and the push inline. Report pass/fail, paths and failures — not logs.
- `--budget --lint` runs at the points the phase files name, not after every edit.
- Read companion files once per session; don't re-read a file whose content is already in context.

## Rules and red flags — stop if you catch yourself

**Content**
- A file, function, class, DTO or internal field name in `PRD.md` — rewrite as behaviour; park the detail in `notes.md` § Code. External contracts (HTTP headers, status codes, a caller's payload, vendor wire formats) are allowed; the product's own services, classes and schemas are not.
- Security states the property ("tampering is detected"), never the mechanism, unless a third party must reproduce it.
- Inventing a term the product already has a name for.
- Overclaiming: what you could not verify goes in §11 as "to confirm", not asserted as fact.
- Priority tags (`(Should)`) or an id scheme (`R3`) on requirements — `prd-template.md` §6. Optional means a §4 Non-goal.
- Parking an open question in the PRD instead of asking it (phase 2), or, in fast track, instead of deciding it as `(auto)`.
- Background, assumptions and rollout sprawling. A PRD whose first screen is a subsystem tour has buried the requirements.
- Reporting a PRD that has not been through the humanizer and a final `--budget --lint`.

**Process**
- Starting a phase before the previous gate was passed, or writing requirements around a proposal you know is broken.
- Checking the code before the problem statement is agreed (phase 1a), outside fast track.
- Presenting only one option in phase 1b.
- Running fast track without the user asking for it by name, or pushing at the end of one.
- Pushing while Claude Doc edits or comments are not yet synced into `PRD.md`, or pushing from the doc instead of `PRD.md` (`doc-review.md` § Before the push).
- Any tracker write without an explicit ask. A story point or any sizing field — ever; points are the developer's estimate, and the PRD never proposes a size.
- A ticket title over 70 characters, or one carrying the reason (`so that…`).
- **A project, product or repo baked in.** Take the ticket key from the user, the paths from `workspace.sh`, the research order from the repo's own convention files, and the journey's stack from the repo. If you find yourself typing a project key or a path from memory, stop.
- **Deciding by accident whether PRD folders are committed or ignored.** Either is fine; say which.

**UI**
- Designing a screen without naming the register (`ux-craft.md` §0) — derived from the repo's docs and discovery signals, never from feature code, never from the last repo you worked in.
- Drawing the proposed UI before the UX brief and the full state set.
- Building a prototype nobody said yes to, or a UI PRD with a prototype but without paired current/proposed screenshots, each captioned.
- Fabricating UI the PRD does not change: out-of-scope screens render as "not changed by this PRD" placeholders, never invented content (`journey-prototype.md` rule 9).
- Screenshots as "attached as x.png" pointers instead of inline images.
- Reading screenshots one by one, or rebuilding after every small edit.
- Showing the user a UX round the skill could have caught itself: wrong entry screen, a scope-check flag, an off-product look, no critique pass.
- Polishing one layout round after round instead of offering 2–3 options first (phase 4 step 4).
- A UX decision made in a round that is not in `notes.md` § UX decisions and §7 by the next build.

## Quick reference

| Need | Command / file |
|---|---|
| Skill folder | the lookup in § Starting any session → `$PRD_PRO_MAX_DIR` |
| Preflight | `bash $PRD_PRO_MAX_DIR/assets/workspace.sh --check` |
| Paths | `eval "$(bash $PRD_PRO_MAX_DIR/assets/workspace.sh)"` |
| Discover the repo | `bash $PRD_PRO_MAX_DIR/assets/discover-repo.sh` |
| Budget + lint | `python3 $PRD_PRO_MAX_DIR/assets/jira-push.py --budget --lint "$D"` |
| Build + QA | `node $PRD_PRO_MAX_DIR/assets/qa-journey.mjs --dir "$D" --build` |
| Shoot | `node $PRD_PRO_MAX_DIR/assets/shoot-journey.mjs --dir "$D"` → `screens/`, `qa-artifacts/contact-sheet.png` |
| Archive | `bash $PRD_PRO_MAX_DIR/assets/prd-archive.sh save "$D"` |
| Doc review (optional) | `doc-review.md` |
| Push | `jira-push.md` (only on an explicit ask) |
| Review / tests / edits | `revisions.md` |
| Section skeleton | `prd-template.md` |
| Register, states, copy | `ux-craft.md` |

**Per-repo knowledge lives in `<repo-root>/.prd-pro-max/`**, written once and worth committing — it stops the next person re-deriving the stack:

| File | Holds |
|---|---|
| `config.json` | `draftsDir`, `register` (+`registerNote`), `devices` — the machine-readable choices |
| `stack.md` | which app, bundler, design system, import depth, and why — headed with `prd-pro-max <version>` and the date |
| `journey-build.sh` | how this repo compiles a prototype (a PRD folder may override) |
| `journey.contract.mjs` | selector overrides, if the app needs them |

`register` drives which devices the journey is QA'd and shot on (`ux-craft.md` §0 → `assets/devices.mjs`): a consumer-register repo is judged on a phone by default — real emulation, with touch and device pixel ratio. **Stamp what you write:** a `stack.md` several releases behind is the first thing to re-check when a build breaks.

**QA exit codes:** `0` clean · `1` a real failure · `2` setup error (no browser, folder or built HTML) · `3` the journey has not been written yet. Report `2` and `3` as "not set up", never as a regression.
