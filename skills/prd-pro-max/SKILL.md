---
name: prd-pro-max
version: 1.0.0
description: 'Use when the user asks to write, improve, rewrite, or "make product-grade" a PRD, requirement, user story, or the description of a tracker ticket — or to research and validate a feature/change against the code before drafting requirements. Repo-, product- and project-agnostic: it resolves its own paths, discovers how the repo wants to be navigated, grounds every claim in the code, drafts locally first, and only writes to the tracker when explicitly asked. Offers a clickable journey prototype for UI changes and embeds current-vs-proposed UI screenshots in the PRD.'
---

# prd-pro-max — research-grounded PRD authoring, in any repo

## Core principle

A good PRD is **product-out but code-validated**: every claim about current behaviour, the
problem, and feasibility is checked against the actual code first — but the finished PRD
contains **zero code, file names, function names, or class names**. You research like an
engineer and write like a product manager.

Three non-negotiables:
1. **Never draft the PRD before validating the problem AND the proposed solution against
   the code.** A confident PRD built on a misread of the system is worse than no PRD.
2. **If the proposed solution is wrong, incomplete, or has a hidden trap, STOP and tell the
   user — with a corrected alternative — before writing.** Do not quietly "fix" it inside
   the PRD, and do not write a PRD around a broken proposal.
3. **Local first, always. Never touch Jira unless the user explicitly asks.** The
   deliverable is a file on disk in the repo's drafts folder. Pushing to a ticket is a
   separate, opt-in step.

## When to use

- "Improve / rewrite the description of \<any ticket key\>"
- "Write a PRD for \<feature\>", in any repo or product
- "Understand how X works and turn this requirement into a proper PRD"
- Any raw user story / one-liner that needs to become build-ready requirements

**Not for:** implementation, code review, or design docs that *should* contain technical
detail. This skill produces product requirements only.

## Prerequisites — nothing to install

This skill vendors **no dependencies**. The journey runners drive an already-installed
Chrome over the DevTools Protocol and audit accessibility with the host project's axe-core
when the repo has one, else a built-in subset. There is no `node_modules`, no `npm install`,
no browser download.

Everything below is **optional and feature-scoped** — drafting a PRD needs none of it. Run
the preflight; it reports what is present, names the install command for what is not, and
never blocks:

```bash
bash "$HOME/.claude/skills/prd-pro-max/assets/workspace.sh" --check
```

| Need | For | Only when |
|---|---|---|
| Node 22+ | the journey runners (built-in WebSocket) | the PRD changes a screen |
| Chrome / Chromium / Edge / Brave | journey QA + screenshots | the PRD changes a screen |
| Python 3.9+ | publishing to the tracker | the user asks you to push |
| `rsync` | mirroring a PRD folder to the archive | archiving |
| bash | the shell helpers — macOS/Linux, or Windows via WSL/Git Bash | always |

If something needed is missing, say so once with the command to install it and carry on with
the parts that do work — never abandon the PRD over an absent optional tool. A human-facing
`QUICKSTART.md` sits next to this file, and `CHANGELOG.md` records what changed in each
version (and, under Unreleased, the gaps that are known rather than forgotten).

The version is declared in this file's frontmatter and read from there by everything else:
`node assets/version.mjs`, `--version` on each runner, and the preflight header. **MAJOR is
reserved for a breaking change to what other repos have committed** — the `.prd-pro-max/`
directory, its config keys, or the `data-journey-*` selector contract.

---

## Workflow

### 0. Resolve the workspace (first thing, every run)

Nothing in this skill hardcodes a path. Run this from inside the target repo and use the
values it prints for the rest of the run:

```bash
A="$HOME/.claude/skills/prd-pro-max/assets"
eval "$(bash "$A/workspace.sh")"
# → PRD_WORKSPACE  repo root (git toplevel, else the cwd)
#   PRD_REPO       repo folder name — namespaces the archive
#   PRD_DRAFTS     where PRD folders go
#   PRD_ARCHIVE    durable mirror for this repo
#   PRD_CHROME     browser for the journey runners
```

