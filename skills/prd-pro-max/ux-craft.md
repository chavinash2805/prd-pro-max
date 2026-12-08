# UX craft — designing the proposed UI, for whatever product this repo is

The proposed screens in a PRD are a **design decision**, not an illustration of a sentence.
Whatever the prototype shows is what gets built: a reviewer approves the pixels, engineering
copies them, and a state you never drew is a state nobody implements. So design the proposed
UI properly *before* authoring the journey, and carry the decisions into §7 of the PRD.

Everything below is conditional on **who the UI is for**. A dense keyboard-driven queue and a
consumer onboarding flow are both good design and almost nothing in them transfers. So §0 is
not optional context — it decides what the rest of this file means.

---

## 0. Read the product before designing for it — from docs, not code

**Do this first, and do it from high-level artifacts only.** The register is a *product*
fact. Reading implementation to find it is slow, and source code is the wrong evidence:
a React component tells you what renders, not who is on the other side of it.

```bash
bash "$PRD_PRO_MAX_DIR/assets/discover-repo.sh"
```

Read, in this order, and stop as soon as the picture is clear:
1. **Section 5 of the discovery output** — platform, auth, localisation, data-density and
   charting libraries, marketing/CMS markers, developer-docs tooling, design system,
   analytics. These are mechanical signals, already collected.
2. **The convention files it lists** (`CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, nested
   ones included) — read the top-level description of what the product *is* and who uses
   it. Nested files describe their own subtree, which is often a different register from
   the repo's headline.
3. **The docs entry points** — `README.md`, `docs/index.md`, an architecture overview.
   One or two paragraphs is enough.
4. **A code index, if the discovery found a fresh one** — skim node/page *names* for the
   product's vocabulary. Names, not bodies.

**Do not open feature source for this step.** If the four above leave the register genuinely
ambiguous — a repo that is half internal console and half public portal, say — **ask the
user** rather than guessing. Guessing the register produces a screen
that is internally consistent and aimed at the wrong person, which is the most expensive
kind of wrong: it survives review because nothing about it looks broken.

### Signals → register

| If the signals look like | The register is probably |
|---|---|
| auth present · design system · grid/table library · little or no i18n · desktop-only | **A · Internal operator tool** |
| auth present · i18n · charts · analytics · self-service onboarding surfaces | **B · Business self-serve** |
| react-native / expo / flutter / native dirs · consumer analytics · i18n | **C · Consumer app** |
| SSG framework (next/astro/gatsby) · sitemap or CMS · no auth surface | **D · Public / marketing** |
| docusaurus / mkdocs / openapi / swagger · API reference dirs | **E · Developer-facing** |

### What each register changes

| | **A** Operator | **B** Self-serve | **C** Consumer | **D** Marketing | **E** Developer |
|---|---|---|---|---|---|
| **Who** | trained staff, same task all day | a customer's admin, occasional | anyone, untrained, at scale | an anonymous visitor | an engineer integrating |
| **Density** | dense, always | medium; dense tables, roomy forms | roomy, thumb-first | generous, scannable | dense text, roomy code |
| **Motion** | none on repeated actions | subtle, state-only | conveys state and continuity | allowed as craft | none |
| **Guidance** | assume expertise; no hand-holding | teach in empty states and first-run | in-context, one idea per screen | persuade, then convert | show the example first |
| **Invention** | a defect — reuse the pattern | low; reuse the DS | moderate, inside the brand | legitimate; the point is distinctiveness | low; conventions are the value |
| **Input** | keyboard path mandatory | keyboard for tables, mouse elsewhere | touch, ≥44px targets | touch + mouse | keyboard, copy-to-clipboard |
| **Primary viewport** | wide desktop | desktop + tablet | mobile-first | mobile-first | desktop, mobile-readable |
| **Error tone** | precise and technical is fine | plain, actionable, no internals | reassuring, never blaming | almost none — prevent instead | exact, with the failing value |
| **Also decide** | bulk actions, shortcuts | roles/permissions, tenant scoping | offline, slow network, low-end device, RTL | SEO, consent, page weight | versioning, copyable snippets |

**Register is per-surface, not per-repo.** A merchant dashboard with an internal ops console
behind a feature flag has two registers in one codebase. Pick the one for *the surface this
PRD changes*, and name it.

**Record it in two places.** One line at the top of PRD §7 —
`Register: B · business self-serve — a merchant's finance admin, weekly, desktop.` — and,
machine-readably, in `<repo-root>/.prd-pro-max/config.json`:

```json
{ "register": "B", "registerNote": "merchant finance admin, weekly, desktop" }
```

The prose is for the reader; the config is what the tooling acts on. It selects the devices
the journey is QA'd and shot on (`assets/devices.mjs`), so a consumer register gets phone
screenshots with touch and real pixel ratio instead of a narrow desktop window. A register
that lives only in your head gets re-litigated in the sprint, and the next PRD in this repo
starts the discovery over.

---

## 1. The UX brief — five lines, before any JSX

Write these into the PRD's §7 (and the journey's header comment). If you cannot answer one,
you have not researched enough to design the screen.

