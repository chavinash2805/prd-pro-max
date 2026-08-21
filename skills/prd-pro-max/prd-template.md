# PRD template

## How to use this template

- **Product-only.** No code, file paths, function/class names, or fields. Describe behaviour and outcomes. (A requirement's own observable shape — e.g. message order, UI layout — is product-observable and allowed; internal names are not.)
- **Reuse the product's own terms.** Use the exact names the product already uses — the UI labels and concept names found during code research, verbatim. A new synonym for an existing concept is a product bug.
- **Right-size.** Small change → keep sections short (a lean one-pager is fine). Big/risky change → expand. Delete bracketed guidance as you fill in.
- **Design the UI, don't sketch it.** §7 names the product register (`ux-craft.md` §0), then carries the UX brief, the full state set and the exact copy — all decided before the prototype is authored. A state that isn't in §7 is one nobody builds.
- **Show the UI.** If the change touches a screen, §2 carries the current-state screenshot and §7 the proposed one, shot from the journey prototype (`journey-prototype.md`). Paired and captioned, or not at all.
- **Acceptance vs. quality.** Deterministic behaviour → binary acceptance criteria. LLM behaviour → quantified quality thresholds across a range of inputs (not pass/fail on one case).

---

# Core (always)

## 1. Summary / TL;DR
[3-5 lines: what changes, for whom, and why it matters. A reader should grasp the entire ask from this alone.]

## 2. Background — how it works today
[Current behaviour in product terms, grounded in the code you read. Include ONE concrete current example (a real flow with inline values) so the "before" is unambiguous. State where the gap sits.]

[**UI change? Embed the current-state screenshot(s) here** — shot from the journey prototype's `current` variant (`assets/shoot-journey.mjs`, see `journey-prototype.md`). Caption what to notice. Omit the block entirely for a non-UI change; never ship an uncaptioned image.]

### Current UI
**[Screen name] today — [what to notice: the gap this PRD closes]**

![Screen name today](screens/01-<screen>-current.png)

## 3. Problem statement
[The pinned one-sentence defect/gap.]
**Why it matters:** [impact on users, business, guardrails, reliability, or cost — with evidence where available.]
**In one line:** [restate the problem crisply.]

## 4. Goals & success metrics
[Numbered product outcomes this must achieve. Pair each with how success is measured. Always include a **no-regression** metric. Prefer measurable targets; for LLM-behaviour goals, put the quantified thresholds in the AI extension §E.]
1. Goal — metric.
2. …

### Non-goals / out of scope
[The single home for everything this change does NOT do — including anything considered and
deferred. Give each a one-line reason, and a follow-up ticket where one exists, so a reader
can tell "decided against" from "not yet".]
- [What this explicitly does NOT change.]
- [Deferred: <thing> — <why it can wait>. Follow-up: <ticket key>.]

## 5. Proposed behaviour
[The validated solution in product terms — the agreed version if you corrected the original proposal. Include a concrete "after" example mirroring the §2 "before". State clearly what stays the same (backward compatibility).]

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

**Flow:** [entry point → each step → where they land. Name the surface at each step: existing screen, drawer, inline expand — and say which existing platform pattern it reuses.]

### States
[Every state this change introduces or touches, with the copy the user sees. Decide them here; the ones an acceptance criterion names are drawn in the prototype and shot. Delete rows that don't apply — don't leave a state undecided because it was inconvenient.]
| State | What the user sees | Copy |
|---|---|---|
| Empty (never used) | … | "…" |
| Empty (filter matched nothing) | … | "…" |
| Loading | … | — |
| Validation error | … | "…" |
| Operation failed | … | "…" |
| Success | … | "…" |
| No permission | … | "…" |
| Many rows / long values | … | — |

### Labels & copy
[Every new or changed button, label, helper text and message — verbatim, because these are requirements. Buttons name the action ("Save mapping", not "Submit"); errors say what is wrong and what to do about it.]

### Proposed UI
[The proposed-state screenshot(s), each paired with its §2 counterpart on the same screen and the same data, plus any state an acceptance criterion hinges on (validation error, empty). Caption every one with what changed and the requirement it demonstrates. 2-6 images total across §2 + §7 — the clickable prototype below is the full walkthrough.]

**[Screen name] — proposed: [what changed] (req N)**

![Screen name proposed](screens/02-<screen>-proposed.png)

Journey prototype: ./journey.html (open offline — home → [feature] flow)

## 8. Illustrative examples
[3-5 concrete scenarios in the real domain — refunds, KYC, fraud/risk, wallet/balance, support routing, eligibility. Each: setup → what happens today (wrong/limited) → expected outcome. Include at least one "no change / must not trigger" example.]

### Example A — [name]
- Setup: …
- Today: …
- Expected: …

## 9. Acceptance criteria
[Numbered, verifiable. Cover happy path, each branch/variant, backward compatibility,
validation/error behaviour, and any constraint surfaced during code research. For critical
behaviour, write as Given/When/Then. Walk §6 as you write these and make sure every requirement
has at least one criterion — the check is worth doing even though nothing in the document
records the mapping.]
1. [Verifiable condition.]
2. **Given** … **When** … **Then** … [for behaviour-heavy criteria]
3. Backward compatibility: [existing configs/flows keep working with no user action.]

## 10. Test cases
| # | Scenario | Setup | Expected result |
|---|----------|-------|-----------------|
| 1 | Happy path | … | … |
| 2 | Each branch / variant | … | … |
| 3 | Edge case | … | … |
| 4 | Validation / error | … | … |
| 5 | No-op / regression | existing behaviour | unchanged |

## 11. Assumptions, dependencies & open questions
- **Assumptions:** [what the design relies on being true.]
- **Dependencies:** [other tickets, services, or teams — link the related tickets by key.]
- **Open questions:** [decisions still needed, with owner.]
- **Unverified:** [anything you could NOT confirm in code — stated as "to confirm", never asserted as fact.]

## 12. Rollout, migration & backward compatibility
[How existing data/configs are handled, any migration, feature-flagging/phasing, and what "done" looks like operationally. Omit if truly trivial.]
