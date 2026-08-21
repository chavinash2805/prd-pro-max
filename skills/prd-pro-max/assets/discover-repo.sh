#!/usr/bin/env bash
# discover-repo.sh — report how THIS repo wants to be navigated, before any research.
#
# prd-pro-max assumes no particular index. Different repos ship different affordances —
# a knowledge graph, a generated wiki, ctags, an ADR folder, or nothing but the source —
# and the repo's own agent-convention file often prescribes an order to use them in. Run
# this first, read what it names, and follow the repo's rules over any generic habit.
#
#   bash discover-repo.sh            # from anywhere inside the repo
#
# Staleness is printed with everything, because a stale index is worse than no index:
# it answers confidently and wrongly. Compare an index's date against the last commit
# before trusting it.
set -uo pipefail

# Byte-oriented matching only. Without this, a single manifest containing bytes that are
# not valid in the ambient locale makes grep abort with "illegal byte sequence" and the
# probe below reports "not found" instead of failing — the design system disappeared from
# the register signals exactly this way.
export LC_ALL=C

root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$root"
B=$'\033[1m'; D=$'\033[2m'; Y=$'\033[33m'; X=$'\033[0m'

age() {  # "<date>  (N days older than HEAD)" — the staleness signal that matters
  local f="$1" ts head_ts
  ts=$(date -r "$f" +%s 2>/dev/null) || return
  printf '%s' "$(date -r "$f" '+%Y-%m-%d')"
  head_ts=$(git log -1 --format=%ct 2>/dev/null) || return
  local d=$(( (head_ts - ts) / 86400 ))
  (( d > 14 )) && printf '%s' "  ${Y}${d}d older than HEAD${X}"
}
show() { printf '  %-46s %s\n' "$1" "$(age "$1")"; }

# Skip vendored trees everywhere.
PRUNE=( -name node_modules -o -name .git -o -name vendor -o -name target -o -name dist -o -name build -o -name .venv -o -name .next -o -name .nx )
# -maxdepth is a GLOBAL option: it must precede the expression or GNU find warns and the
# ordering reads as undefined. Keep it first.
hunt() { find . -maxdepth "$1" \( "${PRUNE[@]}" \) -prune -o -name "$2" -print 2>/dev/null | sed 's|^\./||' | sort; }

printf '\n%srepo:%s %s   %shead:%s %s\n' "$B" "$X" "$root" "$D" "$X" "$(git log -1 --format='%h %ad' --date=short 2>/dev/null || echo 'not a git repo')"

printf '\n%s1. Agent / contributor conventions — READ THESE FIRST, they override generic habits%s\n' "$B" "$X"
found_conv=0
for pat in CLAUDE.md AGENTS.md AGENT.md CONVENTIONS.md CONTRIBUTING.md GEMINI.md .cursorrules .windsurfrules; do
  while read -r f; do [[ -n "$f" ]] && { show "$f"; found_conv=1; }; done < <(hunt 3 "$pat")
done
for f in .github/copilot-instructions.md .cursor/rules AGENTS.toml; do
  [[ -e "$f" ]] && { show "$f"; found_conv=1; }
done
(( found_conv )) || printf '  %snone — no repo-prescribed order; use the default below%s\n' "$D" "$X"

printf '\n%s2. Code indexes — a prebuilt map beats grepping, IF it is fresh%s\n' "$B" "$X"
found_idx=0
for f in graphify-out/graph.json graphify-out/index.html .gitnexus .gitnexus/index.db \
         llms.txt llms-full.txt repomix-output.xml repomix-output.md \
         tags TAGS .tags cscope.out compile_commands.json \
         .serena/project.yml .sourcegraph docs/wiki .wiki; do
  [[ -e "$f" ]] && { show "$f"; found_idx=1; }
done
while read -r f; do [[ -n "$f" ]] && { show "$f"; found_idx=1; }; done < <(hunt 2 '*.graph.json')
(( found_idx )) || printf '  %snone — go straight to parallel Explore subagents, then grep%s\n' "$D" "$X"

printf '\n%s3. Docs entry points — where current behaviour is already written down%s\n' "$B" "$X"
found_doc=0
for f in docs/index.md docs/README.md docs/SUMMARY.md README.md ARCHITECTURE.md \
         docs/architecture docs/adr docs/adrs adr doc/adr docs/decisions \
         mkdocs.yml docusaurus.config.js docusaurus.config.ts; do
  [[ -e "$f" ]] && { show "$f"; found_doc=1; }