Shell state does not persist between commands, so either re-run the `eval` in each command
or substitute the literal values once you have them.

`PRD_DRAFTS` is **`<repo-root>/prds`** — one obvious place per repo, at the root, findable
by someone who has never heard of this skill. The preflight reports whether git ignores it
and does not decide for you: committing PRDs is legitimate (they are product docs) and so
is ignoring them, but a PRD folder holds research notes, prototype sources and screenshots
that can quote real customer data, so make it a deliberate per-repo choice the first time
and say which one you made. Override the location with `PRD_DRAFTS_DIR`.

Then find out how this repo wants to be navigated — once per repo, before any research:

```bash
bash "$A/discover-repo.sh"
```

It lists the repo's agent/contributor convention files, any prebuilt code index (with how
stale it is), the docs entry points, the monorepo topology, and the **product register
signals** (platform, auth, localisation, data density, design system, analytics — see
`ux-craft.md` §0). **Read what it names before researching anything** — a repo's own `CLAUDE.md` / `AGENTS.md` frequently prescribes a
query-resolution order, and that order wins over anything in this skill. Nested convention
files apply to their subtree; the one nearest the code you are reading is the most specific.

Naming the session helps a long run stay findable, but the model cannot invoke slash
commands. If it is worth naming, say so in one line and let the user type
`/rename <KEY>-<short-requirement>`. Never block on it.

### 1. Intake the requirement
- Given a ticket key, fetch it (`mcp__mcp-atlassian__jira_get_issue`, include comments +
  rendered fields). Given text, use it directly.
- **Take the project key from what the user gave you.** Any `<PROJECT>-<number>` is valid;
  this skill is not tied to one project, board or product. Never infer a key from habit,
  and never push to a key you reconstructed rather than read.
- Capture verbatim: the user story, the stated problem, the proposed solution, and any
  existing acceptance criteria. Note the service(s)/app(s) implied.

### 2. Research the code
Do **not** grep the whole codebase blindly, and do not assume any particular index exists.
Work from what `discover-repo.sh` (step 0) actually found, in this order:

1. **The repo's own rules.** If a convention file prescribes a query-resolution order, a
   preferred index, or which docs are authoritative, follow it. It beats every generic
   habit, including the rest of this list.
2. **The freshest prebuilt index, if there is one** — a knowledge graph
   (`graphify-out/graph.json` and friends), a GitNexus index, a generated wiki, `llms.txt`,
   a ctags/`TAGS` file, a repomix dump. Go concept → nodes/pages → files, then **confirm
   every hit in the source**: an index tells you *where*, never what the code does today.
   Check its staleness first — the discovery output flags an index older than HEAD, and a
   stale index answers confidently and wrongly. If nothing is fresh, treat it as absent.
3. **Parallel `Explore` subagents** — one per subsystem — asked for *user-facing behaviour
   + exact UI labels/terms + file:line*, not code dumps. This is the default when the repo
   has no index, and it is also the fastest route for breadth even when one exists: it
   keeps your context lean and returns conclusions.
4. **Glob/Grep last**, scoped to the packages the topology says are relevant.
5. For "how are A and B connected" / cross-service flow questions, trace the actual
   end-to-end path rather than reading each end in isolation.

Goal: be able to state the **current behaviour** precisely and locate where the change
lands — enough to judge feasibility and correctness.

