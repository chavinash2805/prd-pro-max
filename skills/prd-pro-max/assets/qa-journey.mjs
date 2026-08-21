#!/usr/bin/env node
/**
 * qa-journey.mjs — browser QA for a PRD journey prototype, in any repo, with no installs.
 *
 * Usage (from anywhere inside the target repo):
 *   node qa-journey.mjs --dir <prd-folder> [--build]
 *   node qa-journey.mjs --dir <drafts-dir> --build      # every journey below it (depth 3)
 * Flags: --build  --headful  --devices desktop,mobile  --widths 1280,768,390  --no-a11y
 *
 * It takes a BUILT journey.html and a selector contract — never a bundler, a design system
 * or a repo layout. `--build` runs `journey-build.sh`, resolved from the PRD folder then
 * `<repo-root>/.prd-pro-max/`, so the recipe is written once per repo (resolve.mjs).
 *
 * Zero dependencies: it drives an already-installed Chrome over the DevTools Protocol
 * (cdp.mjs) and audits accessibility with the host project's axe-core when the repo has
 * one, else a built-in subset (a11y.mjs). Nothing is downloaded or npm-installed.
 *
 * Two layers, by design:
 *   1. the generic battery below — mount · shell contract · console/page/request errors ·
 *      overflow at 3 widths · a11y · a real focus-visible sweep · theme repaint. The FLOOR,
 *      identical in every repo.
 *   2. `journey.qa.mjs` next to the HTML, which asserts that THIS journey walks. It ships
 *      failing on purpose, so an unwalked flow cannot be called done.
 *
 * All checks share ONE page on purpose (a journey is a state machine; reloading between
 * checks hides the bugs that only appear several steps in). Consequence: a check that
 * leaves an overlay open changes what the next one sees. Clean up inside the check.
 *
 * Exit codes: 0 all good · 1 a real failure · 3 the journey is not set up yet (no
 * journey.qa.mjs, or its template placeholder is still in place).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from './cdp.mjs';
import { audit } from './a11y.mjs';
import { findBrowser, NOT_FOUND } from './find-browser.mjs';
import { loadContract } from './journey-contract.mjs';
import { VERSION, STAMP } from './version.mjs';
import { devicesFor, device } from './devices.mjs';
import { discoverJourneys, findConfig, findHostAxe, loadRepoConfig } from './resolve.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
if (args.includes('--version')) { console.log(VERSION); process.exit(0); }
const flag = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};
const DIR = resolvePath(process.cwd(), flag('dir', '.'));
const BUILD = args.includes('--build');
const HEADFUL = args.includes('--headful');
const NO_A11Y = args.includes('--no-a11y');
const WIDTHS_ARG = flag('widths', null);
const DEVICES_ARG = flag('devices', null);

const C = { g: '\x1b[32m', r: '\x1b[31m', y: '\x1b[33m', d: '\x1b[2m', b: '\x1b[1m', x: '\x1b[0m' };
const die = (m, code = 2) => { console.error(`${C.r}${m}${C.x}`); process.exit(code); };

const CHROME = findBrowser();
if (!CHROME) die(NOT_FOUND);
if (!existsSync(DIR)) die(`No such folder: ${DIR}`);

const journeys = discoverJourneys(DIR);
if (!journeys.length)
  die(
    `No journey found in ${DIR} or below it (depth 3).\n` +
    `Expected journey.html (built) or journey-build.sh (buildable) in a PRD folder.\n` +
    `See journey-prototype.md — "Build it with the repo's own toolchain".`
  );

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** First comma-separated part of a contract selector that matches something. */
async function pick(page, list) {
  for (const s of String(list).split(',').map((x) => x.trim()).filter(Boolean)) {
    if (await page.$(s)) return s;
  }
  return null;
}