1. **The human.** The actual role, where they are, what they did five minutes before and
   what they do five minutes after. Not "the user". A risk analyst triaging a queue at 11pm
   is not a merchant admin reconciling once a week is not a first-time app user.
2. **The one verb.** The single thing this screen exists for — *approve the case*, *map the
   attribute*, *pay the bill*, *find the rule that fired*. It decides what leads, what
   follows, what hides.
3. **The focal element.** The one thing that wins the screen, and how it wins: size, weight,
   contrast, or the space around it. Everything else is deliberately demoted. When
   everything competes equally nothing wins and the screen reads as a parking lot.
4. **Frequency.** Done 100×/day or once a quarter? High-frequency screens get density,
   keyboard paths and no animation; rare ones can afford explanation and guidance. This
   often matters more than the register itself.
5. **What it must NOT become.** The wrong direction, named — usually the reflex answer
   ("another modal", "one more tab", "a fifth column on the table", "another carousel").

## 2. Reuse before invention — scaled by the register

Most products already have a nav, a page layout, a table, a drawer, a form vocabulary. In
registers **A, B and E** a new pattern for a solved problem is a defect, not creativity — it
costs a build, it drifts, and it makes the product feel assembled by different teams. In **C**
invention is allowed inside the brand's existing vocabulary. In **D** distinctiveness is the
job, and reuse applies to the design system's primitives rather than to page composition.

- **Existing pattern → design-system component → compose DS primitives → new pattern.** Stop
  at the first rung that works. If the platform already has a condition builder, an attribute
  picker, a bulk-select toolbar, reuse it and call it by its real name (the one from the
  code research, verbatim).
- **Modal is the last resort, not the first thought.** Exhaust inline editing, an expanding
  row, a side drawer, and progressive disclosure first. A modal blocks the queue the operator
  is working through, and on mobile it is usually a full screen anyway — decide which.
- **Do not invent affordances for standard tasks.** Standard nav, tabs, breadcrumbs, tables,
  filters and toasts are a virtue in A/B/E. Consistency screen-to-screen beats surprise.
- **Pick, don't recall.** Anything that already exists in the product (a record, a rule, a
  version, an account) is chosen from a picker or autocomplete that shows it. The user never
  types an existing name from memory. Where items look alike (two near-identical names,
  versions of one item), the picker shows what tells them apart — version, status, last
  edited — prominently, not in a tooltip.
- **One accent, meaning something.** Colour communicates status/action/selection — never
  decorates. Gray builds the structure. (In **D**, brand colour may lead; it still must not
  compete with the one call to action.)
- **Colour never carries meaning alone.** Status, validation, diff and type colour always
  come with an icon or text. The greyscale check in §7 proves it.
- No design system in the repo? Then plain semantic HTML and the app's own CSS. Never invent
  a second visual language inside a prototype.

## 2a. Start from the nearest existing page

Before drawing, find the page in this app that already solves the closest problem and read it
in the code: a page with name + description + tabs, a versioned item with a review flow, a list
with a details drawer. Write a **borrow list** — one line each, with the page it comes from:
- layout (header band, tabs, drawer vs page section),
- where the item's name and description sit, and how create mode differs from edit/view mode
  (fields on create, title + description text once it exists),
