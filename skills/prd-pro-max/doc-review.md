# Review in a Claude Doc — optional, before the push

Only for an agent that has the **Claude Docs** connector. Without it, skip this file: the Markdown flow is complete on its own.

`PRD.md` stays the source of truth: the push reads it, and the budget and lint run on it. A Claude Doc is a review copy the user can **edit inline and comment on**, with the screenshots in place — useful when they want to change wording themselves, or show the draft to a reviewer before it reaches the tracker. Offer it once, when the PRD is ready to push (end of phase 3 for a PRD with no UI change, end of phase 4 otherwise, and in the fast-track review pack): "Review in a Claude Doc, or go straight to the push?" Build it only on a yes.

Needs two connectors: **Claude Docs** for the doc, and **Claude Artifacts** (on when the user has turned Artifacts on) for the screenshots. Load the docs skill first if the client lists one; the docs connector's own instructions say which call comes first, and its `guide` covers tabs (`topic.tabs`), images (`topic.uploads`) and comments (`topic.comments`) — read the topic before the step that needs it. Docs but no artifacts connector → build a text-only doc and say so (step 3).

## Build it

1. **Birth the doc** in one `batch`, with a `pending` block per PRD section so the user watches it fill. **One tab per ticket**: the PRD is the main tab; when phase 2 split the work into several tickets, each gets its own tab by its title. Never stack several tickets in one tab. Title: the proposed ticket title.
2. **Open it**, or start the next message with the doc link, once. Then fill one section per call, text first, copying `PRD.md` as it stands — the doc is a copy, never a rewrite. Where a screenshot belongs, keep its caption paragraph; the image follows in step 3.
3. **Images last** — only after every pending block is filled:
   - upload the PNGs from `screens/` to the doc's artifact: `upload_asset( slug = <the doc's UUID>, files = [ {"name": "<file>.png", "path": "<absolute path>"}, … ] )`, at most 10 files a call → one `opaque_id` per file;
   - one `batch` of `create( object = "blob", engine = "blob", payload = {"asset": "<opaque_id>"} )` members → one `blob/<id>` per image;
   - one `update` inserting `![<caption>](blob/<id>)` after each caption paragraph (`side: "after"`).
   - Check one with `read( ref = {"object":"blob","id":"blob/<id>"}, payload = {"kind":"picture"} )`. The user may need to reload a doc that was open before the images landed.
   - **When the upload is refused or the artifacts connector is missing**, leave the caption with a line `⟨screenshot: <caption> — attached on the ticket⟩` and tell the user the doc is text-only; the push still attaches the images.
4. Hand off in one line: the link, and that they can edit inline or comment and then ask for the push. Record in `status.md`: `doc: <link> rev <n>` (the rev you last wrote). This line is kept when `status.md` is rewritten at a gate, like the `signoff:` lines.

## Before the push

1. **Read the doc back**: `payload = {"kind":"view","sinceRev": <the rev in status.md>}` for what changed, then a full `view` to copy from. List the comments.
2. **Comments**: act only on comments addressed to the agent and on what the user asks in chat. A question gets an answer in its own thread; a requested change is made; a point nobody decided is raised with the user, not decided in the doc. Reply under each thread you acted on. Never resolve a thread unless the user asks in chat.
3. **Proofread the user's edits for knock-on breaks**: a heading whose content was cut ("Goals & success metrics" with no metrics left), a sentence pointing at a deleted item, a requirement with no criterion left, a term swapped for a synonym of a product term. Fix those in the doc and list them in the reply.
4. **Sync into `PRD.md`**: copy every change as settled text — no "edited in review", no history.
   - A change to a requirement or criterion is phase 3 work, a change to a screen or its copy is phase 4 work (`revisions.md` § Line edits): re-run the phase 3 trace (requirement → goal → criterion), rebuild and re-shoot the prototype if a screen changed.
   - Humanise only the sections that changed, then `--budget --lint`. A lint or budget fix goes back into the doc too, so the two stay identical.
5. **Push from `PRD.md`** (`jira-push.md`), never from the doc. Note in `status.md` that the doc at rev `<n>` was the approved copy.

**Stale doc**: if `PRD.md` changes after the doc was built (a revision, a lint fix), update the doc in the same batch, or tell the user it is stale before they review it.
