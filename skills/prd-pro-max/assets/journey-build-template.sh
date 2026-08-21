#!/usr/bin/env bash
# journey-build.sh — how THIS repo compiles the journey prototype into one offline
# journey.html. Copy into the PRD folder and fill in during stack discovery.
#
# prd-pro-max deliberately ships no bundler. The prototype must compile against the
# SAME toolchain and design-system versions the real app uses, and only the repo knows
# what those are — a builder shipped with the skill would pin someone else's versions
# and paint a prototype that lies. So: discover, then write this file once per repo and
# reuse it for every PRD (journey-prototype.md, "Build it with the repo's own toolchain").
#
# Contract: the journey folder arrives as $1 (and as the cwd). Produce ./journey.html
# there, and exit non-zero on failure. Do NOT `cd $(dirname $0)` — when this recipe is
# shared from <repo-root>/.prd-pro-max/ that is the config directory, not the PRD folder.
# The HTML must be SELF-CONTAINED (inlined CSS/JS, no external requests) — it is opened
# offline from a ticket attachment.
set -euo pipefail
cd "${1:-$PWD}"

# Filled in by discovery — see journey-stack.md in this folder.
APP="${APP:-<absolute path to the app whose node_modules holds the toolchain>}"
ENTRY="${ENTRY:-journey.tsx}"

# Still holding the template placeholder? Say so plainly — the node_modules guard below
# would otherwise blame a missing install for a recipe that was simply never written.
case "$APP" in
  '<'*'>'|'') cat >&2 <<'MSG'
journey-build.sh: this repo's build recipe has not been filled in yet.

Nothing is broken and no dependency is missing — prd-pro-max ships no bundler on purpose,
so the prototype compiles with the SAME toolchain the real app uses. One-time setup:

  1. Find how this repo builds its UI (a single-file/demo/storybook target, esbuild in the
     app's node_modules, Tailwind or another JIT CSS step, or plain server-rendered templates).
  2. Edit this file: set APP and ENTRY, then uncomment ONE strategy (A-E) and the
     "Assemble the self-contained HTML" block at the tail.
  3. Delete the "not implemented yet" exit at the bottom.

Full walkthrough: journey-prototype.md - "Build it with the repo's own toolchain".
MSG
    exit 1;;
esac

[[ -d "$APP/node_modules" ]] || { echo "journey-build.sh: no node_modules at $APP — install the app's deps first" >&2; exit 1; }
[[ -f "$ENTRY" ]] || { echo "journey-build.sh: no entry $ENTRY" >&2; exit 1; }

# ── Pick ONE of the strategies below and delete the rest ──────────────────────
#
# SELF-CONTAINED IS THE HARD PART. The journey is opened from a ticket attachment, with
# no server and often no network, so EVERY asset must be inlined. Two traps that produce a
# blank page rather than a degraded one:
#   * an EXTERNAL module script — `<script type="module" src="app.js">` — is blocked from
#     file:// and the page renders empty. This is what a plain `vite build` emits, so
#     strategy A almost always needs an inlining step or an IIFE format.
#   * an external stylesheet or font never loads, so the replica silently loses the design
#     system it exists to show.
# qa-journey.mjs refuses a journey.html that references anything external, which catches
# both — but knowing why saves the hour.
#
# A. The repo already builds a single-file bundle (vite build --mode lib, an existing
#    "demo"/"storybook static"/"build:standalone" target). Cheapest and most faithful —
#    prefer it whenever it exists.
#
#      (cd "$APP" && npx vite build --config vite.journey.config.ts)
#      cp "$APP/dist/journey.html" ./journey.html
#
#    A stock vite build is NOT single-file. Either add an inlining plugin
#    (vite-plugin-singlefile), or set `build.rollupOptions.output.format = 'iife'` plus
#    `inlineDynamicImports` and assemble the HTML yourself as in the tail of this script.
#
# B. esbuild from the app's own node_modules. Works for React/Preact/Solid/Vue-tsx.
#    Everything must be inlined, so bundle to a string and write the HTML yourself.
#
#      "$APP/node_modules/.bin/esbuild" "$ENTRY" \
#        --bundle --format=iife --platform=browser --target=chrome110 \
#        --jsx=automatic --minify \
#        --loader:.svg=dataurl --loader:.png=dataurl --loader:.woff2=dataurl \
#        --define:process.env.NODE_ENV='"production"' \
#        --outfile=.journey.build.js --metafile=/dev/null
#
#    If the design system's stylesheet is plain CSS, esbuild bundles it via the entry's
#    `import '...styles.css'` and emits .journey.build.css alongside.
#
# C. The app uses Tailwind (or another JIT utility CSS step). Run it SEPARATELY over the
#    prototype's own source, and read the app's config to get its version's syntax right.
#    Two traps worth knowing before you copy someone else's invocation:
#      * v2/v3 use `purge`/`content` + a config file; v4 is CSS-first (@import "tailwindcss").
#      * Emitting Tailwind's PREFLIGHT can outrank an unlayered design-system stylesheet
#        and repaint every component — making the prototype lie. Check whether the DS
#        stylesheet is layered; if it is not, emit utilities only.
#
# D. No bundler in the repo at all. Author the prototype as plain HTML + CSS in one file
#    and make this script a copy/validate step. Less faithful to the DS, still a real
#    clickable journey.
#
# E. A SERVER-RENDERED UI (Thymeleaf, JSP, ERB, Blade, Razor, Django templates, Phoenix).
#    There is no bundle to build and no component library to import, so the honest replica
#    is hand-authored HTML that reuses the REAL markup:
#      1. Read the actual template for the screen the PRD changes, plus the layout/partial
#         it extends. Copy its element structure, class names and text verbatim —
#         server-side loops become a few literal rows of realistic data.
#      2. Link the app's real stylesheet by INLINING it (read the file from the static/
#         assets directory into a <style> block). Never reference it by URL.
#      3. Resolve i18n keys to the strings a user actually sees, from the message bundle,
#         not from the key names.
#      4. Add the interactivity the journey needs (nav clicks, opening a drawer, submitting
#         a form) as a small inline <script> holding the journey state. The real app does
#         this with a round-trip; the prototype fakes the round-trip, which is fine — the
#         PRD is about what the user sees, not how it is served.
#      5. Add the data-journey-* hooks from journey-contract.mjs, and this script becomes a
#         copy/validate step like strategy D.
#
# ── Assemble the self-contained HTML ─────────────────────────────────────────
# node - <<'NODE'
# import { readFileSync, writeFileSync, existsSync } from 'node:fs';
# const js  = readFileSync('.journey.build.js', 'utf8');
# const css = existsSync('.journey.build.css') ? readFileSync('.journey.build.css', 'utf8') : '';
# const tw  = existsSync('.journey.tw.css')    ? readFileSync('.journey.tw.css', 'utf8')    : '';
# writeFileSync('journey.html',
#   `<!doctype html><html><head><meta charset="utf-8">` +
#   `<meta name="viewport" content="width=device-width,initial-scale=1">` +
#   `<title>Journey prototype</title><style>${css}\n${tw}</style></head>` +
#   `<body><div id="root"></div><script>${js}</script></body></html>`);
# NODE
# rm -f .journey.build.js .journey.build.css .journey.tw.css

echo "journey-build.sh: not implemented yet — fill in the strategy for this repo." >&2
exit 1

# ls -l journey.html
