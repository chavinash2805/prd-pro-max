# PRD template

## How to use this template

- **Product-only.** No code, file paths, function/class names, or fields. Describe behaviour and outcomes. (A requirement's own observable shape — for example message order or UI layout — is product-observable and allowed; internal names are not.)
- **External contracts are product vocabulary; internal ones are not.** HTTP headers, status codes, a vendor's wire format, a file format, the payload a caller sends, and every UI label and field name the user sees are fair game: they are what a caller or user integrates against. The product's own services, classes, tables, queues and internal schemas are not.
- **Security keeps the property, drops the mechanism.** Write "encrypted at rest", "infeasible to guess", "tampering is detected", "one tenant's data never reaches another". Never name the algorithm, primitive, library or key-management design — that is engineering's choice, and naming it freezes it. The one exception is when a mechanism *is* an external contract (for example a signature a third-party verifier must reproduce): then state it as the constraint the caller sees, and no more.
- **Reuse the product's own terms.** Use the exact names the product already uses — the UI labels and concept names found during code research, verbatim. A new synonym for an existing concept is a product bug.
- **Five sections carry the PRD**, and get the length: §3 problem, §5 proposed behaviour, §6 requirements, §7 UX (when a screen changes), §9 acceptance criteria. §1, §2, §4 and §8 frame them and stay short; §10-§12 are supporting and deleted when they have nothing to say. An empty section under a heading reads as an oversight; no section reads as a decision.
- **Cut order when over budget — the one order every file points to:** (1) tables → numbered lists; (2) merge list items that state one behaviour; (3) delete what restates another section (a walk-through repeating §6, test cases repeating §9); (4) delete or shorten §12, then §11 (only assumptions that restate the design — never dependencies, Unverified items, or requested open questions), then §10, then trim §8 to two examples; (5) cut rationale before the requirement it justifies. **Never cut** §4 Non-goals (the one home for deferred work), a requirement, or a screenshot already in the PRD. Open questions the user asked for stay too.
- **Budget before you write.** Jira caps the description at 32,767 characters of serialized ADF ≈ 2,200 words with tables, 3,500 without (cost per shape: `jira-push.md` § Size limit). Big scope → no tables (see "Shape" in this section). Check with `jira-push.py --budget --lint` at halfway — 60% used at halfway means change the shape now.
- **No open questions** unless the user explicitly asks for them (then §11, each with an owner). Anything undecided is resolved with the user *before* drafting and written in as a decision (`phase-2-solution.md` step 2). "Unverified" — what you could not confirm in code — stays in §11.
- **Right-size.** Small change → a lean one-pager is fine. Big/risky change → expand the five load-bearing sections, not the supporting ones. Delete bracketed guidance as you fill in.
- **Design the UI, don't sketch it.** §7 names the register, then carries the UX brief, the full state set and the exact copy — decided per `ux-craft.md` before the prototype is authored. A state that isn't in §7 is one nobody builds.
- **Show the UI.** If the change touches a screen, §2 carries the current-state screenshot and §7 the proposed one, shot from the journey prototype (`journey-prototype.md`). Paired and captioned, or not at all — and not at all when the user declined a prototype (then §7 carries the design in words).
- **Write for the acceptance testing that follows.** Testers sign a ticket off against §7's copy and §9's criteria word for word. Where copy appears, what a field defaults to, what must survive a reload, and what test data a criterion needs are the gaps that came back as bugs or reversed decisions — the §5, §7 and §9 guidance covers each.
- **Acceptance vs. quality.** Deterministic behaviour → binary acceptance criteria. LLM behaviour → quantified quality thresholds across a range of inputs (not pass/fail on one case).

### Shape — tables or lists

A table cell serializes at ~5x its own text; the same row as a list item is ~2.3x. Two shapes are
offered for the states set (§7) and the test cases (§10). **Small PRD → use the table, it
reads better. Big PRD → use the list form and stay inside the budget.** Do not mix: pick once and
apply it to both sections.

---

# Core sections — §3, §5, §6, §7, §9 carry the PRD; §1, §2, §4, §8 stay short

## 1. Summary / TL;DR
[A short bullet list a stakeholder can act on from this alone. Drop a bullet that has nothing to say.]

- **What:** [the capability, in one sentence, for whom]
- **Why now:** [the gap or cost that makes it worth doing now — not the full problem narrative]
- **The one mechanic that matters:** [the single design choice everything else hangs off. If you cannot name one, the PRD has no centre yet — fix that before writing further]
- **Not in this release:** [the sharpest one or two cuts only; the full list lives in §4 Non-goals]
- **Changes live outcomes:** [only when existing records, results or defaults behave differently after release — what changes and for whom; §12 has the handling. Drop the bullet otherwise]
- **Read next:** [the 2-3 sections a skimmer should jump to, for example §6 and §9]

## 2. Background — how it works today
[**Two or three sentences**, plus ONE concrete current example (a real flow with inline values) so the "before" is unambiguous, plus where the gap sits. This is context for the problem, not a subject of its own — never a tour of the subsystem. If the change touches a screen, the Current UI screenshot does most of the work and the prose gets shorter still.]

[**UI change? Embed the current-state screenshot(s) here** — shot from the journey prototype's `current` variant (`assets/shoot-journey.mjs`, see `journey-prototype.md`). Caption what to notice. Omit the block entirely for a non-UI change; never ship an uncaptioned image.]

### Current UI
**[Screen name] today — [what to notice: the gap this PRD closes]**

![Screen name today](screens/01-<screen>-current.png)

## 3. Problem statement
[The pinned one-sentence defect/gap.]
**Why it matters:** [impact on users, business, guardrails, reliability, or cost — with evidence where available.]
**In one line:** [restate the problem crisply.]

## 4. Goals & success metrics
[One to three product outcomes, one of them primary, each with one metric line. More than three means none is the priority. Set targets now, before launch — a target chosen after the results is not a target. For LLM-behaviour goals, put the quantified thresholds (rate across a range of inputs) in §9 as quality criteria.

**The metric line:** what is counted, as numerator ÷ denominator over a stated window → today's value and where it comes from → the target and why that number (today's baseline, a comparable surface, or the level the problem needs — never a wish) → the leading signal read early → the day it is checked, and who reads it (a role) → the three outcomes:
- *hit* — the next step (widen the rollout, retire the old path);
- *in between* — the band where the result is unclear, and what happens then (keep in shadow, read again on a later day);
- *missed* — the action (for example, the flag goes off).
Name the minimum volume before the number means anything ("at least 200 runs across 3 accounts"); with fewer, the result is "in between". Never invent a baseline. If none exists, name the data source that will give it, and add "baseline to confirm" to §11.

**When no data source exists, capturing it is part of the work.** Add a §6 requirement that records the event, count or log line the metric needs, and a §9 backend-observable criterion that it is recorded. A metric nobody records cannot be read on checkpoint day.

**Each metric must pass these tests**, or be replaced:
- *A rate, not a total* — "share of reports that…", not "number of reports". Show the absolute count next to a percentage. For times and latencies use the median or a percentile, not the average.
- *It changes what someone does* — if it dropped 20%, would anyone know what to do?
- *Checkable* — someone can look at the underlying data and get the same number, with test accounts excluded. Read per segment where segments differ; a blended number hides the one that got worse.
- *The job, not the feature* — time to complete the task or share of tasks done without a workaround, not "feature used". Where it matters, measure the first success and the repeat use separately.
- *Ours to move* — this change can move it; a number driven mostly by things outside the feature (overall traffic, seasonality) is context, not a goal.

**Counter-metric, not a generic no-regression line.** Ask how a cynical team could hit the goal while hurting the product, and which number would show it. That number is the guardrail.]
1. Primary goal — metric: [numerator ÷ denominator, window]; today X (source); target Y because [reason]; early signal [S]; checked at day N by [role] once [minimum volume]. Hit: [next step]. In between: [action]. Missed: [action].
2. …
3. Counter-metric: [the number that would show the goal was gamed] — must not move past [limit].

### Non-goals / out of scope
[The single home for everything this change does NOT do — including anything considered and
deferred. Give each a one-line reason, and a follow-up ticket where one exists, so a reader
can tell "decided against" from "not yet". Seed it from the "rules out" lists of the chosen
option (phase 1b) and the limits set in the phase 2 rabbit-hole sweep.

**Specific enough to check:** a developer reading a non-goal must know at once whether their
current work breaks it. "Keep it simple" fails. "No bulk edit across accounts in this release" passes.]
- [What this explicitly does NOT change.]
- [Deferred: <thing> — <why it can wait>. Follow-up: <ticket key>.]

## 5. Proposed behaviour
[The validated solution in product terms — the agreed version if you corrected the original proposal. Include a concrete "after" example mirroring the §2 "before". State clearly what stays the same (backward compatibility) — that sentence usually makes §12 unnecessary.]

[**Redesign or restyle of an existing screen? Add a "Stays the same" list** — the current behaviours the new design must keep, found in the code-read and the current-state prototype: grouping and sort order (versions rolled up per item, latest first), which banners show and *when*, which actions exist on which rows, what is visible across accounts. A redesign PRD that only describes the new look gets built as the new look, and the old behaviours silently drop — usually caught tickets later, in acceptance testing.]

**Stays the same:**
- …

## 6. Requirements
[Numbered, testable functional requirements. **Everything listed here is required** — no
priority tags. If a line is not required for this change to ship, it is not a requirement: move
it to §4 Non-goals with a reason, or to a follow-up ticket. One scope boundary in the PRD
instead of two that drift apart.

One behaviour per requirement, phrased so it can be verified. Plain numbered list — no `R<n>`
id scheme: two numbering systems on one line read as noise, and Jira auto-numbers the list on
render anyway, so a hand-maintained id drifts from what the ticket shows.]
1. …
2. …

## 7. User experience & key flows
[Product-level description of the surfaces and flows the user touches. Reuse exact UI labels/terms. Note new vs. changed vs. unchanged screens/steps. Describe the interaction, then SHOW it. Design it first — see `ux-craft.md`.]

**Register:** [A operator · B self-serve · C consumer · D marketing · E developer — and the one-line reason, per `ux-craft.md` §0. This sets density, motion, guidance, invention budget and primary input for everything below.]

**Who and what:** [the actual role and their situation] · **their one action here:** [the verb] · **what leads the screen:** [the focal element] · **how often:** [daily/occasional/rare].

**Flow:** [entry point → each step → where they land. Name the surface at each step: existing screen, drawer, inline expand — and say which existing product pattern it reuses.]

### States
[Every state this change introduces or touches, with the copy the user sees. Decide them here; the ones an acceptance criterion names are drawn in the prototype and shot. Drop rows that don't apply — but don't leave a state undecided because it was inconvenient. For each state also decide **what the user can do next** (retry, cancel, undo, dismiss, nothing) and, for a message, **whether it stays until acknowledged** (errors) **or clears by itself** (routine success). Definitions of every row: `ux-craft.md` §3.]

*Table form — small PRDs:*

| State | What the user sees | Copy |
|---|---|---|
| Empty (never used) | … | "…" |
| Empty (filter matched nothing) | … | "…" |
| Loading | … | — |
| Validation error | … | "…" |
| Unavailable (precondition unmet) | … | "…" |
| Operation failed | … | "…" |
| Timed out | … | "…" |
| Cancelled | … | "…" |
| Partial success | … | "…" |
| Repeat / concurrent | … | "…" |
| Changed by someone else | … | "…" |
| Limit reached | … | "…" |
| Mode (draft / active / live, view / edit) | … | — |
| Editing a live entity | … | "…" |
| Saved, not yet live | … | "…" |
| Live / auto-refreshing | … | — |
| Return visit | … | — |
| Success | … | "…" |
| No permission | … | "…" |
| Acts before settings/data load | … | — |
| Many rows / long values | … | — |

*List form — big PRDs (same content, roughly half the ADF cost; delete the table form):*

1. **Empty (never used)** — [what the user sees] — "[copy]"
2. **Empty (filter matched nothing)** — … — "…"
3. **Loading** — …
4. **Validation error** — … — "…"
5. **Unavailable (precondition unmet)** — [why the control is disabled and what to do first] — "…"
6. **Operation failed** — … — "…"
7. **Timed out** — [the threshold, what the user sees, retry, input kept] — "…"
8. **Cancelled** — [how a long run is stopped, what is kept or rolled back] — "…"
9. **Partial success** — [which parts worked, which failed, how to retry the failed part] — "…"
10. **Repeat / concurrent** — [double-click while running; two admins on the same draft or version] — "…"
11. **Changed by someone else** — [another admin, an approval or the system changed it while the user looked] — "…"
12. **Limit reached** — [the cap, shown before it is hit, and what happens at it] — "…"
13. **Mode** — [how draft / active / live and view / edit show at all times]
14. **Editing a live entity** — [what changed against the live version, shown before activate] — "…"
15. **Saved, not yet live** — [the gap between save and the change taking effect, and how the user knows when it has] — "…"
16. **Live / auto-refreshing** — [refresh rate, pause, nothing moves under the cursor, stale data on return]
17. **Return visit** — [what survives leaving and coming back: filter, sort, tab, expanded rows]
18. **Success** — … — "…"
19. **No permission** — … — "…"
20. **Acts before settings/data load** — [what the user sees if they click before a setting, permission or list has arrived — and the rule that only one result is ever shown. Left undecided, a result can flip from "Failed" to "Passed" in front of the user.]
21. **Many rows / long values** — …

### Labels & copy
[Every new or changed button, label, helper text and message — verbatim, because these are requirements. Buttons name the action ("Save mapping", not "Submit"); errors say what is wrong and what to do about it.

For each item also state **where it appears** — create form · view page · edit page · listing · modal/drawer — and, for every input, **its default** (empty, or the pre-filled value) and **what happens to it when another field changes** (a lock lifts, the type switches). An unstated placement puts helper text on pages product never wanted it on, and an unstated default becomes a pre-fill bug. A rename applies to **every instance** of the term — list them (every instance of the button, not the one on the screen you drew).

For every input also state, where it applies:
- **Required or optional**, and how optional fields are marked.
- **Unit and range** — the unit is fixed or picked from a list, never typed ("ms" vs "s", cents vs dollars), and the accepted minimum and maximum. A value inside the range but far from the usual one ("10× the usual threshold") gets a warning, not a block.
- **Length limit**, with a counter shown as the user nears it.
- **Placeholder vs label** — a placeholder shows an example; it never replaces the label.
- **Both states of a switch** — "On: …. Off: …." The off state is a decision too.
- **Limits shown up front** — the user sees the limit before hitting it, not in the error after.

For every button state its **weight** (primary, secondary or quiet); one primary per view.]

1. **[Label/copy]** — "[verbatim]" — shown on: [create form] — default: [empty] — when [X changes]: [reset/keep]
2. **[Input label]** — required · unit [ms, fixed] · range [100–30,000] · warn above [5,000] · placeholder "[example value]" — shown on: … — default: …
3. …

### Proposed UI
[The proposed-state screenshot(s), each paired with its §2 counterpart on the same screen and the same data, plus any state an acceptance criterion hinges on (validation error, empty). Caption every one with what changed and the requirement it demonstrates. 2-6 images total across §2 + §7 — the clickable prototype is the full walkthrough.]

**[Screen name] — proposed: [what changed] (req N)**

![Screen name proposed](screens/02-<screen>-proposed.png)

Journey prototype: ./journey.html (open offline — home → [feature] flow)

## 8. Illustrative examples
[3-5 concrete scenarios in the product's real domain, with real-shaped values. Each: setup → what happens today (wrong/limited) → expected outcome. Include at least one "no change / must not trigger" example. Cut to two when the budget is tight; §5's before/after already carries one.]

### Example A — [name]
- Setup: …
- Today: …
- Expected: …

## 9. Acceptance criteria
[Numbered, verifiable. Cover happy path, each branch/variant, backward compatibility,
validation/error behaviour, and any constraint surfaced during code research. For critical
behaviour, write as Given/When/Then. Walk §6 as you write these and make sure every requirement
has at least one criterion — the check is worth doing even though nothing in the document
records the mapping.

Acceptance testing checks these criteria, one by one, and little else — so write them the way a tester checks:
- **Check what was saved, not only what is shown.** Anything that is saved gets a criterion
  that holds *after save and reload* (or in what the API returns), not just on screen. A screen
  can show a value that was saved empty, and a ticket can fail sign-off on backend gaps a
  UI-only criterion never named. Keep backend-observable criteria (what an API caller gets,
  what the audit log records) as their own items, so a backend subtask has something to be
  signed off against.
- **A visual detail that matters is a criterion, not §5 prose.** Strikethrough on old values, a
  field that starts blank, a badge that appears only on new items — if it lives only in a
  paragraph it gets missed.
- **Say when a criterion can't be tested yet, and what it needs.** If it waits on another
  ticket, name it ("needs <KEY>"). If it needs particular setup — an account with the setting
  on and one with it off, an event from a particular source, a second account the tester can
  reach — say so in the criterion or in §10, so the tester builds that data instead of
  reporting "not testable".]
1. [Verifiable condition — after save and reload where something is saved.]
2. **Given** … **When** … **Then** … [for behaviour-heavy criteria]
3. Backward compatibility: [existing configs/flows keep working with no user action.]

---

# Supporting sections — short, or deleted

[See the cut order at the top. Each one earns its length every time; none of them is mandatory.]

## 10. Test cases
[Only where they add something §9 does not — setup and data the criteria leave implicit. If a
row restates an acceptance criterion, delete the row. The setup column is what testers need
most: which account, which settings on/off, which event type, which existing record to start from.]

*Table form — small PRDs:*

| # | Scenario | Setup | Expected result |
|---|----------|-------|-----------------|
| 1 | Happy path | … | … |
| 2 | Each branch / variant | … | … |
| 3 | Edge case | … | … |
| 4 | Validation / error | … | … |
| 5 | No-op / regression | existing behaviour | unchanged |

*List form — big PRDs (delete the table form):*

1. **Happy path** — setup: … — expect: …
2. **Branch / variant** — setup: … — expect: …
3. **Edge case** — setup: … — expect: …
4. **Validation / error** — setup: … — expect: …
5. **No-op / regression** — existing behaviour unchanged.

## 11. Assumptions, dependencies & unverified
[Keep only what changes someone's plan. An assumption that restates the design is noise; a
dependency on another team is not. **No open questions** — those were resolved with the user
before drafting (`phase-2-solution.md` step 2) and are written into the PRD as decisions — unless the user asked
for them, in which case add one top-level bullet per question — `- **Open question (<owner's name>):** …`
— never a nested list. Delete the section if every bullet is empty.]
- **Assumptions:** [only the high-importance, low-evidence ones left after the phase 2 assumption sort — what the design relies on being true, where it is load-bearing.]
- **Dependencies:** [other tickets, services, or teams — link the related tickets by key.]
- **Unverified:** [anything you could NOT confirm in code — stated as "to confirm", never asserted as fact.]

## 12. Rollout, migration & backward compatibility
[**One or two lines, or delete it.** An additive change where existing configs keep working
already said so in §5 — repeating it here costs budget and tells the reader nothing. Expand only
for a real migration, a feature flag, or a phased release: how existing data/configs are handled,
and what "done" looks like operationally.

For a flagged or agentic release, state:
- **Low-risk start** — where it runs first, and why that place: a replay on past data for a change to decision or scoring logic, then shadow mode, a non-blocking path, or one named account chosen on purpose (it has the problem and an owner who will read the result), before it can affect a live outcome.
- **Stages** — each widening step (one account → a few → all) with the condition to move on: the §4 "hit" outcome held over a stated period, not one good day.
- **Checkpoint** — the day the §4 metrics are read, and what happens if a target or the counter-metric misses (flag off, stay in shadow).
- **Guardrail between checkpoints** — a counter-metric breach that turns the change off at once, without waiting for checkpoint day.
- **Rollback** — how it is switched off, and what happens to anything created while it was on.
- **Flag end** — the flag's job (release, kill switch, per-account gate) and when it is removed: the follow-up ticket, or the condition. A flag nobody removes is an unmade decision.
- **Who is told** — support, docs, a release note, and how users find the change. Name the owner of each; an unannounced feature reads as unused.

When the change alters existing behaviour (a new default, a retired path, a changed result):
- **Say it first** — a change that can flip a live outcome is named in §1, not only here.
- **Existing entities** — what happens to records and configs that exist today: keep old behaviour for a stated window, switch now, or the owner opts in. New entities can take the new behaviour first.
- **Retiring something** — the evidence it is unused or replaced, the notice and its date, the named replacement, and how users keep their data (read-only or export, never deleted).]
