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
node ~/.claude/skills/prd-pro-max/assets/version.mjs
bash ~/.claude/skills/prd-pro-max/assets/workspace.sh --check   # prints it in the preflight
```

---

## [Unreleased]

Known gaps, recorded so they are not rediscovered:

- **No distribution channel.** The skill lives in a personal `~/.claude/skills/`, so a
  second person cannot install it and cannot receive fixes. This is the open blocker for
  firm-wide use — an in-repo `.claude/skills/` copy or a plugin/marketplace entry.
- **`assets/cdp.mjs` is young.** 375 lines of Chrome DevTools Protocol driver, exercised so
  far only against hand-authored HTML. Run it against a real design-system prototype before
  a second team depends on it.
- **House style is not configurable.** "Every requirement is required, no priority tags, no
  requirement IDs" is stated as a rule. Teams with formal traceability requirements will
  need it as a setting rather than a law.
- **`prd-template.md` §8 prescribes payments/risk example domains**, which is the wrong
  vocabulary outside that product area.
- **No confidentiality guidance** for screenshots or research notes that may quote real
  customer data. The tooling reports whether the drafts folder is git-ignored; it says
  nothing about what to mask.
- **Attachments are read fully into memory** before upload. Fine for HTML and PNGs, not for
  a screen recording.
- **Jira Cloud only.** Jira Server/Data Center uses different auth and a different
  attachment model; the inline-image pipeline is Cloud-specific by design.

---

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
