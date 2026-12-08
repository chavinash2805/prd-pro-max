# Jira push — only on explicit request

Read when the user plainly asks to push ("update the ticket", "push it to Jira", "sync <KEY>"). Phases 1–4 never write to the tracker; reading a ticket is always fine. Running the skill on a ticket key authorizes *reading* it, nothing more.

**One command does the whole push** — attachments, inline screenshots, description, title:

```bash
P="$PRD_PRO_MAX_DIR/assets/jira-push.py"
D="$PRD_DRAFTS/<KEY>-<slug>"

python3 "$P" --budget --lint "$D"                           # offline: size + Markdown subset + STE-80
python3 "$P" --check-credentials                            # once per machine
python3 "$P" <KEY> "$D" --dry-run                           # builds the ADF, uploads nothing
python3 "$P" <KEY> "$D" --summary "Short one-clause title" --attach journey.html
python3 "$P" <KEY> "$D" --verify                            # round-trip check
```

**Clear `--budget --lint` before you even reach `--dry-run`.** Both are offline and take a second; a push that dies on the size limit after the images are uploaded costs far more than the check. `--dry-run` and the real push print the budget too, and the push refuses an over-limit description before uploading anything.

It reads `PRD.md`, attaches every `screens/*.png` it references plus anything in `--attach`, converts the document to ADF, and PUTs it. Confirm the exact issue key first (never push to a key you inferred loosely), then report what changed.

**Credentials** resolve from `JIRA_URL` / `JIRA_USERNAME` / `JIRA_API_TOKEN`, else `~/.config/prd-pro-max/credentials`, else an interactive prompt. If none are available the script exits with instructions — **ask the user to run `--save-credentials` themselves in a terminal**. Never ask for an API token in chat: it is a password and the transcript is not the place for it.

- **`--summary`** is the short one-liner proposed in phase 3, **≤70 chars** (`phase-3-requirements.md` § 4); the script hard-fails above 80. Show before → after in your report.
- **The description starts at the first `## ` heading.** The script drops everything above it — the H1 and any Status/Date/Epic block — because Jira already shows the title and carries those in its own fields. Keep them in the local `PRD.md`; never put anything a reader needs above §1.
- **`--attach journey.html`** whenever a prototype was built. The PRD's UI story is only reviewable if the reader can click it, and the built HTML is self-contained and offline. Attach the **built `journey.html` only** — never the prototype sources, the QA artifacts, or `PRD.md` (the PRD *is* the description; a duplicate file invites drift).
- **Rebuild + re-run QA before pushing.** An attachment is a published artifact; a stale or QA-failing HTML is worse than none. If QA has a hard failure, say so and attach nothing.
- **Never set story points or any sizing field** (points, original estimate, time tracking). Points are the developer's estimate, made at grooming; a number from the PRD author anchors that conversation. The PRD never proposes a size or effort either.
- The local `./journey.html` line in §7 is rewritten to the attachment pointer automatically — a local path means nothing to a reader.
- Re-running **reuses** already-uploaded images via `.jira-media.json` (keyed by content hash), so a second push does not litter the ticket with duplicates. The ledger is written the moment each image uploads, so a push that uploads images and then fails still leaves the next run able to reuse them. Other attachments (`--attach`) are *not* deduplicated: re-uploading the same filename adds a second copy, so mention the previous one is superseded or ask first — and **drop `--attach` when retrying a push whose upload step already succeeded**.
- Pushing to the ticket authorizes these attachments; they are part of the same request, not a separate remote op.
- After the push, mirror the folder to the archive (SKILL.md § Archive).

## Size limit

Jira caps a description at **32,767 characters of serialized ADF**, and ADF runs **1.5x–3.3x the size of the text you can see** — every list item, cell and paragraph is its own node tree. Most PRDs of any size are over the limit on their first draft, often by 1.5x or more. Finding that out at push time is too late; by then the shape is decided and the only lever left is deleting content someone needed.

So size the document before writing it, from the real per-element costs:

| Shape | Cost per unit | Against its own text |
|---|---|---|
| Table cell | ~150 chars | **~5x** — by far the worst shape in ADF |
| List item | ~360 chars (~200 pure structure) | ~2.3x |
| Paragraph | ~520 chars (~210 structure) | ~1.7x — cheapest per word |
| Heading | ~114 chars | — |
| Inline screenshot | ~220 chars, flat | the best value in the document |