done
(( found_doc )) || printf '  %snone%s\n' "$D" "$X"

printf '\n%s4. Topology — which package actually renders the screens the PRD touches%s\n' "$B" "$X"
found_top=0
for f in nx.json pnpm-workspace.yaml lerna.json turbo.json rush.json go.work \
         settings.gradle settings.gradle.kts pom.xml Cargo.toml pyproject.toml; do
  [[ -e "$f" ]] && { show "$f"; found_top=1; }
done
if [[ -f package.json ]]; then
  ws="$(python3 -c 'import json;d=json.load(open("package.json"));w=d.get("workspaces");print(" ".join(w.get("packages",w) if isinstance(w,dict) else w) if w else "")' 2>/dev/null)"
  [[ -n "$ws" ]] && { printf '  %-46s %s\n' "package.json workspaces" "$ws"; found_top=1; }
fi
(( found_top )) || printf '  %ssingle package%s\n' "$D" "$X"

printf '\n%s5. Product register signals — WHO the UI is for. Read this before designing a screen.%s\n' "$B" "$X"
# Cheap signals only: manifests, config files and directory names. Never source code — the
# register is a product fact, and reading implementation to find it is both slow and the
# wrong evidence. Code reading comes later, to validate behaviour.
sig() { printf '  %-22s %s\n' "$1" "$2"; }

# Every manifest in the tree, not just the root one: in a nested monorepo the app that
# declares the design system is several levels down, and a root-only scan sees nothing.
manifests=''
while IFS= read -r f; do
  [[ -n "$f" && -f "$f" ]] && manifests+=$(cat "$f" 2>/dev/null)$'\n'
done < <( { hunt 6 'package.json'; hunt 4 'pubspec.yaml'; hunt 4 'requirements*.txt'; hunt 4 'composer.json'; } )

