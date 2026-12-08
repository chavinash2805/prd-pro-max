#!/usr/bin/env bash
# prd-archive.sh — mirror a PRD folder outside the repo, because the drafts directory
# is chosen for being git-ignored, which also makes it the directory every cleanup
# script and every impatient `rm -rf` treats as disposable.
#
#   bash prd-archive.sh save    <path-to-prd-folder>   # relative is fine: resolved for you
#   bash prd-archive.sh list
#   bash prd-archive.sh restore <slug>
#
# The archive is namespaced per repo (<archive-root>/<repo>/<slug>), so two repos with the
# same ticket slug cannot overwrite each other. The repo name is CANONICAL — every worktree
# of the same clone shares one archive, rather than each feature branch getting its own. Paths come from workspace.sh — this
# script hardcodes none of them. Override with PRD_ARCHIVE_ROOT / PRD_DRAFTS_DIR.
#
# It is rsync --delete, so re-running is idempotent and cheap. `qa-artifacts/` is
# excluded (one QA run regenerates it).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
# Resolve paths, and fail loudly rather than continuing with an unset destination —
# this script runs rsync --delete, so a silently-empty path is the dangerous case.
if ! resolved="$(bash "$HERE/workspace.sh" 2>/dev/null)" || [[ -z "$resolved" ]]; then
  echo "prd-archive.sh: workspace.sh failed — run it directly to see why" >&2
  exit 1
fi
eval "$resolved"
for v in PRD_DRAFTS PRD_ARCHIVE PRD_REPO; do
  [[ -n "${!v:-}" ]] || { echo "prd-archive.sh: $v did not resolve — aborting before touching anything" >&2; exit 1; }
done

cmd="${1:-}"
case "$cmd" in
  save)
    src="${2:-}"
    [[ -n "$src" ]] || { echo "usage: prd-archive.sh save <path-to-prd-folder>" >&2; exit 2; }
    # A relative path used to resolve to nothing from the wrong cwd, and rsync --delete
    # then emptied the archived copy instead of updating it. Resolve against the drafts
    # dir as well as the cwd, then refuse anything that still is not a PRD folder.
    if [[ "$src" != /* ]]; then
      if [[ -d "$src" ]]; then src="$(cd "$src" && pwd)"
      elif [[ -d "$PRD_DRAFTS/$src" ]]; then src="$PRD_DRAFTS/$src"
      fi
    fi
    if [[ ! -d "$src" ]]; then
      echo "prd-archive.sh: no such folder: $src" >&2
      echo "  (nothing was touched — pass the PRD folder path, or just its slug)" >&2
      exit 1
    fi
    if [[ ! -f "$src/PRD.md" ]]; then
      echo "prd-archive.sh: $src has no PRD.md — refusing to archive it (is this the right folder?)" >&2
      exit 1
    fi
    slug="$(basename "$src")"
    dest="$PRD_ARCHIVE/$slug"
    mkdir -p "$dest"
    rsync -a --delete --exclude 'qa-artifacts' --exclude 'node_modules' "$src/" "$dest/"
    echo "archived $slug → $dest ($(du -sh "$dest" | cut -f1))"
    ;;
  list)
    [[ -d "$PRD_ARCHIVE" ]] || { echo "no archive yet for $PRD_REPO at $PRD_ARCHIVE"; exit 0; }
    echo "$PRD_REPO — $PRD_ARCHIVE"
    for d in "$PRD_ARCHIVE"/*/; do
      [[ -d "$d" ]] || continue
      printf '  %-56s %6s  %s\n' "$(basename "$d")" "$(du -sh "$d" | cut -f1)" \
        "$(date -r "$d" '+%Y-%m-%d %H:%M')"
    done
    ;;
  restore)
    slug="${2:-}"
    [[ -n "$slug" ]] || { echo "usage: prd-archive.sh restore <slug>" >&2; exit 2; }
    src="$PRD_ARCHIVE/$slug"
    [[ -d "$src" ]] || { echo "prd-archive.sh: not in $PRD_REPO's archive: $slug" >&2; exit 1; }
    dest="$PRD_DRAFTS/$slug"
    mkdir -p "$dest"
    rsync -a "$src/" "$dest/"
    echo "restored $slug → $dest"
    echo "  rebuild the prototype before trusting journey.html — the archived copy may predate the last source edit:"
    echo "  node \"$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/qa-journey.mjs\" --dir \"$dest\" --build"
    ;;
  *)
    echo "usage: prd-archive.sh {save <folder>|list|restore <slug>}" >&2
    exit 2
    ;;
esac