Working budget: **~2,200 words with tables, ~3,500 words without.** A five-column test-case table with eight rows costs ~6,000 characters — a fifth of the whole description — for content a numbered list carries in half that.

At scope:
- **Small change** — write it however reads best; you will not come close to the ceiling.
- **Big scope** — decide up front that this PRD has **no tables at all**. States, test cases, labels and copy all become numbered lists. That one decision typically returns 30–40% of the budget.
- **Too big for one description** — that is usually two tickets. Say so *before* writing a PRD that has to be halved to fit.

When the limit fires, cut **shape** before words — tables first, then merge list items that state one behaviour between them, and never drop a screenshot to fit. The honest cut is a section that restates another: a walk-through that repeats the requirements, or a test-case table that repeats the acceptance criteria. The full order is in `prd-template.md`.

## Why the screenshots go up as ADF, not Markdown

A Markdown `![alt](screens/01-….png)` in a description renders as a **broken image**: the Markdown→ADF converter has no idea that filename is an attachment on the issue. Jira itself supports inline images fine — the description just has to carry an ADF `mediaSingle` node. The chain the script implements (Jira Cloud):

1. `POST /rest/api/3/issue/{key}/attachments` → numeric attachment id.
2. `GET /rest/api/3/attachment/content/{id}` **with redirects disabled** → `303`, and the `Location` header is `https://api.media.atlassian.com/file/<mediaId>/binary?token=…`. That UUID is the mediaId — it is *not* the numeric attachment id and appears nowhere in the attachment REST object, so this redirect is the only route to it.
3. Build `mediaSingle` wrapping `media {type:"file", id:<mediaId>, collection:"", alt, width, height}`. `collection` is the empty string; there is no collection to look up. **All four sizing attributes are load-bearing, and a push that drops them still succeeds.** `width`/`height` on `media` are the file's own pixel size — Jira lays the image out from the ADF, never from the file, so without them the renderer falls back to a small fixed card. `mediaSingle` carries `width: 760` + `widthType: "pixel"` (clamped down to the file's own width so a narrow crop is never upscaled), which is the rendered width. Together they cost ~55 ADF chars per screenshot — budget for them; do not reclaim them to get under the limit. `jira-push.py` reads the dimensions straight from the PNG header and warns if it cannot.
4. `PUT /rest/api/3/issue/{key}` with the whole description as ADF.

Do not go back to pushing the description as Markdown to save a step. Inline screenshots are the difference between a reviewer seeing the change and a reviewer reconstructing it from prose, and emitting ADF ourselves is also what keeps literal identifiers intact.

## Markdown subset — what the emitter understands

The built-in converter handles the subset `prd-template.md` produces: `#`–`######` headings, paragraphs, `-` bullet lists, `1.` ordered lists, pipe tables, `---` rules, and inline `**bold**`, `*italic*`, `` `code` `` and `[links](url)`. Text is carried **verbatim**, so a literal `+` survives and `_` is not read as emphasis.

Still true, because they are Markdown-level, not converter-level:

- **Never put a blank line between list items** — ordered or bulleted. A blank line ends the list and starts a new one, which restarts the numbering at 1. Items must be consecutive lines.
- **Number ordered lists explicitly** (`1.` `2.` `3.`).
- **Keep each list item to one paragraph.** If an item needs two, fold it into one sentence-run or promote it to its own `###` sub-heading.
- Blank line **before** the first item and **after** the last — just not between them.
- Do not emit Jira wiki markup (`h2.`, `{code}`, `*bold*`); the source stays Markdown.
- **Not supported: nested lists, blockquotes, fenced code blocks, and images anywhere other than on their own line.** The template emits none of these; if you add one it degrades to plain text rather than being dropped. `--lint` names each one.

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

**Always run `--verify` after pushing.** It re-fetches the description and checks the inline media count matches, that no raw `![…]` survived, and that the tables came back. Round-tripped ordered lists appear as all `1.` in the raw ADF — that is ADF's representation, not a bug; Jira renders them 1, 2, 3. Don't "fix" it.

The same script covers ad-hoc uploads with no PRD involved — omit the folder: `python3 "$P" <KEY> --attach path/to/file.pdf`.