### 3. Pin the EXACT problem statement
Restate the problem in one sentence, grounded in what the code actually does today. Vague
tickets usually hide a precise defect (e.g. "the knowledge base is rendered once before the
agent loop and reused unchanged across every turn"). Find that precise version.

### 4. Validate the proposed solution — the critical gate
Interrogate the proposal against the code and against domain/protocol/provider realities:
- Does it actually solve the pinned problem, or only a symptom?
- Does it fit the existing architecture, or fight it?
- **Reuse over reinvent:** is there an existing platform capability, UX pattern or term to
  reuse (an existing condition builder, an existing config surface)? Prefer it and name it.
- Edge cases, protocol constraints, interactions with other tickets, backward compatibility.

**If the proposal is correct** → proceed to draft.
**If it is wrong or incomplete** → surface it now: what's wrong, why, and a concrete
corrected alternative. Use `AskUserQuestion` if a decision is genuinely theirs. Get
sign-off before drafting.

### 5. Draft the PRD locally — product-only

**Always write to disk first:**

```
$PRD_DRAFTS/<TICKET-KEY>-<kebab-headline>/PRD.md
```

- One folder per ticket, named `<KEY>-<kebab-case-headline>`. Derive the headline from the
  *rewritten* product-grade title, not the vague original. No key yet (unticketed feature)?
  Use `NOKEY-<kebab-headline>` and rename once a key exists.
- The main file is always `PRD.md`, and it stays **Jira-description-compatible Markdown** —
  authored under the formatting rules in step 6 so it can be pushed unchanged. Anything not
  Jira-safe (local file links, diagrams, notes) goes in sibling files.

Use `prd-template.md` in this skill directory as the section skeleton. Write for a
product/eng-lead reader. Reuse the product's real terminology (the exact UI labels and
concept names found in step 2) so the PRD maps cleanly to what exists. **Strip all code:**
no file paths, function/class names, DTO fields, or language. Behaviour, not implementation.

Report the file path when done, plus the proposed title rewrite as before → after (as text
— do not apply it).

#### Archive it — a working folder is not durable storage

The PRD body survives on the ticket once pushed. The research notes, the prototype sources
and the shot list exist nowhere else, and a folder inside a repo is one `git clean -fdx`,
one branch switch or one impatient `rm -rf` away from gone — more so when it is git-ignored,
since then nothing in git remembers it existed.

Mirror the folder to `$PRD_ARCHIVE` — outside the repo, namespaced per repo, untouched by
anything in it — **after writing the PRD, after building the prototype, and after pushing
to Jira**:

```bash
bash "$A/prd-archive.sh" save    "$PRD_DRAFTS/<KEY>-<slug>"   # or just the slug
bash "$A/prd-archive.sh" list
bash "$A/prd-archive.sh" restore <KEY>-<slug>
```

It is `rsync --delete`, so re-running is idempotent and cheap. `qa-artifacts/` is excluded
(one QA run regenerates it). **If a PRD folder is missing, check the archive before
rebuilding anything** — and after a restore, rebuild the prototype: an archived
`journey.html` may predate the last source edit.

#### The Jira title must be SHORT

The `summary` field is a **one-line label in a backlog row**, not a summary of the PRD. That
work is done by §1 of the document. Rules:

- **≤ 70 characters. Hard ceiling 80.** Count them before proposing it; Jira truncates the
  rest in board and list views, so a long title is invisible where it is actually read.
- **One clause.** Name the change and stop. No `so that…`, no `in order to…`, no `which
  allows…` — the justification lives in the PRD.
- **No colon-plus-explanation** and **no prefixes** — not `PRD:`, `[Feature]`,
  `Enhancement -`, or the service name unless it genuinely disambiguates.
- Sentence case, no trailing period. Lead with the verb or the object, whichever a reader
  scans for.

Good — `Refresh the knowledge base on every agent turn` (44)
Good — `Let reviewers reopen a draft after a validation error` (52)
Bad — `Refresh the knowledge base on every agent turn so the model sees updated rule content instead of a stale snapshot rendered once before the loop begins` (150 — this is §1, not a title)
Bad — `PRD: Decision agent for voice — enable agentic handling of voice-initiated cases end to end` (91, prefixed, two clauses)

If it will not fit, the title is trying to carry the *reason*. Cut the reason.

### 6. If the PRD touches the UI — design it, then offer a journey prototype

Whenever the requirement involves any UI interaction, new/changed screen, drawer, modal or
nav change: **ask the user** (via `AskUserQuestion`) whether to build a clickable journey
prototype in the same PRD folder. Only build on a yes.

