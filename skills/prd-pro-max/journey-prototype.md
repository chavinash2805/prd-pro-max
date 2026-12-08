# Journey prototype — visualising the PRD's user flow in any repo

A **journey prototype** is a clickable, offline HTML page that walks the exact end-user
flow the PRD describes, **starting from the app's own home page and its real navigation**.

It is not a design-system showcase — it shows *the product*. And it is not shipped with
this skill: prd-pro-max owns the **procedure and the gates**, while the shell, the design
system and the build all come from the repo the PRD is about. That is deliberate. A shell
bundled with the skill would be a snapshot of one product's nav, and a bundled bundler
would pin one product's versions — either way the prototype would quietly stop matching
the app it claims to depict, which is the one failure mode that makes a prototype worse
than no prototype.

## When to build one

Whenever the PRD involves any UI interaction, new screen, changed screen, drawer, modal
or nav change — **offer it, don't assume**. Ask (phase 4 step 1): "This PRD changes
the UI. Build a clickable journey prototype (home → …) in the PRD folder?" Only build
after a yes, and build it into the *same* PRD folder.

## Where things live

Paths come from `workspace.sh`; nothing below is hardcoded.

```bash
A="$PRD_PRO_MAX_DIR/assets"
eval "$(bash "$A/workspace.sh")"          # → PRD_WORKSPACE, PRD_DRAFTS, PRD_CHROME…
D="$PRD_DRAFTS/<KEY>-<slug>"              # the PRD folder
```

| Thing | Path |
|---|---|
| PRD folder | `$D/` — `<repo-root>/prds/<KEY>-<slug>` by default |
| Prototype source | `$D/journey.tsx` (or whatever the repo's stack needs) |
| **Built artifact** | `$D/journey.html` — self-contained, offline, attachable |
| Build recipe for this repo | `<repo-root>/.prd-pro-max/journey-build.sh` ← `assets/journey-build-template.sh` (a PRD folder may override) |
| Stack discovery notes | `<repo-root>/.prd-pro-max/stack.md` — written once, inherited by every later PRD |
| Journey walk checks | `$D/journey.qa.mjs` ← `assets/journey-qa-template.mjs` |
| Shot list | `$D/journey.shots.mjs` ← `assets/journey-shots-template.mjs` |
| Selector overrides (optional) | `<repo-root>/.prd-pro-max/journey.contract.mjs`, or `$D/journey.contract.mjs` |
| Screenshots | `$D/screens/*.png` + `screens.md` |
| Contact sheet (every shot on one image) | `$D/qa-artifacts/contact-sheet.png` (`round-sheet.png` for an `--only` round) |
| QA runner | `assets/qa-journey.mjs` |
| Screenshot shooter | `assets/shoot-journey.mjs` |
| Selector contract + defaults | `assets/journey-contract.mjs` |

The runners drive an already-installed Chrome directly over the DevTools Protocol
(`assets/cdp.mjs`), using Node's built-in WebSocket. **There is nothing to install** — no
`node_modules`, no browser download, nothing added to the repo's lockfile. Node 22+ and a
Chromium-family browser are the only requirements, and both are reported by the preflight.
Accessibility uses the host project's axe-core when the repo has one (so the audit matches
the version the app ships) and a built-in subset otherwise; the report says which ran.

---

## Step 1 — Discover the stack, and write it down

Do this **once per repo**. Write it to `<repo-root>/.prd-pro-max/stack.md` and commit it —
later PRDs resolve it from there automatically, so nobody re-derives it and nobody inherits
a stale copy. Re-check only what moved. Answer all seven questions from the code, not from memory:

1. **Which app?** If it is a monorepo, which package actually renders the screens the PRD
   touches — and where is its `node_modules` (root-hoisted, or per-package)?
2. **The app shell.** Find the real navigation, top bar and page layout components. Record
   their file paths. These are what you replicate — nav item labels, section grouping,
   icons, widths, the active-item treatment.
3. **The design system.** Is there one? Where is its entry, and its stylesheet? Is the
   stylesheet plain CSS, or does it need a build step? Note whether it is `@layer`-ed —
   an unlayered stylesheet loses to a utility framework's preflight, which will repaint
   every component in the prototype and make it lie.
