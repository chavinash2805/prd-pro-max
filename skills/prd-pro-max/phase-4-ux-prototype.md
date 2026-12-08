# Phase 4 — UX and prototype

Starts only after the baseline PRD is approved. Goal: §7 carries the full design, and — if the user wants one — a clickable journey prototype with current/proposed screenshots in §2 and §7.

**Fast track:** no questions and no gate — decide with the recommended default, mark it `(auto)`, and go on (SKILL.md § Fast track).

**This is where most of the user's PRD time goes**, iterating on UX so the feature is easy for its users. Spend the user's review rounds on real design choices only. Defects the skill can catch itself (wrong entry screen, invented UI, an off-product look, a pattern the app already has) must never reach a round.

## 1. Two questions, asked together
- **Prototype?** Build a clickable journey prototype, yes or no.
- **Design system** — only if a touched screen still renders on an older UI stack than the rest of the app (read its imports; `.prd-pro-max/stack.md` names the current design system). Options: **(a) new design system** — the proposed screen is redesigned in the current design system (the redesign joins the PRD's scope; "current" still shows today's screen), or **(b) existing design** — keep the old look, change only what the PRD changes. Never pick silently; record the answer in §7 and `notes.md` § UX decisions. Details: `journey-prototype.md` § Legacy-stack screens.

## 2. Design in words first — `ux-craft.md`
Read `ux-craft.md` from §0 — the register comes from the repo's docs and the discovery signals, never from feature source. Before any screen:
- **Nearest existing page** (`ux-craft.md` §2a): find the page in this app that already solves the closest problem, read it, and list what to borrow: layout, where name/description sit, create vs edit mode, tabs, empty state. Show the borrow list to the user with the layout options (step 4); don't make them go looking.
- **Entry screen**: where the user meets this feature — page, tab, selected item. The prototype starts at the app's Home (`journey-prototype.md` rule 2) and its first steps reach this screen.
- **Today's workaround outside the product**: ask the user what people use now when the product falls short (a spreadsheet, a query, a message to an engineer). Every field or view that workaround gives them is a parity requirement in §7. A screen that lacks it gets abandoned for the workaround.

