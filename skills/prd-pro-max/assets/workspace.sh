#!/usr/bin/env bash
# workspace.sh — resolve where prd-pro-max works in THIS repo, and preflight the tools.
#
# Run this FIRST, from anywhere inside the target repo. Nothing else in this skill
# hardcodes a path: every other script and every doc refers to what this prints.
#
#   eval "$(bash "$PRD_PRO_MAX_DIR/assets/workspace.sh")"   # PRD_PRO_MAX_DIR: SKILL.md § Find this skill's folder
#   bash workspace.sh --json      # same values as JSON
#   bash workspace.sh --check     # preflight only, exit 1 if a hard tool is missing
#
# Prints (KEY=value, eval-safe; warnings and the preflight go to stderr):
#   PRD_WORKSPACE   repo root (git toplevel, else the cwd)
#   PRD_REPO        repo folder name — namespaces the archive so two repos can share a slug
#   PRD_DRAFTS      where PRD folders live (<repo-root>/prds)
#   PRD_DRAFTS_IGNORED  yes|no — whether git ignores PRD_DRAFTS (reported, not enforced)
#   PRD_ARCHIVE     durable mirror root for this repo
#   PRD_CHROME      Chrome/Chromium binary for the journey runners ('' if none)
#   PRD_REGISTER    the product register from .prd-pro-max/config.json, if set
#   PRD_SKILL_VERSION  the skill version, from SKILL.md's frontmatter
#
# Override with PRD_DRAFTS_DIR (absolute, or relative to the repo root) and
# PRD_ARCHIVE_ROOT. CHROME_PATH overrides browser discovery.
set -euo pipefail

# The version lives in SKILL.md's frontmatter and is read from there — nothing duplicates it.
SKILL_VERSION="$(sed -n 's/^version:[[:space:]]*\(.*\)$/\1/p' "$(cd "$(dirname "$0")/.." && pwd)/SKILL.md" 2>/dev/null | head -1)"
SKILL_VERSION="${SKILL_VERSION:-0.0.0-unknown}"

MODE=plain
case "${1:-}" in
  --json)  MODE=json ;;
  --check) MODE=check ;;
  '') ;;
  *) echo "usage: workspace.sh [--json|--check]" >&2; exit 2 ;;
esac

# ── 1. workspace root ─────────────────────────────────────────────────────────
if root="$(git rev-parse --show-toplevel 2>/dev/null)" && [[ -n "$root" ]]; then
  in_git=yes
else
  root="$PWD"
  in_git=no
fi