- empty state, primary action placement, how versions or status show.

Hand the list to the user with the layout options; they choose what to borrow. A feature that
looks like its siblings is learned once — that is most of "easy to use" in registers A, B and E.

## 2b. Layout options — choose structure before details

For the key screen, sketch 2–3 options that differ in **structure**: where the new thing lives
(inline, drawer, tab, modal-as-last-resort), how much shows by default vs on demand, where the
primary action sits. One option is always the borrow-list layout. Build them in one prototype
behind the Option switch (`journey-prototype.md` § Layout options), let the user pick, then
delete the others. Detail work (copy, spacing, states) starts only after the pick — polishing a
layout that gets dropped is the most expensive round there is.

## 3. Design the whole state set — missing states are the fastest tell

A screen is default + every way it can be wrong. Walk this list for each surface the PRD
changes and decide each one; the ones the acceptance criteria depend on get drawn in the
prototype and shot for the PRD.

| State | The decision to make |
|---|---|
| Empty (never had data) | What it *teaches* — what this screen is for and the one action that fills it. Never "No data." |
| Empty (filtered to nothing) | Different from above: say which filter emptied it and offer to clear it. |
| Loading | Pick the indicator by the expected wait: under 0.3s nothing · 0.3–1s an inline spinner on the trigger · 1–5s a skeleton in place of the content (never a spinner floating mid-page) · 5–30s a determinate progress bar · over 30s progress, the option to leave the page, and a notice when it finishes. |
| Partial / slow | What the user can do while the slow part is still arriving. |
| Partial success | A bulk or multi-part action that half-worked says so: "3 of 4 saved. *X* could not be saved because…", with the way to retry the failed part. Success shows only when the action worked end to end. |
| Validation error | Which field, what is wrong, what to type instead — inline, next to the field. Timing: a format error shows when the user leaves the field; a rule that compares fields, or needs the server (a name already taken), shows on submit — every error at once, focus on the first. Never on each keystroke. Decide per rule whether it **blocks** (error) or **allows with a note** (warning); when everything is flagged, nothing is. A numeric value far outside its usual range gets a warning that names the usual range. |
| Unavailable (precondition unmet) | Different from permission-denied: the user may act, but not yet (a draft missing a required part, an item that depends on an inactive one). The control shows why it is disabled — beside it, or in a tooltip on click — and what to do first. |
| Operation failure | Plain language, the retry or the way out, never erases what the user typed. Layered: summary → what it means for their work → the fix → technical detail (code, request ID) collapsed. Register A and E may show the detail; it is never the whole message. The message stays until the user dismisses it or fixes the cause. When there is another route (a smaller file, a different source), name it. When the user cannot fix it, say where to get help. |
| Timed out | The wait threshold is a decision, not the browser's. The message says it took too long, keeps the input, and offers retry; for a run that may still finish, say whether it is still running. |
| Cancelled | A run over a few seconds (an import, a test run, a bulk change) can be stopped. Decide what a stop keeps and what it rolls back, and show the result ("Cancelled — 120 of 400 rows imported, nothing saved"). |
| Repeat / concurrent | The trigger is disabled while it runs, so a double-click does not act twice. Two people editing the same draft: decide what the second one sees (a warning on open, a conflict on save, last write wins) — undecided means data loss. |
| Changed by someone else | While the user looks at it, another person, an approval or the system itself changes the item (deactivated, published, auto-disabled). Decide whether the screen updates, shows a notice, or warns on the next action — never let the user act on a state that no longer exists. |
| Limit reached | The cap (items per list, size limits, seats) is shown before it is hit, with a count near it ("8 of 10"). At the cap the add action is unavailable with the reason — not an error after the attempt. |
| Mode | Draft vs active vs live, and view vs edit, are visible at all times — not only on the page that opened it — with an obvious way out. Changing mode is announced. Editing a live version while believing it is a draft is the error this row prevents. |
| Editing a live item | Before activating or publishing, the user sees what changed against the version that is live now — added, removed and changed lines — not only the new state. |
| Saved, not yet live | When a saved change takes effect later (a cache, a deploy step, an approval), the screen says so and shows when it is live. "Saved" must not read as "running in production". |
| Live / auto-refreshing | A list or log that updates by itself never moves rows under the cursor; new items arrive in a marked place, and the user can pause. On return after a while, stale data is refreshed or marked with its age. Optimistic updates — showing a result before the server confirms — only for low-stakes, reversible actions, and they revert with a message if the server refuses; never for publish, payment or delete. |
| Return visit | What survives leaving and coming back: filter, sort, selected tab, expanded rows, scroll. A list that re-sorts on every visit, or a setting that does not stick, is a paper cut paid daily. Decide per surface. |
| Interrupted (left mid-flow) | What happens to unsaved work when the user navigates away, closes the drawer or loses the session: kept as a draft, warned about, or discarded. If it is kept, where they find it and how they resume. |
| Success | Where they land, what changed, whether it is undoable and for how long. Routine success confirms in place and needs no dismissing; a toast is for something the user may want to undo. |
| Permission-denied | Rendered as "you cannot do this and here is who can", not a control that fails on click. |
| Destructive | Confirmation names the exact object and the blast radius; undo beats confirm where the product supports it. **Consequential** actions — delete, but also publish, pay, anything that reaches live users — get at least three layers of defence from: a constraint (the wrong choice is not offered), a warning, immediate feedback, undo, recovery. Slips (a wrong click) are caught by undo and confirmation; mistakes (a wrong intention) by clearer labels and safer defaults — say which this action risks. A routine delete repeated on every row is a muted control, not a red one; red is for the confirm. |
| 0 / 1 / many / very many | The list at 0, 1, 50 and 5,000. Pagination, virtualisation or a cap is a product decision the PRD makes. |
| Long content | The longest realistic name, an unwrapped expression, a 40-character identifier. Truncation strategy is a decision, not a CSS accident. Never truncate an error message, a value the decision rests on, or a search result. |