4. **The bundler and its version.** vite / webpack / esbuild / rspack / parcel, and
   whether the repo already has a single-file or static-demo build target you can reuse.
5. **Utility CSS.** Tailwind or similar? Which major version, and what config shape?
   (v2/v3 use a config file with `purge`/`content`; v4 is CSS-first.) Get this from the
   repo's own config, never from a remembered invocation.
6. **Theme.** How does dark mode work — a class on `<html>`, a `data-theme` attribute, a
   provider? The prototype needs to honour it so QA's theme check and any dark screenshot
   are real.
7. **Import depth.** How many `../` from the PRD folder up to the app? Record the exact
   prefix. This is the single most common build break, and it changes with the drafts
   location — so record the depth you measured, never one you remember from another repo.

Write the answers into `<repo-root>/.prd-pro-max/stack.md` with file paths, together with the
register picked in step 2 and a header line recording **which version of this skill derived
them** (`node assets/version.mjs`) and the date. A discovery note is a snapshot of a moving
repo; without that line nobody can tell whether it predates the bundler upgrade that just
broke the build. A later reader must be able
to rebuild the prototype from that file alone.

## Step 2 — Design the proposed UI before you author it

Read **`ux-craft.md`** in this skill directory before writing a line of the *proposed*
screens, and start with its **§0**: name the product register for the surface this PRD
changes, from the high-level artifacts `discover-repo.sh` surfaced rather than from feature
source. It decides density, motion, guidance, how much invention is allowed and whether the
primary input is a keyboard or a thumb — so it also decides what "matches the real app"
means for every rule below. Record it in `journey-stack.md` alongside the stack, so the next
PRD in this repo inherits it. Five lines of UX brief, reuse-before-invention, the full state set, the copy, the
keyboard path. Whatever the prototype shows is what gets built — a reviewer approves the
pixels and engineering copies them — so a screen that was never designed is a screen that
ships as-drawn. Put the same decisions in PRD §7; the pixels are not the record.

## Step 3 — Author the shell from the real app

There is no shell to copy. Build one from the files found in step 1, and satisfy the
**selector contract** so the runners and the walk checks can drive it without knowing
anything about this repo (full list in `assets/journey-contract.mjs`):

| Hook | On |
|---|---|
| `id="root"` | the mount point |
| `data-journey-nav` | the nav container |
| `data-journey-nav-item` | each nav item — plus `aria-label` and `aria-current` on the active one |
| `data-journey-main` | the main content region |
| `data-journey-overlay` | drawer/modal root (`role="dialog"` also works) |
| `data-demo-chrome` | the annotation bar — excluded from the a11y and focus sweeps |
| `data-journey-theme` | the light/dark toggle, if the prototype has one |
| `data-journey-variant="current"` / `"proposed"` | the Current/Proposed switch |

Retrofitting a prototype that already uses the app's own class names? Add
`$D/journey.contract.mjs` exporting a partial `contract` object instead of renaming
things.

**Reconcile the nav against the live code every time you reuse a shell.** Apps ship new
nav items continuously. A stale nav presented as the current product is exactly the
misreading the prototype exists to prevent.

## Step 4 — Authoring rules

1. **Read the real thing first.** The live nav and the actual pages the journey passes
   through. Reuse their labels, section names, table columns and copy verbatim. Do not
   invent screens or terminology.
2. **Always start at the home page**, then drive the interaction from there: the user
   clicks a nav item, lands on the real-looking screen, and proceeds. No deep-linking
   into the new feature — how the user *gets* there is half of what the PRD claims.
3. **Match the real interaction surface.** If the flow happens in a drawer, it is a
   drawer. Popup → popup. Inline expand → inline expand. Same trigger, same placement,
   same dismiss behaviour as the existing app.
4. **One state machine, real clicks.** Hold the journey's steps in state so every step is
   genuinely clickable end to end (nav → list → open drawer → fill → submit → result).
   No static screenshots-as-divs, no "step 3 of 5" narration chrome inside the app.
