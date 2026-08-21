/**
 * resolve.mjs — where per-repo journey knowledge lives, and how it is found.
 *
 * The stack notes, the build recipe and any selector overrides are REPO facts, not PRD
 * facts: which app renders the screens, which bundler, which design system, the import
 * depth. Storing them in each PRD folder and copying them forward guarantees drift — the
 * second person either re-derives everything or inherits a copy that predates a bundler
 * upgrade. So they live once per repo, and a PRD folder may override.
 *
 *   <repo-root>/.prd-pro-max/journey-build.sh      the repo's build recipe
 *   <repo-root>/.prd-pro-max/stack.md              discovery notes + the product register
 *   <repo-root>/.prd-pro-max/journey.contract.mjs  selector overrides, if any
 *
 * Lookup order for every one of them: the PRD folder first, then the repo config dir.
 * Nothing is required — a repo with no .prd-pro-max/ still works, it just re-discovers.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const CONFIG_DIR = '.prd-pro-max';

/** Nearest ancestor containing .git, else null. */
export function repoRoot(from) {
  let dir = from;
  for (let i = 0; i < 12; i++) {
    if (existsSync(join(dir, '.git'))) return dir;
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return null;
}

/** Directories to search for per-repo config, most specific first. */
export function configDirs(journeyDir) {
  const dirs = [journeyDir];
  const root = repoRoot(journeyDir);
  if (root) dirs.push(join(root, CONFIG_DIR));
  return dirs;
}

/** First existing <dir>/<name>, searching the PRD folder then the repo config dir. */
export function findConfig(name, journeyDir) {
  for (const d of configDirs(journeyDir)) {
    const p = join(d, name);
    if (existsSync(p)) return p;
  }
  return null;
}

const PRUNE = new Set(['node_modules', 'screens', 'qa-artifacts', '.git', CONFIG_DIR, 'dist', 'build']);

/**
 * Every journey at or below `dir`, to a bounded depth. A journey folder is one holding a
 * built journey.html or a build recipe. Depth matters: at org scale people file PRDs under
 * a quarter or a squad (prds/2026-Q3/KEY-slug), and a one-level scan misses all of them.
 */
export function discoverJourneys(dir, maxDepth = 3) {
  const out = [];
  const walk = (d, depth, label) => {
    let entries;
    try { entries = readdirSync(d); } catch { return; }
    // A journey folder is marked by something LOCAL to it. The repo-level build recipe is
    // a build fallback, not a discovery signal: resolving it here made every directory
    // look like a journey the moment a repo had a shared recipe, so the sweep collapsed
    // to the first folder it walked and the real PRDs were never QA'd.
    const isJourney =
      entries.includes('journey.html') ||
      entries.includes('journey-build.sh') ||
      (entries.includes('PRD.md') && entries.some((e) => /^journey\./.test(e)));
    if (isJourney) { out.push({ dir: d, name: label || 'journey' }); return; }
    if (depth >= maxDepth) return;
    for (const child of entries) {
      if (PRUNE.has(child) || child.startsWith('.')) continue;
      let st;
      try { st = statSync(join(d, child)); } catch { continue; }
      if (st.isDirectory()) walk(join(d, child), depth + 1, label ? `${label}__${child}` : child);
    }
  };
  walk(dir, 0, '');
  return out;
}

/**
 * Machine-readable per-repo settings: `<repo-root>/.prd-pro-max/config.json`. Everything in
 * it is optional. It exists so the choices a repo makes once — where PRDs live, which
 * product register its screens serve, which devices a journey is shot on — are shared by
 * everyone in the repo instead of living in one person's environment.
 *
 *   { "draftsDir": "docs/prds",
 *     "register": "B", "registerNote": "merchant finance admin, weekly, desktop",
 *     "devices": ["desktop", "mobile"] }
 */
export function loadRepoConfig(from) {
  const root = repoRoot(from);
  if (!root) return {};
  const f = join(root, CONFIG_DIR, 'config.json');
  if (!existsSync(f)) return {};
  try { return { ...JSON.parse(readFileSync(f, 'utf8')), _source: f }; }
  catch (e) { console.warn(`  ! ignoring ${f}: ${e.message}`); return {}; }
}

/**
 * The host project's axe-core, if it has one — an optional enhancement, never a
 * dependency. Walking up finds the nearest install, which in a monorepo may be a
 * different pin than the app under test, so the caller reports which file ran.
 */
export function findHostAxe(from) {
  if (process.env.AXE_PATH && existsSync(process.env.AXE_PATH)) return process.env.AXE_PATH;
  let dir = from;
  for (let i = 0; i < 12; i++) {
    for (const rel of ['node_modules/axe-core/axe.min.js', 'node_modules/axe-core/axe.js']) {
      const p = join(dir, rel);
      if (existsSync(p)) return p;
    }
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return null;
}