Add, by register: **B** — role/permission variants and tenant scoping. **C** — offline, slow
and flaky network, a low-end device, RTL and the longest translation, interrupted/backgrounded.
**D** — form validation, consent, and what a crawler sees. **E** — the failing request, the
rate-limited response, and the copy-succeeded confirmation.

## 4. Hierarchy and density — the difference between designed and generated

- **One focal point per view.** Name it, then make it win.
- **Weight and colour do more hierarchy work than size.** One 14px size holds three tiers:
  value 600/primary · label 500/secondary · meta 400/muted. Reaching for a bigger font is
  the lazy lever. (In **C** and **D**, scale legitimately carries more of the hierarchy.)
- **Density is a decision, held everywhere.** Operator tables run dense; a once-a-quarter
  config form can breathe; a consumer screen has one primary action and room around it. Pick
  per surface from the register table and keep it identical across the screen.
- **Rhythm, not monotony.** Group tightly related things, then put real air between groups.
  Same card, same gap, same density everywhere is the sound of nobody deciding.
- **Numbers use tabular figures**, so columns and live counters do not jitter. In tables they
  are right-aligned with the same precision on every row (not `1234`, `567.89` and `2.5k` in
  one column).
- **Prose surfaces have a measure.** Instructions, descriptions and long help run at roughly
  65–75 characters per line, not the full width of the panel.
- **A heading sits closer to what it labels** than to what came before it — less space above
  than below. A heading floating midway belongs to neither.
- **Hierarchy through space and tonal shift before borders and dividers.** If the borders are
  the first thing you see, they are too strong.
- **Squint test:** blur your eyes at the screenshot. Structure still readable, nothing jumping
  out harshly, and the one focal element still wins. Get this wrong and nothing else matters.

**Composition rules** (adapted from Stageshow by Benji Taylor, MIT — its still-frame craft,
minus the faux-UI parts; a prototype shows the real product, so no placeholder bars or word
budgets):

- **The heaviest marks sit on the focal element.** Never a thick rule, bold label or accent on
  supporting chrome while the thing the verb acts on stays light.
- **Say it once.** The new feature's signal (a badge, a status, a colour) appears where it
  means something — not in the header, the row, a banner *and* a toast. A second confirmation
  only when it says something different.