**Design the proposed UI before authoring it — read `ux-craft.md` in this skill directory
first, starting with its §0.** Nothing in that file is universal: density, motion, guidance,
how much invention is allowed and whether the primary input is a keyboard or a thumb all
follow from the **product register** — internal operator tool, business self-serve, consumer
app, public/marketing, or developer-facing. Derive it from the high-level artifacts the
discovery step surfaced (convention files, README, docs index, register signals) — **not by
reading feature source**, which tells you what renders and not who is on the other side of
it. Register is per *surface*, not per repo. If the signals are genuinely ambiguous, ask with
`AskUserQuestion` instead of guessing: a screen aimed at the wrong person survives review
because nothing about it looks broken. Name the register on the first line of §7.

With the register named, design the screens: whatever the prototype shows is what gets
built, so they are a design decision, not an illustration. The five-line UX brief (the
human, the one verb, the focal element, frequency, what it must not become), reuse over
invention, the full state set (empty, loading, validation error, failure, success,
permission, 0/1/many, long content — plus the register's own additions, such as offline and
RTL for a consumer app or roles and tenant scoping for self-serve), the copy for every label
/ button / error, and the path through it by the register's primary input. Those decisions go
into **§7 of the PRD**, not only into the prototype — a decision that exists only in the
pixels gets re-litigated in the sprint.

The content replicates the **real end-user journey starting from the app's home page and
its real navigation** — not a design-system showcase. prd-pro-max ships the procedure and the
QA gates, not a shell or a bundler: those are discovered from the repo, so the prototype
compiles against the versions the real app uses. Full instructions:
**`journey-prototype.md`** in this skill directory.

**A UI PRD shows the UI.** Once the prototype is built, shoot its screenshots and embed them
in `PRD.md`: the **current state in §2** and the **proposed state in §7**, paired on the same
screen with the same data, every image captioned with what to notice and the requirement it
demonstrates. The prototype renders both because the journey holds a `current`/`proposed`
variant (journey-prototype.md rule 10), so the "before" is the code-read current screen, not
a strawman — and no running app, backend or login is needed for either.

```bash
D="$PRD_DRAFTS/<KEY>-<slug>"
cp "$A/journey-shots-template.mjs" "$D/journey.shots.mjs"   # once, then fill in
node "$A/qa-journey.mjs"    --dir "$D" --build              # build + QA first
node "$A/shoot-journey.mjs" --dir "$D"                      # → $D/screens/*.png + screens.md
```

2–6 images total — the attached `journey.html` is the full walkthrough; the PRD images are
what a reviewer actually sees in the ticket. Re-shoot after every prototype edit.

### 7. Jira — only on explicit request

