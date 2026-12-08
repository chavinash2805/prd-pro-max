# Phase 3 — Baseline requirements

Goal: `PRD.md` from the approved `notes.md` § Solution, build-ready for an eng lead, **without detailed UX**. Read `prd-template.md` (sections, shape rules, cut order, how to write §7 and §9) and `jira-push.md` § Markdown subset + § Size limit before writing.

**Fast track:** no questions and no gate — decide with the recommended default, mark it `(auto)`, and go on (SKILL.md § Fast track).

## 1. Draft
- Write to `$PRD_DRAFTS/<KEY>-<kebab-headline>/PRD.md` — headline from the *rewritten* product-grade title, not the vague original.
- Source of truth is `notes.md` § Solution: every decision appears in the section it belongs to, written as settled fact. No decision history, no rationale essays, no "per the discussion".
- **§7 at baseline** is the flow and behaviour in words: which surface, what the user does, what happens, what is shown on error. The register, UX brief, state table, full copy and keyboard path are phase 4. A PRD with no UI change writes §7 in full here (or drops it per the template) and skips phase 4.
- No screenshots and no prototype line yet.
- Reuse the product's exact UI labels and concept names from the research.
- **Strip all code:** no file paths, function/class names, DTO fields. External contracts (HTTP headers, status codes, a caller's payload, vendor wire formats) are allowed. Security states the property ("tampering is detected"), never the mechanism.
- `PRD.md` is always Jira-description-compatible Markdown, so a push is one command. Anything not Jira-safe (local links, diagrams, notes) goes in sibling files.
- **Trace before the gate**, in `notes.md` only (never pushed):
  - every §6 requirement serves the §3 problem or a §4 goal; one that serves neither moves to §4 Non-goals or is cut;
  - every §4 goal is moved by at least one requirement; a goal nothing moves is dropped or gets its requirement;
  - every §6 requirement has at least one §9 criterion;
  - when the ticket already had a description or criteria, every fact and criterion in it lands in the PRD or in §4 Non-goals with a reason. A rewrite never drops the reporter's point silently.

## Write in STE-80 — while drafting, not after
Draft 80% of the way to ASD-STE100 (Simplified Technical English). The full spec is too stiff for a PRD, but its sentence rules are what make one crisp. A humanizer cannot add crispness later: AI-drafted PRDs keep slop words rare while their sentences grow into long em-dash and semicolon chains. Only drafting under the cap stops that.
- **Cap sentences.** 20 words in §3 Problem, §5 Proposed behaviour and §6 Requirements; 25 everywhere else, acceptance criteria included (Given/When/Then keywords do not count).
- **One idea per sentence.** No semicolons joining clauses, no em-dash chains; one dash per sentence at most. Paragraphs of six sentences or fewer, one topic each.
- **Active voice, named actor, present tense.** "The system sends…", "The reviewer sees…" — not "is sent", "will be able to", "should ideally".
- **One term, one meaning.** Pick the product term once and never swap in a synonym. No noun stacks over three words.
- **Plain words, no announcing.** use, not leverage/utilize; to, not in order to. Cut seamless, robust, comprehensive, crucial, genuinely, simply. State decisions; do not announce them.
- **Split sentences, not list items.** Turning one requirement into three items costs ~360 ADF chars each.
- **Leave verbatim:** UI labels, placeholders, error copy, product names, and every fact. STE-80 changes the shape of a sentence, never what it says.

`--lint` checks the cap, the slop list and `is X-ed by` passives, and exits non-zero on any hit. Quoted `*copy*`, code spans, the **Flow:** breadcrumb and image lines are exempt. Fix what it names, or leave a hit only where splitting would break a verbatim label.

## 2. Budget — decide the shape before writing
Jira caps the description at 32,767 characters of serialized ADF — roughly 2,200 words with tables, 3,500 without. Most PRDs of any size are over it on the first draft. Small change → write freely; big scope → **no tables**; too big → it was two tickets (phase 2). Leave room for phase 4: §7 design and 2–6 images.

Run the check **twice**: at the halfway mark and when the draft is complete.
```bash
python3 "$PRD_PRO_MAX_DIR/assets/jira-push.py" --budget --lint "$D"
```
Offline, no key, no credentials. 60% used at halfway → change the shape now. Over budget → the cut order in `prd-template.md`.

## 3. Humanise — only when the PRD ends here
The humanizer is the last edit before a push, run once on the finished text. **If phase 4 follows (UI change), skip this step** — phase 4 runs it on the whole PRD after the design and screenshots are in. Run it here only when phase 3 is the final phase (no UI change).

Use a humanizer skill if one is installed; otherwise make the same pass by hand against the rules below. Keep a pre-pass copy as `PRD.pre-humanize.md` and diff against it. A PRD is a contract:
- **No fact moves** — every requirement, criterion, number, UI label, section number survives with its meaning. Read the diff.
- Stay in the Jira-safe subset — no nested lists, blockquotes, fenced blocks, blank lines between list items.
- Keep bold where it is a label (`- **§2 Background** — …`), cut it where it is emphasis.
- **Do not undo STE-80:** the pass may vary rhythm, but may not merge short sentences back over the cap or reintroduce dash chains — `--lint` catches it.
- Re-run `--budget --lint` after. If it forces cuts, humanise only the cut sections once more, then budget again — no further loop.

Revisions to an already-humanised PRD humanise **only the sections that changed**.

## 4. Title and gate
Propose the Jira title as text (not applied): a backlog label, **≤ 70 characters (hard ceiling 80) — count them**. One clause; no `so that…`, no colon-plus-explanation, no prefix (`PRD:`, `[Feature]`, the service name unless it genuinely disambiguates). Sentence case, no trailing period; lead with the verb or the object a reader scans for.

Good — `Refresh the knowledge base on every agent turn` (44) · `Let reviewers reopen a draft after a validation error` (52)
Bad — `Refresh the knowledge base on every agent turn so the model sees updated rule content instead of a stale snapshot` (113 — this is §1, not a title) · `PRD: Decision agent for voice — enable agentic handling of voice-initiated cases end to end` (91, prefixed, two clauses)

If it will not fit, the title is trying to carry the *reason*. Cut the reason.

Report: `PRD.md` path, budget result, title before → after. Ask the user to approve the baseline. On approval update `status.md` — `phase: 4 — UX + prototype`, or `phase: done — ready for push` when there is no UI change. With no UI change, this is where the optional Claude Doc review is offered (`doc-review.md`). Mirror the folder to the archive (SKILL.md § Archive).