- **The result outweighs its context.** After the verb, the outcome is the heaviest thing on
  screen: a new row that is one thin line in a long list loses to the list. Highlight it,
  scroll to it, or open its detail — decide which, and draw it.
- **Space follows the task.** The outcome gets the room; no empty band mid-panel while the
  result is pushed below the fold; no void under a short list; rows never spread to fill a pane.
- **Real detail on the item the task is about,** not on every item. Five metadata fields on
  every row makes every row the subject.
- **Don't outline the focal element to point at it.** An accent ring + glow reads as a focus
  state nobody gave it; lift it with surface, weight or position.
- **Several panels on screen: choose the active one;** the others recede with quieter
  contrast, keeping their titles.
- **Judge the silhouette before the details:** at thumbnail size the focal element, its
  support and the empty space should read as one picture.
- **Nothing outsized:** the new element sits in proportion to the screen it lives on.
- **Chrome for the task:** show the surfaces the task needs, not decorative navigation.
- **AI features get no sparkle, wand or purple** standing in for "AI" (unless that is the
  product's own established mark); show what it did, in the product's own vocabulary.
- **Platform conventions stay.** A native iOS sheet, a macOS window, an Android banner keep
  their real geometry and colours; an invented accent on a system control reads as a fake.

## 5. Copy is part of the requirement

Labels, empty-state text, validation messages and button verbs are **specified in the PRD**,
not left to implementation. Vague copy is the cheapest defect to fix now and the most
expensive to fix after it ships in a screenshot everyone approved.

- **Buttons name the action** — `Save mapping`, `Run backtest`, `Pay ₹1,240`, not `Submit` /
  `OK`.
- **Errors say what went wrong, what it means for the user's work (nothing was saved; the
  draft is intact), and the fix, in plain words.** "Names use lowercase letters and
  underscores — try `refund_status`" beats "Invalid input".
- **Never blame the user, never leak internals.** No raw error codes, no service names.
  (**E** is the exception: an engineer wants the exact failing value and status.)
- **Labels are specific and reuse the product's existing vocabulary** — the exact terms found
  during code research. A new synonym for an existing concept is a product bug.
- Put instructions before the field, not after; show the format by example, not in the label.
- **Accept loosely, store strictly.** For each typed field the PRD says what it accepts (pasted
  leading/trailing spaces, the common ways of writing the value) and the one format it is
  normalised to. Rejecting a value the field could have parsed is a requirement gap.
- **Halve the words, then halve again.** Cut welcome text, "please", "kindly", restated
  headings and instructions nobody reads. "Enter a name to continue", not a polite paragraph.
  Brevity never drops what the user needs to decide — a consequence, a limit, a scope.
- **The right choice comes first.** People take the first reasonable option, not the best one.
  Order options so the usual right answer leads, and put the consequence on the control
  ("Deactivate — stops new runs now") so it is read before the click, not after.
- **Sentence case** unless the product already capitalises; no tracked caps on labels or
  buttons.
- **Copy that fits the slot:** pick sample names and values whose length suits the layout, so
  nothing truncates or wraps by accident — then show the long case deliberately (§3).
- **Register sets the voice**: A precise and terse · B plain and instructional · C warm and
  short · D persuasive but concrete · E exact and example-first.
- **If the discovery found localisation**, every string you write is a string someone
  translates: no concatenated sentences, no text baked into images, and layouts that survive
  a 40% longer German string and a right-to-left mirror.

## 6. Interaction and motion

- **Entry to completion in one traced path**: how the user arrives, what feedback each step
  gives, how they recover, where they land. The journey prototype walks exactly this.
- **Keyboard path exists** for anything repeated (mandatory in A and E): Escape dismisses,
  Enter submits, focus returns to the trigger when an overlay closes, focus is visible
  everywhere. In **C**, the equivalent obligation is touch: targets ≥44px, no hover-only
  affordance, reachable without stretching.
- **Focus goes somewhere on purpose after an event:** a validation error → the first invalid
  field · new content loads → its heading or first new item · an item is deleted → the next
  item, or the list if it was the last · a drawer opens → its first field. Decide it in §7; a
  lost focus sends a keyboard user back to the top of the page.