# grep -q inside a pipefail pipeline is a false-negative trap (SIGPIPE on the producer),
# so every probe below counts into a variable and never gates on a pipeline's status.
has() { [[ "$(printf '%s' "$manifests" | grep -cF "\"$1\"" || true)" != 0 ]]; }
# First existing path from a list, searched at depth rather than only at the root.
anypath() {
  local pat hits
  for pat in "$@"; do
    hits="$(hunt 5 "$pat" | head -1)"
    [[ -n "$hits" ]] && { printf '%s' "$hits"; return 0; }
  done
  return 1
}
tracked() {  # count tracked paths matching a pattern, SIGPIPE-safe
  local n
  n="$(git ls-files 2>/dev/null | grep -icE "$1" || true)"
  printf '%s' "${n:-0}"
}

# Non-JS stacks. A server-rendered internal tool is a large share of what any firm runs,
# and a JS-only probe reports "web (no marker)" for all of them — which then mis-picks the
# register. Detected from build files and template directories, still no source reading.
server=()
srcfiles=''
while IFS= read -r f; do [[ -n "$f" && -f "$f" ]] && srcfiles+=$(cat "$f" 2>/dev/null)$'\n'; done \
  < <( { hunt 4 'pom.xml'; hunt 4 'build.gradle'; hunt 4 'build.gradle.kts'; hunt 4 'Gemfile'; hunt 4 '*.csproj'; hunt 4 'composer.json'; } )
srv() { [[ "$(printf '%s' "$srcfiles" | grep -ic "$1" || true)" != 0 ]]; }
srv thymeleaf   && server+=("java/thymeleaf")
srv freemarker  && server+=("java/freemarker")
srv 'spring-boot-starter-web' && ! srv thymeleaf && ! srv freemarker && server+=("java/spring-mvc")
[[ -n "$(anypath '*.jsp' || true)" ]] && server+=("java/jsp")
srv 'rails'     && server+=("rails")
[[ -n "$(anypath 'manage.py' || true)" ]] && server+=("django")
srv 'laravel/framework' && server+=("laravel/blade")
[[ -n "$(anypath '*.cshtml' || true)" ]] && server+=("asp.net/razor")
[[ -n "$(anypath '*.html.heex' '*.eex' || true)" ]] && server+=("phoenix")
(( ${#server[@]} )) && sig "server-rendered" "${server[*]} — the UI is templates, not a JS app: replicate the real markup (journey-build-template.sh strategy E)"

plat=()
has react-native && plat+=(react-native); has expo && plat+=(expo)
[[ -n "$(anypath pubspec.yaml || true)" ]] && plat+=(flutter)
[[ -d android || -d ios ]] && plat+=(native-dirs)
has electron && plat+=(electron)
for f in next nuxt astro gatsby remix; do has "$f" && plat+=("$f"); done
if (( ${#plat[@]} )); then sig "platform" "${plat[*]}"
elif (( ${#server[@]} )); then sig "platform" "server-rendered web"
else sig "platform" "web (no mobile/desktop/SSG marker)"; fi

loc="$(anypath locales i18n messages 'messages*.properties' 'LC_MESSAGES' '*.resx' '*.po' || true)"
if [[ -n "$loc" ]] || has i18next || has next-intl || has react-intl || has vue-i18n || has @formatjs/intl; then
  sig "localisation" "PRESENT${loc:+ ($loc)} — translated copy: length variance and RTL are design constraints"
else
  sig "localisation" "none found — single-locale copy"
fi

for k in ag-grid @tanstack/react-table react-table @mui/x-data-grid handsontable; do
  has "$k" && { sig "data density" "$k — dense operator surfaces likely"; break; }
done
for k in recharts chart.js echarts d3 victory apexcharts; do
  has "$k" && { sig "charts" "$k"; break; }
done

mk="$(anypath sitemap.xml robots.txt || true)"
if [[ -n "$mk" ]] || has contentful || has @sanity/client || has @strapi/strapi || has gray-matter; then
  sig "marketing surface" "SEO/CMS markers${mk:+ ($mk)} — a public acquisition surface may be in scope"
fi

dv="$(anypath docusaurus.config.js docusaurus.config.ts mkdocs.yml openapi.yaml openapi.json swagger.json || true)"
if [[ -n "$dv" ]] || has redoc || has swagger-ui-react; then
  sig "developer-facing" "${dv:-API docs tooling} — copyable examples and reference density matter"
fi

n_auth="$(tracked '(^|/)(login|signin|sign-in|auth|session|oauth|otp)([._/]|$)')"
if (( n_auth > 0 )); then
  sig "auth" "authenticated app ($n_auth path(s)) — a known, trained role, not a first-time visitor"
else
  sig "auth" "no auth surface found — may be public/unauthenticated"
fi

ds="$(printf '%s' "$manifests" | grep -oE '"@[a-zA-Z0-9._-]+/(design-system|ui|ds|components|kit)"' | sort -u | head -4 | tr '\n' ' ' || true)"
[[ -n "$ds" ]] && sig "design system" "$ds— reuse beats invention; name the components you reuse"
sb="$(anypath .storybook || true)"
[[ -n "$sb" ]] && sig "storybook" "$sb — a component catalogue exists; read it before inventing a pattern"

a11y=()
has axe-core && a11y+=(axe-core); has pa11y && a11y+=(pa11y); has eslint-plugin-jsx-a11y && a11y+=(eslint-a11y)
(( ${#a11y[@]} )) && sig "a11y tooling" "${a11y[*]} — there is an existing bar to meet"

scale=()
for k in firebase appsflyer clevertap amplitude mixpanel posthog @segment/analytics-next; do has "$k" && scale+=("$k"); done
(( ${#scale[@]} )) && sig "analytics" "${scale[*]} — consumer-scale instrumentation"

printf '  %sthen read the product description in the files from (1) and (3) — one paragraph is%s\n' "$D" "$X"
printf '  %senough. Pick the register in ux-craft.md §0 from these signals, and record it.%s\n' "$D" "$X"

cat <<TXT

${B}Use, in this order${X}
  1. Whatever the convention files in (1) prescribe — including a query-resolution order,
     a preferred index, or a rule about which docs are authoritative. They win.
  2. The freshest index in (2), to go concept -> files. Confirm each hit in the source:
     an index tells you WHERE, never WHAT the code does today.
  3. Parallel Explore subagents, one per subsystem, asked for user-facing behaviour +
     exact UI labels + file:line — not code dumps.
  4. Glob/Grep last, scoped to the paths (4) says are relevant.

${B}Then, before designing any screen${X}
  Pick the product register from (5) + the product description in (1)/(3), using
  ux-craft.md §0. It sets density, motion, guidance and how much invention is allowed.
  Getting it wrong makes every later design decision confidently wrong.
TXT
