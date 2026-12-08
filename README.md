# prd-pro-max

A research-grounded PRD writing skill for coding agents. Point it at any repo, describe a
feature, and it validates your proposed solution **against the actual code** before it drafts
a word — then produces a PRD with no code in it, behaviour and outcomes only.

Repo-, product- and tracker-agnostic: it resolves its own paths, discovers how the repo wants
to be navigated, and grounds every claim in the source.

## Install

```bash
npx skills add chavinash2805/prd-pro-max
```

Or without installing:

```bash
npx skills use chavinash2805/prd-pro-max
```

For a specific agent:

```bash
npx skills add chavinash2805/prd-pro-max -a claude-code
```

## Nothing to vendor

No bundled dependencies. It uses what the machine already has:

| For | Needs | Only when |
|---|---|---|
| Writing a PRD | nothing | always |
| A clickable UI prototype + QA | Node 22+, Chrome/Chromium/Edge | the PRD changes a screen |
| Publishing to a ticket | Python 3.9+ | you ask it to push |
| Archiving a PRD folder | `rsync` | it mirrors the folder |

macOS and Linux natively; on Windows use WSL or Git Bash. Check what you have — this reports
and never blocks:

```bash
bash skills/prd-pro-max/assets/workspace.sh --check
```

## What you get

1. **Phases, each ending at your yes.** It frames the problem with you before reading code,
   researches and brings back several options, settles every decision, drafts the
   requirements, then designs the UI — and it challenges the proposed solution against the
   code, stopping if it is wrong or incomplete. Say "fast track" to run it end to end.
2. **A drafted PRD** at `prds/<KEY>-<slug>/PRD.md` inside the repo you ran it in.
3. **For UI changes**, a clickable offline `journey.html` walking the real flow, plus paired
   current-vs-proposed screenshots embedded in the PRD.
4. **Tracker publishing on request only.** Nothing reaches your tracker until you ask.

Read [`skills/prd-pro-max/QUICKSTART.md`](skills/prd-pro-max/QUICKSTART.md) once; the agent
reads `SKILL.md` itself. [`CHANGELOG.md`](skills/prd-pro-max/CHANGELOG.md) records what each
release changed, including a standing list of known gaps — so you can tell "not built yet"
from "broken".

## Credentials

Tracker credentials are never bundled or committed. The publisher looks in your environment,
`~/.config/prd-pro-max/credentials`, `~/.netrc`, and any agent config that already holds a
token, and prints where each value came from:

```bash
python3 skills/prd-pro-max/assets/jira-push.py --check-credentials
```

If nothing is found, run `--save-credentials` in a terminal — it prompts without echoing.
Never paste an API token into a chat.

## License

MIT — see [LICENSE](LICENSE).