- **Focus never traps and never surprises:** focus order follows reading order, Tab always
  leaves an inline component (a code editor or canvas states its escape key), and focusing a
  control never changes context on its own — only an explicit action does. The one deliberate
  exception is a modal: it keeps focus inside until Escape or its close button, then returns
  focus to the trigger.
- **Status changes are announced,** not only drawn: "Saved", "3 of 4 saved", a finished run
  reach a screen reader as a status message.
- **Long editing survives the session.** Where a session can expire mid-edit, the user is
  warned before it expires and can extend it; what happens to unsaved work is the §3
  Interrupted decision.
- **Motion conveys state, never decorates.** 150–250ms, ease-out, on `transform`/`opacity`.
  No page-load choreography in A/B/E — something done 100×/day gets no animation at all,
  because it just makes the tool feel slow. In **C** motion carries continuity between
  screens; in **D** it is legitimate craft.
- **Respect reduced motion.**
- **Feedback starts on the input** (pressed/pending state immediately), and the result follows
  the press — never a result that appears with no acknowledgement.
- **Every change moves, but only what changed** (register-dependent — none on high-frequency
  actions in A/E): a label swap rolls the changed words, a new row opens its space instead of
  shoving its neighbours, a card arrives whole, a popover stays pinned to the edge it opened
  from.
- **The default is the safe, common choice.** Most people keep whatever is pre-selected, so
  the default recorded in the PRD (§7, per input) is the option that is right most often and
  does least harm if nobody changes it. Nothing destructive, irreversible or widest-scope is
  pre-selected; a choice with no safe default starts empty.
- **Confirm on the cause** where the action is local: a Save button that becomes "Saved" in
  the same slot beats a toast in the corner.
- **Contrast ≥4.5:1 for body text**, and hit areas per the register (≥40px pointer, ≥44px
  touch). The QA runner checks contrast, focus rings and overflow — but only for what you
  actually drew.

## 7. Before shipping the proposed screens

Run these against the prototype; iterate before shooting screenshots.

- **Register check** — the register is named in PRD §7, and the density, motion, guidance and
  input decisions on screen match that row of the §0 table. A screen that is excellent for
  the wrong register is still wrong.
- **Reuse check** — every control is a DS component or an existing product pattern, and I can
  name it. Nothing hand-rolled that already exists.
- **State check** — every applicable row of §3, plus the register's additions, is drawn with
  real copy. No `TODO` strings.
- **Squint check** — blur the screenshot: hierarchy reads, one focal point wins. Then view it
  in greyscale: every status, error and selection is still distinguishable.
- **Trunk check** — on every screen deeper than the entry (a drawer, an editor, a tab inside a
  version), the user can tell what page they are on, where it sits in the structure, and which
  mode they are in. The title matches the link or button that opened it.
- **Prediction check** — cover everything but each primary button's label and predict what it
  does. Compare with §7. A label whose prediction is wrong is renamed, not explained.
- **Deletion pass** — for each element on the proposed screen, ask "if we removed this, what
  breaks?" If the answer is "nothing", cut it. A round that only added elements has made the
  screen worse.
- **Steps-to-value** — count every click, field, screen, decision and wait from the entry to
  the one verb done, on `current` and on `proposed`. Reduce by removing a step, then by making
  it a default, deferring it, or combining it — reordering is cosmetic. **Count effort, not
  clicks:** a step that needs thought (a choice between unclear options, a value to look up)
  counts double. Three obvious clicks beat one that makes the user stop, so never merge steps
  into one harder step. The two counts go in the §7 caption ("7 steps → 4").
- **Zoom check** — at 200% browser zoom nothing overflows, overlaps or truncates past use.
- **Copy check** — every label, button, helper and error is written, specific, in the
  register's voice, and in §7 of the PRD as well as in the pixels.
- **Input check** — the whole flow is reachable by the register's primary input; Escape and
  Enter behave; focus is visible, returns to the trigger when an overlay closes, and lands where
  §6 says after an error, a load or a delete. No trap, order follows reading order, and focus
  alone changes nothing.
- **Density check** — one density per surface, held across every row and cell.
- **Honesty check** — nothing on screen is invented (journey-prototype.md rule 9), and the
  `current` variant is what today's code actually renders.