Then add to §7, on top of the baseline flow:
- the **register** on the first line (and in `.prd-pro-max/config.json` the first time — `ux-craft.md` §0),
- the five-line UX brief, the entry screen, and the page or pattern reused,
- every state that applies (`ux-craft.md` §3 — empty, loading, error, partial, unavailable, permission, mode, return visit…, plus the register's own additions),
- the copy for every label, button and error, with where it appears and its default,
- the path through it by the register's primary input (keyboard path, or touch targets).

A state nobody wrote is a state nobody builds. On a **no** to the prototype, this is the whole of phase 4: §2 and §7 carry no screenshots and no prototype line, and the report says there are no visuals because no prototype was built.

## 3. Build the prototype
Write the brief first: the §7 design, the entry screen, the screens in scope, the current-screen notes from research, the borrow list, `notes.md` § UX decisions, and — first round only — the 2–3 layout options for the key screen. Then read `journey-prototype.md` (stack discovery, authoring rules, build) and run the mechanical loop inline:

```bash
A="$PRD_PRO_MAX_DIR/assets"
cp "$A/journey-shots-template.mjs" "$D/journey.shots.mjs"   # once, then fill in
node "$A/qa-journey.mjs"    --dir "$D" --build              # build + QA
node "$A/shoot-journey.mjs" --dir "$D"                      # → screens/*.png, screens.md, qa-artifacts/contact-sheet.png
```

Rules:
- Write each file once from the brief, then fix with targeted edits — no whole-file rewrites.
- **Self-check before QA**, against the brief: starts at Home and reaches the entry screen through the real navigation; sample data covers every element type the feature touches; the changed surface uses the app's real components — a mock that looks wrong is fixed at its source, not worked around.
- **Scope check, by hand:** every button, tab, label and heading on the proposed UI is in `PRD.md` or already in today's UI. A string the PRD never mentions is either removed or raised as "needs to be in §7"; never add it to §7 silently.
- Iterate in **batches**: fix every QA failure from one run before the next build; fix selectors from the failing check's detail line, not from screenshots. Never shoot until QA is clean.
- QA exit codes: `0` clean · `1` a real journey failure · `3` the journey has not been written yet — report `3` as "not set up", never as a regression. `2` is a setup error (no browser, no folder, no built HTML).
- **Never read individual PNGs.** Look at the contact sheet once per shoot. Report: QA result, the shots with captions, the sheet path, anything that could not be built — not logs.

Prototype content rules live in `journey-prototype.md`: starts at Home and walks the real navigation to the entry screen, a `current`/`proposed` variant (rule 10) with what today's code renders as `current`, out-of-scope screens as "not changed by this PRD" placeholders (rule 9), realistic sample data inside in-scope screens.

## 4. Layout options first — pick, then polish
The first round shows **2–3 genuinely different layouts for the key screen** (the one the one-verb lives on), built in the same prototype behind the Option switch (`journey-prototype.md` § Layout options) — not one design reworked round after round. Options differ in structure (drawer vs inline vs page section; tabs vs one scroll; where the primary action sits), not in colour or spacing. One of them is the nearest-existing-page layout.

Present them with the borrow list, one line of trade-off each and a recommendation; ask the user to pick. On the pick, log it in `notes.md` § UX decisions, delete the other branches, and only then work on the details. Skip this step when the change is small enough that there is only one sensible layout (a new column, a toggle, a copy change) — say so in one line.

## 5. Critique before every round the user sees
Before presenting a round, run a critique on that round's contact sheet, **as the user named in the UX brief** (register, the one verb, frequency) — `ux-craft.md` §7 is the checklist and §7a the heuristic pass (a design-critique skill may be used if one is installed).

- **Walk it step by step**, in shot order, as a grid kept in `qa-artifacts/critique.md` (never pushed): `Step | Expected | Actual | Issue | Heuristic | Severity`. For each step ask: can the user tell what to do, can they tell what happened, and can they tell the goal is done?
- **Then the heuristic pass** (`ux-craft.md` §7a): every finding is tagged `H1`–`H10`. Close the grid with one line per heuristic that drew no finding, saying it was checked — a heuristic never looked at is not a pass.
- **Neutral prompts:** "what would you do next?", never "would you click here?". Read the shots before your design rationale.
- **Top risks:** answer each of the top risks from `notes.md` § Problem (phase 1a) with yes / no / partly and the shot that shows it. A risk the prototype cannot answer goes to §11 as Unverified.
- **Rate each finding 0–4** by frequency, impact and persistence: 0 not a problem · 1 cosmetic · 2 minor · 3 major · 4 catastrophic. **3–4** are fixed before the round. **2** goes into the round as a numbered question. **0–1** are dropped. Anchors, so ratings do not drift between rounds: **4** — a Save or Run shows nothing, so the user clicks again and acts twice · **3** — a long run with no progress, or an error with no way out · **2** — a label the user has to stop and decode · **1** — a Save with no "Saved", where the result is visible anyway.
- **Cut list:** name at least one element the deletion pass (`ux-craft.md` §7) removed or argued to remove. If nothing can go, defend each survivor in one line.

Fix the 3–4 findings in one batch, re-shoot, then present. Report in one line what the critique caught and fixed; anything that is a genuine design choice goes into the round as a question, not a silent fix.

## 6. Review rounds — numbered, visual, decisions logged
Each round the user sees:
- **The changed screens, not the whole set.** Shoot only the changed shots (`shoot-journey.mjs --only a,b,c` → `qa-artifacts/round-sheet.png`), open that sheet for the user, and open `journey.html` on the main change (a shot's `at` function shows how to reach it). Show, then describe.
- **A numbered change list**, round-numbered so replies stay short: `R3.1 Share dialog — "Anyone with the link" moved here from the page header (§7 copy)`. The user answers by number ("R3.2: drop the banner line"); open questions are numbered the same way. Each item must be specific enough that someone could act on it without asking a follow-up question.
- **Every decision, logged the same batch** in `notes.md` § UX decisions and written into §7 as settled fact:
  ```
  ## UX decisions
  - R1.2 · Key screen layout — Option B (inline panel under the page header); A and C dropped.
  - R3.1 · Share dialog — "Anyone with the link" lives in the share dialog only.
  ```
  One line each, current decision only (a later reversal replaces the line). Where a decision traded one good against another, the line says so, with the context that decided it and how the losing side is still served: "undo over confirmation — deletes are frequent and recoverable; the undo toast names the object". The context table and the both-ways solutions are in `ux-craft.md` §7a. Treat each line as fixed: a later edit that would undo a logged decision is raised with the user, never made silently.
- Batch the user's whole reply into one build + QA + shoot. No round for a single tweak unless the user asks.

## 7. Put the images in the PRD
- Current state in §2, proposed in §7, same screen and same data, each captioned with what to notice and the requirement it shows (a genuinely new screen is the one unpaired exception). 2–6 images; more only when each shows a distinct requirement. Once in the PRD an image is never dropped to fit budget. Inline Markdown on its own line (paste from `screens/screens.md`) — never "attached as x.png".
- Any later prototype edit → re-shoot in the same batch.

## 8. Finish
Check every `notes.md` § UX decisions line is reflected in §7. Run the humanizer once on the **whole** `PRD.md` (phase 3 § Humanise rules — this is the first and only pass on a UI PRD), then `--budget --lint`. Mirror the folder to the archive. Report: prototype path, QA result, budget, and that the PRD is ready to push. Offer the optional review in a Claude Doc with the screenshots in place (`doc-review.md`) when the agent has that connector, or go straight to the push. Update `status.md` (`phase: done — ready for push`).

**Testing the prototype by hand, only on request:** serve the folder (`python3 -m http.server 8759 --bind 127.0.0.1` from `$D`) and open `http://127.0.0.1:8759/journey.html`.