5. **Use the repo's design system and tokens only.** Import its stylesheet (without it
   everything renders unstyled) and build from its real components. No hex colours, no
   px radii, where the DS has tokens for them. No DS in the repo? Then plain semantic
   HTML and the app's own CSS — never a second visual language invented here.
6. **Realistic domain data.** Real-shaped names, ids, enum values and expressions pulled
   from the repo's contracts/fixtures. Lorem ipsum hides the layout problems the
   prototype exists to reveal.
7. **Show the new behaviour and the states around it** — empty, loading, validation
   error, success — because those are what the acceptance criteria describe. Walk the
   full state table in `ux-craft.md` §3 and draw every state an acceptance criterion
   names, with real copy in each. A `TODO` in an error message is an unspecified
   requirement.
8. **Annotate with a pinned, step-aware bar OUTSIDE the app chrome.** Fix it to the
   viewport bottom and let it reserve its own space, so it is visible the moment the
   prototype opens, and mark it `data-demo-chrome`. Never put annotations inside the
   mocked product chrome.
   - **Derive the text from the current state and say only what to do NEXT** — "Click
     Actions in the left nav", not the whole route. A reviewer who cannot see the next
     click just stops; a bar listing every step is one they skim past.
   - Name the requirement each step demonstrates (`(req 9)`) so a reviewer can tie what
     they clicked back to the document. Include a step counter.
9. **Never fabricate UI the PRD does not change.** This is the rule that gets broken most
   often, because inventing a plausible sibling tab feels like making the prototype more
   complete. It does the opposite: a reviewer reads every pixel as the current product, so
   any detail you guessed wrong silently becomes a requirement nobody agreed to — and the
   one surface that *is* in scope has to compete with three you made up.
   - **Render the structure, not the contents.** If the drawer has three tabs and the PRD
     changes one, all three still render — removing them would misrepresent the product.
     The two out-of-scope panels show a short "not changed by this PRD" placeholder
     instead of mocked-up blocks.
   - Same for out-of-scope columns, sections, side panels and secondary actions.
   - **Realistic sample data inside an in-scope screen is not fabrication.** The line is
     between *data inside a surface you read and are changing* and *a surface you
     invented from memory*.
   - If the journey genuinely needs an out-of-scope surface's real contents, go read that
     screen in the code first — then it is no longer fabricated.
10. **Render the current UI too, when the PRD changes an existing screen.** Hold a
    `variant: 'current' | 'proposed'` in state and expose the switch as
    `data-journey-variant`. The *same* prototype then shows today's screen and the new
    one on the same data, which is where the PRD's before/after screenshots come from and
    lets a reviewer flip between them instead of trusting a prose "before".
    - The `current` branch is subject to rules 1 and 9 like everything else: it is what
      the code does **today**, read from the real page — not a strawman that makes the
      proposal look better.
    - **Build `current` from today's code, not a design-system re-drawing of it.** A "before"
      rebuilt from fresh primitives looks like the proposal with a few things missing. Go
      down this ladder and stop at the first rung that renders: (1) **import the real
      component**, with stub providers and fixture data for what it reads (data client,
      flags, i18n, router); (2) **import its children** when the page-level component is
      wired to too much (auth, a canvas, a socket), laid out with the parent's own markup;
      (3) **transcribe last** — copy the parent's markup and class names verbatim, with a
      `source: <path>:<line>` comment over each block. A real component can make
      `journey.html` heavy; that is the price of an honest "before".
    - Brand-new screen with no predecessor? Omit the switch; the PRD carries proposed-state
      shots only, and the caption says so. Do not invent a "before" that never existed.

## Step 5 — Build it with the repo's own toolchain

Copy `assets/journey-build-template.sh` to `<repo-root>/.prd-pro-max/journey-build.sh` and fill
in the strategy your step-1 discovery found. Its contract is small: the journey folder
arrives as `$1` (and as the cwd), and it produces a **self-contained** `journey.html` there (inlined CSS/JS, no external requests — it is opened
offline from a ticket attachment), exit non-zero on failure.