**Do not update Jira as part of drafting.** Fetching a ticket (step 1) is read-only and
fine; writing is not. Push only when the user says so ("update the ticket", "push it to
Jira", "sync \<KEY\>").

**One command does the whole push** — attachments, inline screenshots, description, title:

```bash
P="$A/jira-push.py"
python3 "$P" --check-credentials                        # once per machine
python3 "$P" <KEY> "$D" --dry-run                       # builds the ADF, uploads nothing
python3 "$P" <KEY> "$D" --summary "Short one-clause title" --attach journey.html
python3 "$P" <KEY> "$D" --verify                        # round-trip check
```

It reads `PRD.md`, attaches every `screens/*.png` it references plus anything in
`--attach`, converts the document to ADF, and PUTs it. Confirm the exact issue key first
(never push to a key you inferred loosely), then report what changed.

**Credentials** resolve from `JIRA_URL` / `JIRA_USERNAME` / `JIRA_API_TOKEN`, else
`~/.config/prd-pro-max/credentials`, else an interactive prompt. If none are available the
script exits with instructions — **ask the user to run `--save-credentials` themselves in a
terminal**. Never ask for an API token in chat: it is a password and the transcript is not
the place for it.

- **`--summary`** is the short one-liner from step 5, **≤70 chars**; the script hard-fails
  above 80. Show before → after in your report.
- **`--attach journey.html`** whenever a prototype was built. The PRD's UI story is only
  reviewable if the reader can click it, and the built HTML is self-contained and offline.
  Attach the **built `journey.html` only** — never the prototype sources, the QA artifacts,
  or `PRD.md` (the PRD *is* the description; a duplicate file invites drift).
- **Rebuild + re-run QA before pushing.** An attachment is a published artifact; a stale or
  QA-failing HTML is worse than none. If QA has a hard failure, say so and attach nothing.
- The local `./journey.html` line in §7 is rewritten to the attachment pointer
  automatically — a local path means nothing to a reader.
- Re-running **reuses** already-uploaded images via `.jira-media.json`, so a second push
  does not litter the ticket with duplicates. Other attachments (`--attach`) are *not*
  deduplicated: re-uploading the same filename adds a second copy, so mention the previous
  one is superseded or ask first.
- Pushing to the ticket authorizes these attachments; they are part of the same request,
  not a separate remote op.

#### Why the screenshots go up as ADF, not Markdown

A Markdown `![alt](screens/01-….png)` in a description renders as a **broken image**: the
Markdown→ADF converter has no idea that filename is an attachment on the issue. Jira itself
supports inline images fine — the description just has to carry an ADF `mediaSingle` node.
The chain the script implements (Jira Cloud):

1. `POST /rest/api/3/issue/{key}/attachments` → numeric attachment id.
2. `GET /rest/api/3/attachment/content/{id}` **with redirects disabled** → `303`, and the
   `Location` header is `https://api.media.atlassian.com/file/<mediaId>/binary?token=…`.
   That UUID is the mediaId — it is *not* the numeric attachment id and appears nowhere in
   the attachment REST object, so this redirect is the only route to it.
3. Build `mediaSingle` wrapping
   `media {type:"file", id:<mediaId>, collection:"", alt, width, height}`. `collection` is
   the empty string; there is no collection to look up.
4. `PUT /rest/api/3/issue/{key}` with the whole description as ADF.

Do not go back to pushing the description as Markdown to save a step. Inline screenshots are
the difference between a reviewer seeing the change and a reviewer reconstructing it from
prose, and emitting ADF ourselves is also what keeps literal identifiers intact.

#### Markdown the emitter understands

The built-in converter handles the subset `prd-template.md` produces: `#`–`######` headings,
paragraphs, `-` bullet lists, `1.` ordered lists, pipe tables, `---` rules, and inline
`**bold**`, `*italic*`, `` `code` `` and `[links](url)`. Text is carried **verbatim**, so a
literal `+` survives and `_` is not read as emphasis.

Still true, because they are Markdown-level, not converter-level:

- **Never put a blank line between list items** — ordered or bulleted. A blank line ends the
  list and starts a new one, which restarts the numbering at 1. Items must be consecutive
  lines.
- **Number ordered lists explicitly** (`1.` `2.` `3.`).
- **Keep each list item to one paragraph.** If an item needs two, fold it into one
  sentence-run or promote it to its own `###` sub-heading.
- Blank line **before** the first item and **after** the last — just not between them.
- Do not emit Jira wiki markup (`h2.`, `{code}`, `*bold*`); the source stays Markdown.
- **Not supported: nested lists, blockquotes, fenced code blocks, and images anywhere other
  than on their own line.** The template emits none of these; if you add one it degrades to
  plain text rather than being dropped, but check the `--dry-run` ADF before pushing.

Correct:
```
1. First item, one paragraph.
2. Second item, one paragraph.
3. Third item.
```
Broken (renders as 1. 1. 1.):
```
1. First item.

2. Second item.
```

**Always run `--verify` after pushing.** It re-fetches the description and checks the inline
media count matches, that no raw `![…]` survived, and that the tables came back.
Round-tripped ordered lists appear as all `1.` in the raw ADF — that is ADF's
representation, not a bug; Jira renders them 1, 2, 3. Don't "fix" it.

The same script covers ad-hoc uploads with no PRD involved — omit the folder:
`python3 "$P" <KEY> --attach path/to/file.pdf`.

## PRD sections — use `prd-template.md`

The full section skeleton lives in `prd-template.md` in this skill directory:

- summary → background/current behaviour (with a concrete "before" example) → problem
  statement (+ why it matters + one-liner) → goals & success metrics (incl. no-regression) →
  proposed behaviour (validated) → scope/non-goals (the one home for deferred work, each
  with a reason) → requirements (numbered, all of them required — no priority tags) → UX &
  key flows → illustrative before/after examples → acceptance criteria (numbered; Gherkin
  for critical behaviour) → test-case table → assumptions/dependencies/open-questions/
  unverified → rollout/migration/backward-compat.

Right-size every time: short sections for small changes, expanded for big/risky ones. Follow
best PRD practice; the template is a baseline, not a ceiling.

## Rules & red flags

- **Zero code in the PRD.** If a sentence names a file, function, class or field → rewrite
  it as behaviour. (The requirement's own observable structure — e.g. message ordering — is
  product-observable and allowed; internal names are not.)
- **Don't invent terms.** If the product already calls it "Condition Group" / "Handover
  To", use that.
- **Don't skip the validation gate.** Drafting before step 4 is the most common failure —
  it produces a polished PRD for the wrong solution.
- **Don't overclaim.** What you couldn't verify goes in Assumptions as "to confirm", not
  asserted as fact.
- **Never write to Jira unprompted.** Running the skill on a ticket key authorizes
  *reading* it, nothing more. The ticket update waits for an explicit ask.
- **Never ask for a Jira API token in chat.** Point the user at `--save-credentials`.
- **Decide once whether PRD folders are committed or ignored, and say which.** They hold
  research notes and screenshots that can quote real customer data. Either choice is fine;
  drifting into one by accident is not.
- **No project, product or repo is baked in.** Take the ticket key from the user, the paths
  from `workspace.sh`, the research order from the repo's own convention files, and the
  journey's stack from the repo. If you find yourself typing a project key or a path from
  memory, stop.
- **`PRD.md` stays Jira-pushable.** Keep the Markdown inside the subset the converter
  understands (step 7) even while it's local-only, so pushing later is one command, not a
  rewrite.
- **Screenshots go inline, never as "attached as x.png" pointers.** `jira-push.py` emits
  ADF media nodes so the images render in the description itself. A pointer line makes the
  reviewer hunt the attachments strip, which is the review the screenshots exist to prevent.
- **Don't build a UI prototype unasked** — offer it, wait for the yes.
- **Never let the Jira title run long.** ≤70 chars, one clause, no prefix, no "so that". If
  it does not fit, you are putting the reason in the title — cut the reason, not the meaning.
- **No priority tags on requirements.** Every requirement in §6 is required. Anything
  optional is a §4 Non-goal with a reason (or a follow-up ticket) — never a
  `(Should)`/`(Could)` line that engineering has to interpret.
- **No id scheme on requirements either.** A plain numbered list, and acceptance criteria
  and test cases carry no back-reference. Two id systems on one line (`2. (R3) …`) read as
  noise, and Jira renders ordered lists with its own numbering anyway, so a hand-maintained
  id would drift from what the ticket displays.
- **Name the register before designing anything.** Derive it from the repo's high-level
  docs and the discovery signals, never from reading feature code, and never from the last
  repo you worked in. Density, motion, guidance, invention budget and primary input all hang
  off it, so an unnamed register means five decisions were made by reflex.
- **Don't draw the proposed UI before designing it.** Jumping to "a drawer with three
  fields" without the `ux-craft.md` brief produces a screen that is plausible and wrong —
  and a screenshot everyone approves. Reuse the app's existing pattern, decide every state,
  and write the copy; a state you never drew is a state nobody builds.
- **A UI PRD without a current/proposed screenshot pair is unfinished.** Once a prototype
  exists, shooting the images is two commands — skipping it leaves the reviewer
  reconstructing today's screen from memory, which is exactly the misreading the prototype
  was built to prevent. Every image captioned; every proposed shot paired with its current
  counterpart on the same screen and data (a genuinely new screen is the one exception, and
  the caption says so).
- **Never fabricate UI the PRD doesn't change.** Render the structure of out-of-scope
  screens/tabs/panels (removing them misrepresents the product) but not their contents — a
  short "not changed by this PRD" placeholder instead of invented blocks. A reviewer reads
  every pixel as the current product, so a guessed detail becomes a requirement nobody
  agreed to. Realistic sample data inside an in-scope screen is not fabrication; a surface
  you mocked up from memory is. See `journey-prototype.md` rule 9.
- **Never hardcode a path.** Everything comes from `workspace.sh`. A path baked into a
  command is the bug that makes this skill single-machine.

## Quick reference

| Step | Action | Tool |
|------|--------|------|
| Preflight | tools, drafts dir, browser, deps | `assets/workspace.sh --check` |
| Resolve paths | workspace · drafts · archive · chrome | `eval "$(bash assets/workspace.sh)"` |
| Discover the repo | conventions · indexes (+staleness) · docs · topology | `assets/discover-repo.sh` |
| Intake | Fetch ticket | `jira_get_issue` (include comments) |
| Locate code | repo's rules → fresh index → Explore → grep | whatever `discover-repo.sh` found |
| Breadth research | user-facing behaviour + labels per subsystem | parallel `Explore` subagents |
| Draft | Section skeleton → `$PRD_DRAFTS/<KEY>-<slug>/PRD.md` | `prd-template.md` |
| Pick the register | signals → operator / self-serve / consumer / marketing / developer | `ux-craft.md` §0 |
| Design the proposed UI | UX brief → reuse → full state set → copy → checks | `ux-craft.md` §1–§7 |
| UI flow (opt-in) | discover stack → author shell → build → QA | `journey-prototype.md` |
| Screenshots (UI PRDs) | current in §2, proposed in §7, captioned + paired | `assets/shoot-journey.mjs` |
| Publish (opt-in) | attachments + inline screenshots + description + title | `assets/jira-push.py` (`--dry-run` → push → `--verify`) |
| Protect | mirror outside the repo, every time it changes | `assets/prd-archive.sh save` |

**Per-repo knowledge lives in `<repo-root>/.prd-pro-max/`**, written once and worth committing —
it is what stops the second person re-deriving the stack or inheriting a copy that predates a
bundler upgrade:

| File | Holds |
|---|---|
| `config.json` | `draftsDir`, `register` (+`registerNote`), `devices` — the machine-readable choices |
| `stack.md` header | the skill version that derived it, so a stale note is visible |
| `stack.md` | which app, bundler, design system, import depth, and why |
| `journey-build.sh` | how this repo compiles a prototype (a PRD folder may override) |
| `journey.contract.mjs` | selector overrides, if the app needs them |

`config.json` is how a repo's decisions reach everyone rather than living in one person's
environment: `draftsDir` moves the PRD folders, and `register` drives which devices the
journey is QA'd and shot on (`ux-craft.md` §0 → `assets/devices.mjs`). A consumer-register
repo is judged on a phone by default — real emulation, with touch and device pixel ratio,
not a narrow desktop window.

**QA exit codes:** `0` clean · `1` a real failure · `3` the journey has not been written yet.
Report `3` as "not set up", never as a regression.

**Stamp what you write.** Put `prd-pro-max <version>` and the date in the header of
`.prd-pro-max/stack.md` when you create or revise it — a discovery note whose version is
several releases behind is the first thing to re-check when a build breaks. Get the version
from `node assets/version.mjs`, or read it off the preflight header.

**Before pushing, lint the Markdown:** `python3 assets/jira-push.py <KEY> "$D" --lint`. It
names anything outside the converter's subset (nested lists, fenced blocks, blockquotes,
inline images mid-sentence, a blank line between ordered-list items) instead of letting it
degrade to plain text on the ticket. `--dry-run` and the push print the same warnings.