- **Result check** — after the journey's verb, is the outcome the heaviest thing on screen?
  Look only at the final state: can a reviewer tell what happened?
- **Fresh-eye check** — for a substantial UI change, show the proposed screenshots (and the
  closest existing screen of the product) to a reviewer with fresh context and **without** your
  design rationale (a subagent if the user allows one; otherwise re-read the contact sheet
  cold); ask what the eye lands on first and whether it is the focal element. Fix what it finds
  from a screenshot, not from your intentions.
- **Entry check** — from Home, the journey reaches the screen where the user meets the feature
  the way the user would, landing on the right tab with a realistic selected item.
- **Scope check** — every button, tab, label and heading on the proposed UI is in `PRD.md` or
  already in today's UI. A string the PRD never mentions is UI the prototype invented.
- **User's-eye check** — walk the proposed screenshots as the user named in the brief (register,
  the one verb, frequency); fix what they would stumble on, or raise it as a question.
- **Heuristic pass** — §7a, below. The critique tags every finding with the heuristic it breaks.

## 7a. Heuristic pass — Nielsen's ten

The phase 4 critique walks the proposed screens once against all ten. Each finding names its
heuristic (`H3`), so a heuristic nobody checked shows as a gap, not as a pass. Most of the
answers already live in the sections above; the line says where, or what to check that they
do not cover.

1. **H1 Status is visible** — every action is acknowledged, every wait shown (§3 Loading,
   Partial success, §6 Feedback). Nothing fails silently; nothing claims success early.
2. **H2 The user's words** — the product's own terms, never system terms (§5). Fields and
   steps follow the order the user thinks in, not the order the API takes them.
3. **H3 An exit from every state** — every drawer, modal and multi-step flow has cancel or
   close. Going back a step keeps what was entered. Browser Back works and never loses work.
   The URL holds the tab and the selected item, so a reload or a shared link lands in the same
   place. No modal opens a modal.
4. **H4 Consistent** — the same action looks and behaves the same everywhere, and has the same
   label (§2 reuse). The same icon always means the same function.
5. **H5 Errors prevented** — constraints before messages, safe defaults, layered defence
   (§2 Pick, §3 Destructive, §6 Default). Warnings where blocking would be wrong.
6. **H6 Recognise, don't recall** — pickers, not typing (§2). Values show decoded: a name, never
   an ID, a UUID or an enum constant. What the user entered earlier is carried forward, never
   asked for again. Nothing they need to decide is only on hover: a truncated value's full text
   is reachable by keyboard, and tooltips stay open while hovered, dismiss on Escape and never
   vanish on a timer. Icon-only controls have a visible tooltip and an accessible name.
7. **H7 Fast for experts** — for a surface used daily, decide each of: bulk select, saved or
   remembered filters, recent items, keyboard shortcuts. Write the ones that ship in §7; the
   ones that do not, in one line, so the omission is a decision.
8. **H8 Only what is needed** — the deletion pass and "Say it once" (§4, §7). One primary
   action per view.
9. **H9 Errors recoverable** — layered message, input kept, field highlighted (§3 Operation
   failure, §5).
10. **H10 Help where it is needed** — a field or concept that is not obvious gets a short inline
    hint, task-focused ("what this controls"), with a docs link where one exists. Register A
    keeps help to the rare and the risky; a hint that explains a confusing label means the
    label should change instead.

**When two heuristics pull apart**, decide for the context, then try for both. Record the
trade-off on the UX decision line (phase 4 step 6).

| Context | Usually wins |
|---|---|
| Critical or irreversible data | Error prevention over speed |
| Frequent, low-stakes action | Speed over error prevention |
| Expert users, familiar domain (registers A, E) | Flexibility over simplicity |
| New or occasional users (registers B, C) | Guidance over control |
| Limited space, one focused task | Minimalism over discoverability |
| A surface people are still learning | Discoverability over minimalism |

Solutions that serve both: undo instead of confirm (speed and safety) · warnings instead of
blockers (guidance and control) · progressive disclosure (simple and powerful) · reveal in
context (clean and discoverable) · consistent pattern, varied emphasis (consistency and fit).