async function runJourney({ dir, name }) {
  const html = join(dir, 'journey.html');
  if (BUILD) {
    const build = findConfig('journey-build.sh', dir);
    if (!build)
      die(
        `--build needs journey-build.sh, in ${dir} or <repo-root>/.prd-pro-max/.\n` +
        `That script is how THIS repo compiles the prototype — write it once during stack\n` +
        `discovery (journey-prototype.md), starting from assets/journey-build-template.sh.`
      );
    console.log(`${C.d}Building ${name} (${build})…${C.x}`);
    try {
      // The journey folder is passed as $1 AND as the cwd: a recipe shared from
      // <repo-root>/.prd-pro-max/ must act on the PRD folder, not on its own directory.
      execFileSync('bash', [build, dir], { cwd: dir, stdio: ['ignore', 'inherit', 'inherit'] });
    } catch {
      die(`journey-build.sh failed in ${dir} — fix the build before QA.`);
    }
  }
  if (!existsSync(html)) die(`${html} missing — run with --build, or build it manually.`);

  // A journey is opened from a ticket attachment, with no server and often no network. A
  // build that emits an external stylesheet or module script produces a page that renders
  // BLANK from file:// — the most common way a vite-based build fails here, and one the
  // reader would otherwise discover instead of the reviewer.
  const rawHtml = readFileSync(html, 'utf8');
  const external = [...rawHtml.matchAll(/<(?:script|link)[^>]*?(?:src|href)\s*=\s*["']([^"']+)["']/gi)]
    .map((m) => m[1])
    .filter((u) => !/^(data:|#|about:)/i.test(u) && !/^https:\/\/fonts\.(googleapis|gstatic)\.com/i.test(u));
  if (external.length)
    die(
      `${html} is not self-contained — it references:\n  ` + external.slice(0, 6).join('\n  ') +
      `\nOpened offline from an attachment these fail, and an external module script leaves the\n` +
      `page blank. Inline the CSS/JS in journey-build.sh (bundle to IIFE, not ESM).`
    );

  const contract = await loadContract(dir, { findConfig, pathToFileURL });
  const repoCfg = loadRepoConfig(dir);
  // Which devices this journey is judged on: --devices wins, then the repo's config, then
  // the product register (ux-craft.md §0) — a consumer surface is judged on a phone.
  const deviceNames = DEVICES_ARG
    ? DEVICES_ARG.split(',').map((x) => x.trim())
    : devicesFor(repoCfg.register, repoCfg.devices);
  const devices = deviceNames.map(device);
  const primary = devices[0];
  const artifacts = join(dir, 'qa-artifacts');
  mkdirSync(artifacts, { recursive: true });

  const results = [];
  const browser = await launch({ chromePath: CHROME, headless: !HEADFUL, windowSize: `${primary.width},${primary.height}` });
  try {
    const page = await browser.newPage();
    await page.emulate(primary);
    await page.goto(pathToFileURL(html).href);

    const rootSel = await pick(page, contract.root);
    if (!rootSel) die(`Nothing matched the mount point (${contract.root}) in ${html} — did the build produce a blank page?`);
    await sleep(300);

    // 1 ── it mounted
    const rootKids = await page.$eval(rootSel, (el) => el.children.length);
    results.push({ name: `app mounts (${rootSel} has children)`, pass: rootKids > 0, detail: `${rootKids} root children` });

    // 2 ── the shell contract is satisfied. The runners and every per-journey check depend
    //      on these hooks, so a missing one is reported here rather than as a confusing
    //      failure three checks later.
    const found = {};
    for (const k of ['nav', 'navItem', 'main']) found[k] = await pick(page, contract[k]);
    const missing = Object.entries(found).filter(([, v]) => !v).map(([k]) => k);
    results.push({
      name: 'shell contract (nav · nav items · main region)',
      pass: missing.length === 0,
      detail: missing.length
        ? `no match for: ${missing.join(', ')} — add the data-journey-* hooks (journey-contract.mjs)`
        : `${found.nav} · ${found.navItem} · ${found.main}${contract._source === 'defaults' ? '' : `  [${contract._source}]`}`
    });

    // 3 ── no horizontal overflow on any device the register is judged on. Real emulation,
    //      not a narrow desktop window: pixel ratio, touch and the user agent all change
    //      what renders, so a 390px desktop window proves nothing about a phone.
    const extraWidths = WIDTHS_ARG ? WIDTHS_ARG.split(',').map(Number) : [];
    const overflow = [];
    let noViewportMeta = false;
    for (const d of devices) {
      await page.emulate(d);
      await sleep(220);
      if (d.mobile) {
        // Without <meta name="viewport"> a mobile emulation lays out at 980px and every
        // mobile screenshot silently becomes meaningless.
        const layout = await page.evaluate(() => ({
          inner: window.innerWidth,
          meta: Boolean(document.querySelector('meta[name="viewport"]'))
        }));
        if (!layout.meta || layout.inner > d.width + 1) noViewportMeta = true;
      }
      if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1))
        overflow.push(d.name);
    }
    for (const w of extraWidths) {
      await page.setViewport({ width: w, height: 900 });
      await sleep(180);
      if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1))
        overflow.push(`${w}px`);
    }
    results.push({
      name: 'responsive: no horizontal overflow',
      pass: overflow.length === 0,
      detail: overflow.length
        ? `overflows on ${overflow.join(', ')}`
        : `clean on ${devices.map((d) => `${d.name} ${d.width}×${d.height}@${d.deviceScaleFactor}x`).join(', ')}` +
          (extraWidths.length ? ` + ${extraWidths.join('/')}px` : '')
    });

    if (devices.some((d) => d.mobile)) {
      results.push({
        name: 'mobile: the page declares a viewport',
        pass: !noViewportMeta,
        detail: noViewportMeta
          ? 'no <meta name="viewport"> (or it is ignored) — mobile emulation lays out at 980px, so any phone screenshot is meaningless'
          : 'width=device-width honoured'
      });

      // Touch targets, on the device the register actually cares about.
      await page.emulate(devices.find((d) => d.mobile));
      await sleep(200);
      const small = await page.evaluate((chrome) => {
        const out = [];
        for (const el of document.querySelectorAll('a[href], button, input, select, [role="button"], [tabindex]:not([tabindex="-1"])')) {
          if (el.closest(chrome) || el.offsetParent === null) continue;
          const r = el.getBoundingClientRect();
          if (r.width && r.height && (r.width < 44 || r.height < 44))
            out.push(`${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 18)} ${Math.round(r.width)}×${Math.round(r.height)}`);
        }
        return out;
      }, contract.chrome);
      results.push({
        name: 'mobile: touch targets ≥44px',
        pass: small.length === 0,
        detail: small.length ? `${small.length} too small: ${small.slice(0, 3).join(', ')}` : 'all ≥44px'
      });
    }

    await page.emulate(primary);
    await sleep(200);

    // 4 ── a11y, scoped to the product rather than the walkthrough furniture. The nav and
    //      topbar replicate the existing app: auditing them reports the app's own defects
    //      as if this PRD introduced them.
    if (NO_A11Y) {
      results.push({ name: 'a11y audit (light)', pass: null, detail: 'skipped (--no-a11y)' });
    } else {
      const include = [contract.main, contract.overlay]
        .flatMap((l) => String(l).split(',').map((x) => x.trim())).filter(Boolean);
      const axePath = findHostAxe(dir);
      const { engine, violations, notes } = await audit(page, {
        include, exclude: String(contract.chrome).split(',').map((x) => x.trim()), axePath
      });
      results.push({
        name: `a11y audit — ${engine}`,
        pass: violations.length === 0,
        detail: violations.length
          ? violations.slice(0, 4).join(', ')
          : `no violations${notes?.length ? ` · ${notes.join('; ')}` : ''}`
      });
    }

    // 5 ── every tab stop shows a focus indicator (annotation chrome excluded)
    const focus = await page.evaluate((chrome) => {
      const stops = Array.from(
        document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')
      ).filter((el) => !el.closest(chrome) && !el.disabled && el.offsetParent !== null);
      let checked = 0;
      const bad = [];
      for (const el of stops.slice(0, 40)) {
        el.focus();
        const cs = getComputedStyle(el);
        const visible =
          (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ||
          cs.boxShadow !== 'none' ||
          cs.borderColor !== getComputedStyle(document.body).borderColor;
        checked++;
        if (!visible) bad.push(el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 20) || el.tagName);
      }
      return { checked, bad };
    }, contract.chrome);
    results.push({
      name: 'focus-visible: every tab stop shows an indicator',
      pass: focus.bad.length === 0,
      detail: focus.bad.length ? `no indicator: ${focus.bad.slice(0, 4).join(', ')}` : `${focus.checked} tab stop(s), all show a focus indicator`
    });

    // 6 ── the journey's own checks — does this flow actually walk?
    const perJourney = join(dir, 'journey.qa.mjs');
    if (!existsSync(perJourney)) {
      results.push({
        name: 'journey walk checks (journey.qa.mjs)',
        pass: false,
        detail: 'NOT SET UP YET — copy assets/journey-qa-template.mjs here and write the happy-path check'
      });
    } else {
      const mod = await import(pathToFileURL(perJourney).href + `?t=${Date.now()}`);
      const list = mod.checks ?? [];
      if (!list.length) results.push({ name: 'journey walk checks', pass: false, detail: 'journey.qa.mjs exports no checks' });
      for (const [i, check] of list.entries()) {
        try {
          const r = await check(page, contract);
          // An explicit `null` means "genuinely not applicable". Returning NOTHING is a
          // check that forgot to report — which used to vanish and read as a pass.
          if (r === null) results.push({ name: `walk check ${i + 1}`, pass: null, detail: 'n/a for this journey' });
          else if (!r || typeof r.pass === 'undefined')
            results.push({ name: `walk check ${i + 1}`, pass: false, detail: 'returned no verdict — every check must return { name, pass, detail } (or null for n/a)' });
          else results.push(r);
        } catch (e) {
          results.push({ name: `walk check ${i + 1}`, pass: false, detail: `threw: ${e.message}` });
        }
      }
    }

    // 7 ── dark mode repaints. Two routes, in order: the contract's toggle hook, else the
    //      emulated OS preference. The old code matched a button whose text said
    //      "theme/dark/light", which only ever worked for an English, text-labelled
    //      control — an icon-only or localised toggle reported "no toggle" and passed.
    const bgNow = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const toggleSel = await pick(page, contract.themeToggle);
    const before = await bgNow();
    if (toggleSel) {
      await page.click(toggleSel);
      await sleep(250);
      const after = await bgNow();
      results.push({
        name: 'dark mode — toggle',
        pass: after !== before,
        detail: after !== before ? `${before} → ${after}` : `background unchanged (${after}) — the toggle does not repaint`
      });
      await page.click(toggleSel);
      await sleep(180);
    } else {
      await page.setMedia({ colorScheme: 'dark' });
      await sleep(250);
      const after = await bgNow();
      await page.setMedia({ colorScheme: 'light' });
      await sleep(120);
      results.push({
        name: 'dark mode — emulated prefers-color-scheme',
        pass: null,
        detail: after !== before
          ? `responds to the OS preference (${before} → ${after})`
          : 'no toggle and no response to prefers-color-scheme — light only'
      });
    }

    // gallery for the reader
    await page.screenshot({ path: join(artifacts, `${name}.png`), fullPage: true });
    writeFileSync(
      join(artifacts, 'gallery.html'),
      `<!doctype html><meta charset="utf-8"><title>${name} QA</title>` +
        `<body style="font:14px system-ui;margin:24px"><h1>${name}</h1>` +
        `<p style="color:#666">${STAMP}</p>` +
        `<img src="${name}.png" style="max-width:100%;border:1px solid #ddd">` +
        `<pre>${results.map((r) => `${r.pass === null ? '∅' : r.pass ? '✓' : '✗'} ${r.name} — ${r.detail}`).join('\n')}</pre></body>`
    );

    // 8 ── nothing screamed while we did all that
    results.push({
      name: 'no console / page / request errors',
      pass: page.errors.length === 0,
      detail: page.errors.length ? page.errors.slice(0, 4).join(' | ') : 'clean'
    });
  } finally {
    await browser.close();
  }

  console.log(`\n${C.b}▸ ${name}${C.x}`);
  for (const r of results) {
    const mark = r.pass === null ? `${C.y}∅${C.x}` : r.pass ? `${C.g}✓${C.x}` : `${C.r}✗${C.x}`;
    console.log(`  ${mark} ${r.name} ${C.d}— ${r.detail}${C.x}`);
  }
  return { results, artifacts };
}

