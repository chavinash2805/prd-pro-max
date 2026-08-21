# prd-pro-max — quickstart

A research-grounded PRD, in any repo. Read this once; the agent reads `SKILL.md`.

## Nothing to install

prd-pro-max vendors no dependencies. It uses what your machine already has:

| For | Needs | Only when |
|---|---|---|
| Writing a PRD | nothing | always |
| A clickable UI prototype + QA | Node 22+, and Chrome/Chromium/Edge | the PRD changes a screen |
| Publishing to a ticket | Python 3.9+ | you ask it to push |
| Archiving a PRD folder | `rsync` | it mirrors the folder |

macOS and Linux natively; on Windows use WSL or Git Bash. Check what you have — this
reports and never blocks:

```bash
bash ~/.claude/skills/prd-pro-max/assets/workspace.sh --check
```

It prints the version in its header. Every runner also takes `--version`, and
`CHANGELOG.md` records what each release changed — including a standing list of known gaps,
so you can tell "not built yet" from "broken".

## Your first PRD

1. **`cd` into the repo** the PRD is about, and say what you want:
   *"Write a PRD for \<feature\>"*, or *"improve the description of \<TICKET-KEY\>"*.
2. **Answer one question.** PRD folders land in `<repo-root>/prds/`. Decide once whether
   your repo commits them (they are product docs) or ignores them (they hold research
   notes and screenshots that may quote real data). Either is fine; the preflight tells
   you which way the repo currently sits.
3. **Expect to be challenged.** The skill validates your proposed solution against the
   code *before* drafting, and stops to tell you if it is wrong or incomplete. That gate
   is the point — a polished PRD for the wrong solution is the failure it exists to prevent.
4. **Read the draft** at `prds/<KEY>-<slug>/PRD.md`. No code in it, by design: behaviour
   and outcomes only.
5. **If it touches the UI**, say yes to the journey prototype. You get a clickable offline
   `journey.html` walking the real flow from the app's home page, plus paired
   current-vs-proposed screenshots embedded in the PRD.
6. **When you are happy**, ask it to push. Nothing reaches the tracker until you do.

## Publishing, once per machine

```bash
python3 ~/.claude/skills/prd-pro-max/assets/jira-push.py --check-credentials
```

It looks in your environment (all the usual variable names), `~/.config/prd-pro-max/credentials`,
`~/.netrc`, and any agent/MCP config that already holds a Jira token — and prints where each
value came from. If nothing is found, run `--save-credentials` in a terminal; it prompts and
does not echo the token. Never paste an API token into a chat.

## Second PRD in the same repo

Per-repo knowledge is written once to `<repo-root>/.prd-pro-max/`:

```
.prd-pro-max/config.json            draftsDir · register · devices   ← the shared settings
.prd-pro-max/stack.md               which app, bundler, design system, import depth
.prd-pro-max/journey-build.sh       how this repo builds a prototype
.prd-pro-max/journey.contract.mjs   selector overrides, if the app needs them
```

```json
{ "draftsDir": "prds",
  "register": "C", "registerNote": "consumer wallet user, daily, mobile-first",
  "devices": ["mobile", "desktop"] }
```

`register` is the one worth setting: it decides whether the journey is QA'd and screenshotted
on a phone (with touch and real pixel ratio) or on a wide desktop. Without it, everything is
judged as desktop.

Commit that directory. The next PRD — and the next person — inherits it instead of
re-deriving it.

## What the QA gate means

`qa-journey.mjs` exits **0** clean, **1** on a real failure, **3** when the journey simply
has not been written yet. A red `TODO(journey)` on a fresh prototype is expected: the
template ships failing so a prototype cannot be called done with an unwalked flow.

## Where things are

| | |
|---|---|
| `SKILL.md` | the workflow the agent follows |
| `QUICKSTART.md` | this file |
| `prd-template.md` | the PRD section skeleton |
| `ux-craft.md` | how the proposed UI gets designed (start at §0 — the product register) |
| `journey-prototype.md` | discovering the repo's stack and building the prototype |
| `CHANGELOG.md` | what changed per version, and what is knowingly still missing |
| `assets/` | the scripts; none of them need installing |
