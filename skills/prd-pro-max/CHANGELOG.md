# Changelog

All notable changes to **prd-pro-max**. Format follows [Keep a Changelog](https://keepachangelog.com);
versioning is [semantic](https://semver.org), with one local rule that matters more than the rest:

> **MAJOR** is reserved for a breaking change to something *other repos have committed* —
> the `.prd-pro-max/` config directory, its `config.json` keys, or the `data-journey-*`
> selector contract. Those live in other people's repositories, so breaking them costs
> everyone a migration. **MINOR** adds a capability. **PATCH** fixes behaviour.

The version is declared in `SKILL.md`'s frontmatter and read from there by
`assets/version.mjs`; nothing duplicates it. Check it with:

```bash
node "$PRD_PRO_MAX_DIR/assets/version.mjs"
bash "$PRD_PRO_MAX_DIR/assets/workspace.sh" --check   # prints it in the preflight
```

`$PRD_PRO_MAX_DIR` is the skill's folder — SKILL.md § Starting any session finds it.

---

## [Unreleased]

Known gaps, recorded so they are not rediscovered:

- **`assets/cdp.mjs` is young.** 375 lines of Chrome DevTools Protocol driver, exercised so
  far only against hand-authored HTML. Run it against a real design-system prototype before
  a second team depends on it.
- **House style is not configurable.** "Every requirement is required, no priority tags, no
  requirement IDs" is stated as a rule. Teams with formal traceability requirements will
  need it as a setting rather than a law.
- **No confidentiality guidance** for screenshots or research notes that may quote real
  customer data. The tooling reports whether the drafts folder is git-ignored; it says
  nothing about what to mask.
- **Attachments are read fully into memory** before upload. Fine for HTML and PNGs, not for
  a screen recording.
- **Jira Cloud only.** Jira Server/Data Center uses different auth and a different
  attachment model; the inline-image pipeline is Cloud-specific by design.

- **The archive still defaults to `~/.claude/prd-pro-max-archive/`.** It works under any
  agent, but the name says Claude. Moving it would orphan existing archives, so it waits for a
  migration step (`PRD_ARCHIVE_ROOT` overrides it today).
- **The Claude Doc review (`doc-review.md`) needs the Claude Docs connector.** Other agents
  skip it; the Markdown flow is complete without it.

---

## [1.2.0] — 2026-12-08

The workflow is now **phased with sign-offs**, and the PRD, UX and push guidance carries the
review-driven upgrades below. Nothing committed in other repos changes (`.prd-pro-max/`,
config keys and the `data-journey-*` contract are as they were), so this is MINOR.

### Added

- **Gated phases**, one file each, loaded when the phase starts: `phase-1-brainstorm.md`
  (frame the problem with the user before reading code; then research, existing evidence and
  3–5 options including "do nothing"), `phase-2-solution.md` (rabbit-hole sweep, toggle
  audit, assumptions rated by importance and evidence, every open question resolved with a
  recommended answer, red-team pass), `phase-3-requirements.md` (STE-80 drafting rules,
  requirement → goal → criterion trace, budget twice, humanise once, title rules) and
  `phase-4-ux-prototype.md` (layout options first, a critique grid with Nielsen heuristics and
  0–4 severity before every round, numbered review rounds, logged UX decisions).
- **`status.md` and `notes.md`** in each PRD folder, so a phase can resume in a fresh session,
  with one `signoff:` line per gate.
- **Fast track** — every phase end to end with no gates, only when the user asks for it by
  name; decisions it made alone are marked `(auto)` and listed in one review pack.
- **`revisions.md`** — answering reviewer comments (validate each claim against the code, one
  decision table, closure check), test findings, and line edits.
- **`doc-review.md`** — an optional review copy in a Claude Doc, screenshots included, synced
  back into `PRD.md` before the push. Only for agents with the Claude Docs connector.
- **`jira-push.md`** — the push, split out of SKILL.md, plus the size-limit costs per shape and
  the ADF image contract.
- **`jira-push.py --budget`** — serialized-ADF size by shape and by section, offline, with the
  cut advice when over. `--lint` now also checks STE-80 (sentence cap, slop words,
  `is X-ed by` passives) and both run without an issue key or credentials.
- **`shoot-journey.mjs`**: `qa-artifacts/contact-sheet.png` (every shot on one image),
  `--only a,b,c` with a `round-sheet.png` for a review round, and `option` shots for layout
  options.
- **`prd-template.md`**: §1 "Changes live outcomes", a full §4 metric line (rate, baseline,
  target and why, checkpoint, hit / in-between / missed) with a counter-metric and an
  instrumentation rule, a 21-state §7 set in table and list form, a per-input spec in Labels &
  copy, criteria written the way testers check, a §12 rollout with stages, guardrail, flag end
  and who is told, and one cut order for the budget.
- **`ux-craft.md`**: nearest existing page and layout options (§2a, §2b), pick-don't-recall and
  colour-never-alone (§2), the expanded state set with loading thresholds, validation timing,
  timed out, cancelled, changed by someone else, limit reached, saved-not-yet-live and
  interrupted (§3), focus rules and status announcements (§6), the deletion pass,
  steps-to-value, prediction, trunk, zoom, entry, scope and user's-eye checks (§7), and a
  Nielsen heuristic pass with a trade-off table (§7a).

### Changed

- **The skill finds its own folder** with a lookup (`PRD_PRO_MAX_DIR`, then `~/.agents`,
  `~/.claude`, `~/.codex` skills) instead of assuming `~/.claude/skills/prd-pro-max`, so it
  runs under any agent.
- **No agent-specific tool names** in the instructions: tickets are read with whatever tracker
  tool the agent has, questions use the agent's question tool where it has one.
- **`jira-push.py` sizes inline screenshots** (`width`/`height` on `media`, a 760px pixel width
  on `mediaSingle`), so Jira renders them full width instead of as small cards; it drops
  everything above the first `## ` heading; it refuses an over-limit description before
  uploading anything; and it writes the media ledger after each upload.
- `prd-template.md` §8 no longer names payments/risk domains as the examples.

### Fixed

- The restore hint in `prd-archive.sh` points at the installed skill folder instead of a
  hardcoded `~/.claude` path.

## [1.1.0] — 2026-11-01

### Added

- **Composition rules in `ux-craft.md` §4** — focal weight, say it once, the result outweighs
  its context, space follows the task, no focus-ring-as-pointer, platform conventions stay;
  plus copy-that-fits and sentence case (§5), feedback/result ordering and "only what changed"
  motion (§6), and the result and fresh-eye checks (§7). Adapted from Stageshow by Benji Taylor
  (MIT), keeping only what holds for a prototype of the real product.
- **Screenshot rules in `journey-prototype.md` Step 7** — read a shot at the size the tracker
  shows it (add a panel crop when the full page is unreadable), shoot the settled result state,
  a fresh page per width.

## [1.0.0] — 2026-08-21

First versioned release: the repo-, product- and project-agnostic successor to an internal, product-specific
predecessor, hardened for use by other teams and other repositories.

### Added

- **`assets/workspace.sh`** — resolves the workspace, drafts folder, archive and browser, so
  nothing in the skill hardcodes a path. Doubles as the preflight (`--check`): reports the
  platform, Node, Python, `rsync`, the browser and the repo config, names the install command
  for whatever is missing, and **never blocks** — every dependency gates exactly one feature,
  and drafting a PRD needs none of them.
- **`assets/discover-repo.sh`** — reports how the repo wants to be navigated before any
  research: agent/contributor convention files (nested included), prebuilt code indexes with
  their staleness against `HEAD`, docs entry points, monorepo topology, and **product register
  signals** (platform, auth, localisation, data density, design system, analytics), including
  non-JS stacks — Thymeleaf, JSP, FreeMarker, Spring MVC, Rails, Django, Blade, Razor, Phoenix.
- **`ux-craft.md` §0 — the product register.** The design guidance is no longer written for a
  single kind of product. Five registers (internal operator, business self-serve, consumer,
  public/marketing, developer-facing) each set density, motion, guidance, invention budget,
  primary input and viewport, and §1–§7 branch on them. The register is derived from
  high-level artifacts — never from reading feature source, which shows what renders and not
  who is on the other side of it.
- **`.prd-pro-max/` per-repo config, committed.** `config.json` (`draftsDir`, `register`,
  `registerNote`, `devices`), `stack.md`, `journey-build.sh`, `journey.contract.mjs`. Resolved
  PRD-folder-first, then repo. Per-repo knowledge is written once and inherited instead of
  copied forward into every PRD folder.
- **`assets/cdp.mjs`** — a dependency-free Chrome DevTools Protocol driver on Node's built-in
  `WebSocket`, exposing the puppeteer subset the templates use, with real mouse events at
  element centres (a synthetic `el.click()` succeeds on a panel painted behind a drawer).
- **`assets/a11y.mjs`** — a dependency-free audit (contrast with ancestor-walked backgrounds,
  image alt, accessible names, input labels, dangling aria references, duplicate ids, positive
  tabindex). Prefers the host repo's axe-core when present and names which engine ran.
- **`assets/devices.mjs` and real device emulation** — pixel ratio, touch, user agent, plus
  emulated `prefers-color-scheme`, `prefers-reduced-motion` and RTL. Devices follow the
  register, so a consumer PRD is QA'd and screenshotted on a phone by default.
- **Mobile checks**: that the page declares a viewport (without `<meta name="viewport">`
  Chrome lays out at 980px and every phone screenshot is meaningless) and that touch targets
  are ≥44px.
- **`assets/journey-contract.mjs`** — a repo-neutral `data-journey-*` selector contract, with
  an optional per-repo override, so the runners drive any app's shell without knowing its
  class names. A missing hook is reported directly instead of failing three checks later.
- **`jira-push.py --lint`** — names Markdown the ADF converter cannot carry (nested lists,
  fenced blocks, blockquotes, inline images mid-sentence, a blank line between ordered-list
  items) instead of letting it degrade to plain text on the ticket. Runs on `--dry-run` and
  on push. The shipped `prd-template.md` lints clean, so that contract is now checked.
- **`jira-push.py --check-credentials` / `--save-credentials`**, and generic credential
  resolution: the environment under any of the usual variable names, `~/.config/prd-pro-max/credentials`,
  `~/.netrc`, and any agent/MCP config holding a Jira token — reporting the **source** of each
  value, because a credential picked up silently is how the wrong account writes to a ticket.
- **`QUICKSTART.md`** — a human-facing page: nothing-to-install table, first PRD in six steps,
  the commit-or-ignore decision, credential setup, and what the QA exit codes mean.
- **QA exit code 3** — "the journey is not written yet", distinct from `1` for a real failure,
  so a second person or CI can tell setup from regression.
- **`assets/version.mjs`** and this changelog.

### Changed

- Drafts land in **`<repo-root>/prds`** (was a hardcoded absolute `tmp/prds`), overridable by
  `.prd-pro-max/config.json` then `PRD_DRAFTS_DIR`. Git-ignore status is **reported, not used
  to choose the folder**: committing PRDs is a legitimate decision and so is ignoring them, but
  it should be one someone made.
- The journey prototype is **discovered, not shipped**. The skill owns the procedure and the
  QA gates; the app shell, the design system and the build come from the target repo, so the
  prototype compiles against the versions the real app actually uses.
- The research step follows **the repo's own rules first** — a convention file's
  query-resolution order wins — then the freshest index, then parallel `Explore` subagents,
  then grep. No particular index is assumed to exist.
- Ticket keys are taken from what the user provides; no project, board or product is baked in.
- Archive is namespaced per repo, using a **canonical** repo identity.
- `--no-sandbox` is passed only where Chrome cannot start without it (root, container, CI).

### Fixed

- **Stale screenshots on the ticket.** The media ledger was keyed by *filename*, so re-shooting
  an image and pushing again returned the previously uploaded `mediaId` — the local PRD showed
  the new image and the ticket kept the old one. Now keyed by content hash, with legacy ledgers
  discarded rather than trusted.
- **A missing referenced image no longer degrades silently.** Every `![…]` is resolved before
  anything uploads; a missing file aborts the push.
- **`--verify` verifies.** It compares the round-tripped description against the counts the
  local `PRD.md` expects, instead of printing a number with nothing to compare it to.
- **Git worktrees no longer split the archive.** Identity comes from the common git dir, so
  every worktree of a clone shares one archive namespace.
- **HTTP has a timeout and a bounded retry** (`Retry-After` honoured), and TLS-interception and
  proxy failures are explained instead of surfacing as a traceback.
- **Silent degradations removed**: an absent a11y engine, a walk check that returned nothing
  (it used to vanish from the results and read as a pass), a "dark" screenshot captured in
  light, and a build step that skipped itself with a warning.
- **English-only heuristics removed** — the entry-screen check no longer requires a nav item
  labelled "Home", and dark mode is driven by a contract hook or the emulated OS preference
  rather than a button whose text says "theme/dark/light".
- **Journey discovery** walks to depth 3 (a PRD filed under a quarter or a squad was
  invisible), and a repo-level build recipe no longer makes every directory look like a journey.
- **Non-self-contained builds are refused with the reason.** An external module script — what a
  stock `vite build` emits — leaves the page blank when opened offline from an attachment.
- **Full-page screenshots** no longer misplace `position: fixed` elements; the viewport is
  grown to the content height instead of using `captureBeyondViewport`.
- **Contrast reports what it could not check** rather than skipping background-image subtrees
  behind a "no violations".
- Shell portability: `-maxdepth` placed before the expression (GNU `find` warned),
  `LC_ALL=C` for byte matching (a single non-UTF-8 manifest made `grep` abort and silently hid
  the design system), manifests collected at depth rather than only at the root, and no
  `grep -q` inside a `pipefail` pipeline (SIGPIPE on the producer produced false negatives).
- `workspace.sh` no longer needs Python, and `prd-archive.sh` refuses to run `rsync --delete`
  against an unresolved destination.

### Removed

- **All vendored dependencies.** No `node_modules`, no `package.json`, no `npm install`, no
  browser download. The runners use an already-installed Chrome and Node 22+.
- `journey-shell.tsx`, `journey-template.tsx`, `_theme-bootstrap.ts` — a snapshot of one
  product's navigation and design-system imports.
- `build-journey.mjs` — required a literal `apps/studio/node_modules` and pinned one repo's
  bundler versions.
- `session-name.sh` — wrote undocumented Claude Code internal state.
- Credential scraping from a hardcoded MCP server name.

---

## Lineage

An internal predecessor → `prd-craft` → `prd-pro-max`, all on 2026-08-21. Nothing before 1.0.0
was distributed, so the intermediate names have no releases; the internal original remains in
place, unchanged, and is not part of this release.

The name is deliberate. The tool carries no product, project, tracker or path assumptions, so
it takes no team- or product-style scope prefix — ownership would come from a plugin namespace if it
is ever distributed that way.