# The archive is namespaced by repo, so the name must be CANONICAL: inside a git worktree
# the toplevel is the worktree directory, which would give every feature branch its own
# archive namespace and hide the others from `prd-archive.sh list`. The common git dir is
# shared by every worktree of the same clone, so derive identity from that. Fall back to
# the origin URL, then to the directory name.
repo=""
if [[ "$in_git" == yes ]]; then
  common="$(git rev-parse --git-common-dir 2>/dev/null || true)"
  if [[ -n "$common" ]]; then
    [[ "$common" == /* ]] || common="$root/$common"
    canon="$(cd "$common/.." 2>/dev/null && pwd || true)"
    [[ -n "$canon" ]] && repo="$(basename "$canon")"
  fi
  if [[ -z "$repo" ]]; then
    origin="$(git config --get remote.origin.url 2>/dev/null || true)"
    [[ -n "$origin" ]] && repo="$(basename "${origin%.git}")"
  fi
  worktree=no
  [[ -n "${canon:-}" && "$canon" != "$root" ]] && worktree=yes
else
  worktree=no
fi
[[ -n "$repo" ]] || repo="$(basename "$root")"

# ── 2. where drafts live ──────────────────────────────────────────────────────
# `<repo-root>/prds` by default: one obvious place per repo, at the root, so anyone
# can find a PRD without knowing this skill. Git visibility is REPORTED rather than
# used to pick the folder — committing PRDs is a legitimate choice, and so is ignoring
# them, but it has to be a decision someone made rather than a side effect.
# Precedence: the env override, then the repo's own committed choice, then the default.
# The repo-level setting matters: with only an env var, two people on the same repo draft
# into different folders and neither knows.
cfg_file="$root/.prd-pro-max/config.json"
cfg_drafts=""
if [[ -f "$cfg_file" ]]; then
  # A flat key from a small JSON file, without requiring a JSON parser to exist.
  cfg_drafts="$(sed -n 's/.*"draftsDir"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$cfg_file" | head -1)"
  cfg_register="$(sed -n 's/.*"register"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$cfg_file" | head -1)"
fi

if [[ -n "${PRD_DRAFTS_DIR:-}" ]]; then
  drafts="$PRD_DRAFTS_DIR"
  [[ "$drafts" == /* ]] || drafts="$root/$drafts"
  reason="PRD_DRAFTS_DIR override"
elif [[ -n "$cfg_drafts" ]]; then
  drafts="$cfg_drafts"
  [[ "$drafts" == /* ]] || drafts="$root/$drafts"
  reason=".prd-pro-max/config.json"
else
  drafts="$root/prds"
  reason="<repo-root>/prds"
fi

if [[ "$in_git" == yes ]] && git -C "$root" check-ignore -q "$drafts" 2>/dev/null; then
  drafts_ignored=yes
else
  drafts_ignored=no
fi

# ── 3. durable archive, namespaced per repo ───────────────────────────────────
archive="${PRD_ARCHIVE_ROOT:-$HOME/.claude/prd-pro-max-archive}/$repo"

# ── 4. browser for the journey runners ────────────────────────────────────────
# find-browser.mjs is the authority (it also searches PATH, puppeteer's cache and the
# Windows locations). Ask it when node is available; fall back to a short list if not.
chrome=
if command -v node >/dev/null; then
  chrome="$(node --input-type=module -e \
    "import {findBrowser} from '$(cd "$(dirname "$0")" && pwd)/find-browser.mjs'; process.stdout.write(findBrowser() ?? '')" \
    2>/dev/null || true)"
fi
if [[ -z "$chrome" ]]; then
  for c in "${CHROME_PATH:-}" \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Chromium.app/Contents/MacOS/Chromium" \
    /usr/bin/google-chrome /usr/bin/chromium /snap/bin/chromium; do
    [[ -n "$c" && -x "$c" ]] && { chrome="$c"; break; }
  done
fi

# ── 5. preflight ──────────────────────────────────────────────────────────────
# NOTHING here blocks. Publishing needs python3, journeys need node and a browser, and a
# PRD that does neither needs neither — so the preflight reports what is present, names
# the install command for what is not, and lets the run proceed. A tool you do not use
# should not stop you writing a document.
missing_for=()
note() { printf '  %s %s\n' "$1" "$2" >&2; }
pkg_hint() {
  case "$(uname -s)" in
    Darwin) printf 'brew install %s' "$1" ;;
    Linux)  printf 'apt install %s   (or your distro'"'"'s equivalent)' "$1" ;;
    *)      printf 'install %s' "$1" ;;
  esac
}
{
  printf '\nprd-pro-max %s preflight%s\n' "$SKILL_VERSION" "$([[ "${worktree:-no}" == yes ]] && echo '  (git worktree)')" >&2
  note "$([[ "$in_git" == yes ]] && echo ✓ || echo i)" "workspace: $root$([[ "$in_git" == no ]] && echo '  (not a git repo — using the cwd)')"
  [[ "${worktree:-no}" == yes ]] && note i "repo:      $repo  (canonical — shared with this clone's other worktrees)"
  note ✓ "drafts:    $drafts  ($reason)"
  if [[ -f "$cfg_file" ]]; then
    note ✓ "config:    .prd-pro-max/config.json${cfg_register:+  · register ${cfg_register}}"
  else
    note i "config:    no .prd-pro-max/config.json — the repo has no shared settings yet"
  fi
  note "$([[ "$drafts_ignored" == yes ]] && echo ✓ || echo i)" "git:       PRD folders are $([[ "$drafts_ignored" == yes ]] && echo 'git-ignored' || echo 'VISIBLE to git — they will show up in git status')"

  case "$(uname -s)" in
    Darwin|Linux) note ✓ "platform:  $(uname -s) — bash and the shell helpers work natively" ;;
    *) note i "platform:  $(uname -s) — the .sh helpers need WSL or Git Bash on Windows" ;;
  esac

  # journeys (optional: only for a PRD that changes the UI)
  if command -v node >/dev/null; then
    v="$(node --version)"; maj="${v#v}"; maj="${maj%%.*}"
    if (( maj >= 22 )); then note ✓ "node:      $v"
    else note i "node:      $v — journey prototypes need 22+ (the runners drive Chrome over the built-in WebSocket)"; missing_for+=("journey prototypes: upgrade node to 22+"); fi
  else
    note i "node:      not installed — only needed for journey prototypes"; missing_for+=("journey prototypes: $(pkg_hint node)")
  fi
  if [[ -n "$chrome" ]]; then note ✓ "browser:   $chrome"
  else note i "browser:   none found — only needed for journey QA/screenshots"; missing_for+=("journey QA/screenshots: install Chrome, Chromium or Edge (or set CHROME_PATH)"); fi

  # publishing (optional: only when pushing to a ticket)
  if command -v python3 >/dev/null; then note ✓ "python3:   $(python3 --version 2>&1)"
  else note i "python3:   not installed — only needed to publish to Jira"; missing_for+=("publishing to Jira: $(pkg_hint python3)"); fi

  # archiving (optional)
  if command -v rsync >/dev/null; then note ✓ "rsync:     present"
  else note i "rsync:     not installed — only needed to archive a PRD folder"; missing_for+=("archiving: $(pkg_hint rsync)"); fi

  note ✓ "installs:  none — this skill vendors no dependencies"

  if (( ${#missing_for[@]} )); then
    printf '\n  Optional, install before you need them:\n' >&2
    for m in "${missing_for[@]}"; do printf '    · %s\n' "$m" >&2; done
    printf '  Drafting a PRD needs none of these. They gate the journey prototype and the push.\n' >&2
  fi

  if [[ "$drafts_ignored" != yes ]]; then
    rel="${drafts#"$root"/}"
    printf '\n  A PRD folder holds research notes, prototype sources and screenshots that can\n' >&2
    printf '  quote real customer data. Decide once, per repo, which you want:\n' >&2
    printf '    commit them   — they are product docs; review them like any other file\n' >&2
    printf '    ignore them   — add "%s/" to .gitignore (they still survive in the archive)\n' "$rel" >&2
  fi
  printf '\n' >&2
} || true

# --check is a REPORT. It exits 0 even with things missing, because every dependency
# here is optional and gates only one feature. Read the list; install what you need.
[[ "$MODE" == check ]] && exit 0

case "$MODE" in
  json)
    esc() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
    printf '{\n  "workspace": "%s",\n  "repo": "%s",\n  "drafts": "%s",\n  "draftsIgnored": "%s",\n  "archive": "%s",\n  "chrome": "%s",\n  "worktree": "%s",\n  "skillVersion": "%s"\n}\n' \
      "$(esc "$root")" "$(esc "$repo")" "$(esc "$drafts")" "$drafts_ignored" "$(esc "$archive")" "$(esc "$chrome")" "${worktree:-no}" "$SKILL_VERSION"
    ;;
  *)
    printf 'PRD_WORKSPACE=%q\n'      "$root"
    printf 'PRD_REPO=%q\n'           "$repo"
    printf 'PRD_DRAFTS=%q\n'         "$drafts"
    printf 'PRD_DRAFTS_IGNORED=%q\n' "$drafts_ignored"
    printf 'PRD_ARCHIVE=%q\n'        "$archive"
    printf 'PRD_CHROME=%q\n'         "$chrome"
    printf 'PRD_WORKTREE=%q\n'       "${worktree:-no}"
    printf 'PRD_REGISTER=%q\n'       "${cfg_register:-}"
    printf 'PRD_SKILL_VERSION=%q\n'  "$SKILL_VERSION"
    ;;
esac