Prefer, in order: a single-file build target the repo already has → esbuild from the app's
own `node_modules` → plain HTML authored by hand. The template documents all three plus the
utility-CSS traps. Write it once per repo and reuse it for every PRD.

## Legacy-stack screens

When a touched screen still renders with an older UI stack than the rest of the app (a
previous component library, hand-rolled styles the design system has since replaced), the
user has chosen (`phase-4-ux-prototype.md` step 1) between:
- **New design system** — build the proposed variant from the current design system. The
  `current` variant is still what today's code renders (rule 10), so the before/after pair
  does not overstate the change.
- **Existing design** — build the proposed variant on the old stack too, copying the real
  page's structure, labels and spacing, so the change is the only difference. If the build
  cannot resolve the old stack's imports, stop and report it; do not redraw the screen in the
  design system.

When the two variants use different stacks, say which in each shot's caption.

## Layout options

While the user is choosing a layout for the key screen (phase 4 step 4), build 2–3 options in
the same journey: hold an `option` state (`'A' | 'B' | 'C'`) next to `variant`, branch the
changed part on it, and expose the switch as `[data-journey-option="B"]` buttons in the
annotation bar (outside the app chrome, rule 8). A shot takes `option: 'B'`. Each option is
complete — states and copy — but only as deep as the comparison needs. Once the user picks,
delete the switch and the other branches.

## Step 6 — QA it

```bash
A="$PRD_PRO_MAX_DIR/assets"
node "$A/qa-journey.mjs" --dir "$D" --build          # build + QA this journey
node "$A/qa-journey.mjs" --dir "$PRD_DRAFTS" --build # every journey below (depth 3)
# flags: --headful (watch it)  --devices desktop,mobile  --widths 1280,768,390  --no-a11y
```

**Devices follow the register.** The responsive sweep runs *real* device emulation — pixel
ratio, touch and user agent — chosen from `.prd-pro-max/config.json` (`register` / `devices`),
or `--devices`. On a mobile device it also checks that the page declares a viewport (without
`<meta name="viewport">` Chrome lays out at 980px and every phone screenshot is meaningless)
and that touch targets are ≥44px. A build that references anything external is refused
outright: opened offline from an attachment, an external module script leaves the page blank.

**Two QA layers, both owned by this skill.** `qa-journey.mjs` runs the generic battery —
mount · the selector contract · console/page/request errors · horizontal overflow at 3
widths · axe a11y · a real Tab-through focus-visible sweep · theme repaint. What no generic
check can know is whether the journey *walks*, so `$D/journey.qa.mjs` adds that: the shell
renders, step 0 is Home, no nav item lands on a blank screen, an overlay opens from its
real trigger and Escape dismisses it, and — the one you must write — the PRD's happy path
reaching the terminal state its acceptance criteria describe, plus one check per specified
error/empty/loading state.

The template **ships failing on purpose** (`EXPECTED FAILURE` in the detail line) so a
prototype cannot be called done with an unwalked flow. A missing `journey.qa.mjs` also
fails, for the same reason.

Fix every hard failure and rebuild before reporting done. Report the path — never drive the
user's real browser (no `mcp__puppeteer__*` / `mcp__playwright__*` against their Chrome
profile: it hijacks their actual window and profile), and never leave a browser or server
process running. `qa-journey.mjs` launches an isolated, headless browser and closes it in a
`finally`; keep any one-off check inside that pattern.

**Checks share one page.** The runner loads the journey once and hands every check the same
`page`, so a check that leaves a drawer open, a row removed or the Current/Proposed switch
flipped changes what the next one sees. Dismiss overlays at the start of a check, undo what
you change at the end, and prefer creating the row you need over relying on a seeded one.
Never `page.reload()` to get a clean slate — the built page re-requests any web fonts it
references, which fails offline and trips the console-errors check.

**A programmatic click is not proof the control works.** `page.click` succeeds on a panel
painted *behind* the drawer, so a dropdown with the wrong z-index passes every naive check.
For anything that opens over an overlay, hit-test it: take the option's own centre
coordinates and assert `document.elementFromPoint` returns that option.