/**
 * A failure that only means "nobody has written this journey's walk checks yet" is not the
 * same event as a regression, and a second person (or CI) needs to tell them apart. The
 * templates mark themselves: `NOT SET UP YET` in the detail, or a `TODO(journey)` name.
 */
const isSetup = (r) => r.pass === false && (/NOT SET UP YET/.test(r.detail ?? '') || /^TODO\(journey\)/.test(r.name ?? ''));

let passed = 0, real = 0, setup = 0, na = 0, lastArtifacts = '';
for (const j of journeys) {
  const { results, artifacts } = await runJourney(j);
  lastArtifacts = artifacts;
  for (const r of results) {
    if (r.pass === null) na++;
    else if (r.pass) passed++;
    else if (isSetup(r)) setup++;
    else real++;
  }
}
const failed = real + setup;
console.log(
  `\n${C.b}QA summary:${C.x} ${C.g}${passed} passed${C.x}, ` +
    `${failed ? C.r : ''}${failed} failed${failed ? C.x : ''}` +
    `${setup ? ` ${C.d}(${setup} not-set-up-yet)${C.x}` : ''}, ${C.y}${na} n/a${C.x}`
);
console.log(`${C.d}Screenshots + gallery.html: ${lastArtifacts}/${C.x}`);
if (setup && !real)
  console.log(`${C.y}exit 3 — the journey is not written yet, not broken. Fill in journey.qa.mjs.${C.x}`);
process.exit(real ? 1 : setup ? 3 : 0);
