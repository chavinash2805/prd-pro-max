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
bash "$HOME/.claude/skills/prd-pro-max/assets/discover-repo.sh"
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
user** with `AskUserQuestion` rather than guessing. Guessing the register produces a screen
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
- **One accent, meaning something.** Colour communicates status/action/selection — never
  decorates. Gray builds the structure. (In **D**, brand colour may lead; it still must not
  compete with the one call to action.)
- No design system in the repo? Then plain semantic HTML and the app's own CSS. Never invent
  a second visual language inside a prototype.

## 3. Design the whole state set — missing states are the fastest tell

A screen is default + every way it can be wrong. Walk this list for each surface the PRD
changes and decide each one; the ones the acceptance criteria depend on get drawn in the
prototype and shot for the PRD.

| State | The decision to make |
|---|---|
| Empty (never had data) | What it *teaches* — what this screen is for and the one action that fills it. Never "No data." |
| Empty (filtered to nothing) | Different from above: say which filter emptied it and offer to clear it. |
| Loading | Skeleton in place of the content, not a spinner floating in the middle of the page. |
| Partial / slow | What the user can do while the slow part is still arriving. |
| Validation error | Which field, what is wrong, what to type instead — inline, next to the field, on submit-attempt not on first keystroke. |
| Operation failure | Plain language, the retry or the way out, no error codes as the whole message. |
| Success | Where they land, what changed, whether it is undoable and for how long. |
| Permission-denied | Rendered as "you cannot do this and here is who can", not a control that fails on click. |
| Destructive | Confirmation names the exact object and the blast radius; undo beats confirm where the platform supports it. |
| 0 / 1 / many / very many | The list at 0, 1, 50 and 5,000. Pagination, virtualisation or a cap is a product decision the PRD makes. |
| Long content | The longest realistic name, an unwrapped expression, a 40-character domain. Truncation strategy is a decision, not a CSS accident. |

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
- **Numbers use tabular figures**, so columns and live counters do not jitter.
- **Hierarchy through space and tonal shift before borders and dividers.** If the borders are
  the first thing you see, they are too strong.
- **Squint test:** blur your eyes at the screenshot. Structure still readable, nothing jumping
  out harshly, and the one focal element still wins. Get this wrong and nothing else matters.

## 5. Copy is part of the requirement

Labels, empty-state text, validation messages and button verbs are **specified in the PRD**,
not left to implementation. Vague copy is the cheapest defect to fix now and the most
expensive to fix after it ships in a screenshot everyone approved.

- **Buttons name the action** — `Save mapping`, `Run backtest`, `Pay ₹1,240`, not `Submit` /
  `OK`.
- **Errors say what went wrong, in plain words, plus the fix.** "Attribute names use
  lowercase letters and underscores — try `refund_status`" beats "Invalid input".
- **Never blame the user, never leak internals.** No raw error codes, no service names.
  (**E** is the exception: an engineer wants the exact failing value and status.)
- **Labels are specific and reuse the product's existing vocabulary** — the exact terms found
  during code research. A new synonym for an existing concept is a product bug.
- Put instructions before the field, not after; show the format by example, not in the label.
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
- **Motion conveys state, never decorates.** 150–250ms, ease-out, on `transform`/`opacity`.
  No page-load choreography in A/B/E — something done 100×/day gets no animation at all,
  because it just makes the tool feel slow. In **C** motion carries continuity between
  screens; in **D** it is legitimate craft.
- **Respect reduced motion.**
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
- **Squint check** — blur the screenshot: hierarchy reads, one focal point wins.
- **Copy check** — every label, button, helper and error is written, specific, in the
  register's voice, and in §7 of the PRD as well as in the pixels.
- **Input check** — the whole flow is reachable by the register's primary input; Escape and
  Enter behave; focus is visible and returns to the trigger when an overlay closes.
- **Density check** — one density per surface, held across every row and cell.
- **Honesty check** — nothing on screen is invented (journey-prototype.md rule 9), and the
  `current` variant is what today's code actually renders.