## Step 7 — Screenshots for the PRD: current vs proposed

The PRD must show the UI, not only describe it: **§2 carries the current-state screenshot,
§7 the proposed one**, so a reviewer sees the change before reading a word about it. The
shots come from the prototype — a code-read replica that needs no running app, no backends
and no login.

```bash
cp "$A/journey-shots-template.mjs" "$D/journey.shots.mjs"   # once, then fill in
node "$A/qa-journey.mjs"    --dir "$D" --build              # build + QA first
node "$A/shoot-journey.mjs" --dir "$D"                      # → $D/screens/*.png + screens.md + contact sheet
node "$A/shoot-journey.mjs" --dir "$D" --only 02-a,03-b     # a review round: changed shots + round-sheet.png
```

Each entry is `{ name, caption, variant?, option?, at?, selector?, device?, viewport?, dark?,
rtl?, reducedMotion? }`; every shot reloads the page, applies the device and media emulation,
flips the Current/Proposed (and Option) switch, drives the journey with real clicks, and writes
`screens/<name>.png`. After the run, `qa-artifacts/contact-sheet.png` holds every shot,
downscaled and captioned: **look at that one image, not each PNG**; open a full-size shot only
for a defect the sheet cannot show. `device` defaults to the register's primary device, so a consumer PRD
gets phone screenshots without asking. `dark` uses the prototype's `data-journey-theme`
control when it has one and the emulated `prefers-color-scheme` when it does not — and fails
only if neither produces a dark page, so a localised or icon-only toggle is no longer a
blocker. `screens/screens.md` is the paste-ready Markdown, already
relative to `PRD.md`.

Rules:
- **2–6 shots.** One before/after pair per changed screen, plus the one or two states an
  acceptance criterion hinges on (validation error, empty). The clickable `journey.html` is
  the full walkthrough; the PRD images are the summary a reviewer reads in the ticket.
- **Always pair them.** A proposed-state image with no current-state counterpart makes the
  reviewer reconstruct the "before" from memory — the review the screenshots exist to
  prevent. A brand-new screen is the only exception; say so in the caption.
- **Caption every image**: what to notice, and the requirement number it demonstrates. An
  uncaptioned screenshot is decoration.
- **Full page by default.** Crop with `selector` only when the change is a small control
  and the full page would hide it — never to crop away context that weakens the case.
- **Read it at the size it will be seen**: trackers and wikis render images at roughly column
  width (~700–900px). If the changed control is unreadable at that size, keep the full-page
  shot for context **and** add a second, cropped shot of the panel where the change happens.
  A crop keeps the story whole — title, action and result are never cut, only surrounding
  chrome runs off; move the selector rather than slicing a value in half.
- **Shoot the state that tells the story on its own**: the result left on screen after the
  action, never a frame caught mid-transition (a toast half-faded, a spinner still turning).
  Give `at()` a wait for the settle, not a fixed delay.
- **A fresh page per width** — targets, clips and overlays can differ between a page loaded at
  a width and one resized to it. `shoot-journey.mjs` reloads per shot; a custom `at()` must not
  reuse a page across viewports.
- **A full-page shot cannot see an overlay's own scroll.** Reset it in the shot's `at()`
  before capturing, or the top of the drawer is missing from the image.
- **Re-shoot after every prototype edit.** A stale screenshot next to a fresh prototype is
  a contradiction the reader resolves by trusting the image.
- The images live in `screens/` inside the PRD folder, so `prd-archive.sh save` carries them.

## Step 8 — Cross-link it from the PRD

While the PRD is local, add a line under its UX section:
`Journey prototype: ./journey.html (open offline — home → <feature> flow)`.

On push (`jira-push.md`), `jira-push.py --attach journey.html` uploads it and rewrites
that local path to `Journey prototype: attached as journey.html — download and open in a
browser.` automatically. Rebuild and re-run QA first: an attachment is a published
artifact, so a stale or QA-failing HTML is worse than none.

The `screens/*.png` go up in the same command and render **inline in the description** as
ADF media nodes — not as "attached as …" pointers. See `jira-push.md`.
