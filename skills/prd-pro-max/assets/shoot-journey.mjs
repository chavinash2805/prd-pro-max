#!/usr/bin/env node
/**
 * shoot-journey.mjs — turn a built journey.html into the current/proposed PNGs that
 * get embedded in PRD.md.
 *
 * The journey prototype is a real, clickable replica of the product, so it is also the
 * only honest source of a "current UI" screenshot that needs no running app, no
 * backends and no login. Render today's UI and the new one from the SAME prototype
 * (the Current/Proposed switch) and shoot both.
 *
 * Drop a `journey.shots.mjs` next to journey.html:
 *
 *   export const shots = [
 *     { name: '01-list-current',  caption: 'Actions list today — no domain column',
 *       variant: 'current',  at: async (page) => { await page.click('[data-journey-nav-item="actions"]'); } },
 *     { name: '02-list-proposed', caption: 'Proposed — domain attributes inline (req 4)',
 *       variant: 'proposed', at: async (page) => { await page.click('[data-journey-nav-item="actions"]'); } }
 *   ];
 *
 * Per shot: `name` (file stem, order it with a numeric prefix), `caption` (the PRD
 * caption), optional `variant` ('current' | 'proposed' — clicks the switch first),
 * optional `option` ('A' | 'B' | 'C' — clicks the layout-option switch first),
 * optional `at(page)` to drive the journey to the state, optional `selector` to crop
 * to one element instead of the full page, optional `device` ('desktop' | 'laptop' |
 * 'tablet' | 'mobile' | 'mobile-small' — defaults to the product register's primary
 * device), optional `viewport: {width,height}` to override it, optional `dark: true`,
 * `rtl: true`, `reducedMotion: true`.
 *
 * Every shot starts from a freshly loaded page, so shots cannot leak state into each
 * other and can be reordered freely.
 *
 * Zero dependencies: drives an already-installed Chrome over the DevTools Protocol
 * (cdp.mjs). Nothing is downloaded or npm-installed.
 *
 * Usage (build first — this does not build):
 *   node shoot-journey.mjs --dir <prd-folder>
 *   ... --only 02-list-proposed     # one shot, or a comma list → also qa-artifacts/round-sheet.png
 *   ... --headful                   # watch it
 *
 * Writes <dir>/screens/<name>.png and <dir>/screens/screens.md (paste-ready Markdown,
 * already relative to PRD.md), plus <dir>/qa-artifacts/contact-sheet.png: every shot,
 * downscaled and captioned, so a visual check is one image instead of one per shot.
 */
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from './cdp.mjs';
import { findBrowser, NOT_FOUND } from './find-browser.mjs';
import { loadContract } from './journey-contract.mjs';
import { VERSION, STAMP } from './version.mjs';
import { devicesFor, device } from './devices.mjs';
import { findConfig, loadRepoConfig } from './resolve.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
if (args.includes('--version')) { console.log(VERSION); process.exit(0); }
const flag = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};
const DIR = resolve(process.cwd(), flag('dir', '.'));
const ONLY = flag('only', null);
const HEADFUL = args.includes('--headful');
const SCREENS = join(DIR, 'screens');

const CHROME = findBrowser();

const die = (m) => { console.error(`\x1b[31m${m}\x1b[0m`); process.exit(2); };

if (!CHROME) die(NOT_FOUND);
if (!existsSync(DIR)) die(`No such folder: ${DIR}`);

const html = join(DIR, 'journey.html');
if (!existsSync(html))
  die(`journey.html missing in ${DIR} — build and QA first:\n  node ${join(HERE, 'qa-journey.mjs')} --dir ${DIR} --build`);

const shotsFile = join(DIR, 'journey.shots.mjs');
if (!existsSync(shotsFile))
  die(`No journey.shots.mjs in ${DIR}. Copy ${join(HERE, 'journey-shots-template.mjs')} and fill it in.`);
const { shots = [] } = await import(pathToFileURL(shotsFile).href);
const onlyList = ONLY ? ONLY.split(',').map((x) => x.trim()) : null;
const todo = onlyList ? shots.filter((s) => onlyList.includes(s.name)) : shots;
if (!todo.length) die(ONLY ? `No shot named ${ONLY}` : 'The shots file exports no shots.');

const contract = await loadContract(DIR, { findConfig, pathToFileURL });
const repoCfg = loadRepoConfig(DIR);
// The default device follows the product register (ux-craft.md §0): a consumer or
// marketing surface is shot on a phone, an operator tool on a wide desktop. A shot may
// override with `device: 'mobile' | 'tablet' | 'desktop'`.
const DEFAULT_DEVICE = devicesFor(repoCfg.register, repoCfg.devices)[0] ?? 'desktop';

await mkdir(SCREENS, { recursive: true });
const browser = await launch({ chromePath: CHROME, headless: !HEADFUL });
const done = [];

// One small image for the whole set, so a visual check costs one read instead of one per
// shot. Rendered as a local HTML page in the same browser: no image library needed.
async function contactSheet(list = shots, file = 'contact-sheet.png') {
  const onDisk = list.filter((s) => existsSync(join(SCREENS, `${s.name}.png`)));
  if (!onDisk.length) return;
  const esc = (t) => String(t ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const cells = onDisk.map((s) => `<figure><img src="${pathToFileURL(join(SCREENS, `${s.name}.png`)).href}">` +
    `<figcaption><b>${esc(s.name)}</b> ${esc(s.caption)}</figcaption></figure>`).join('');
  const dir = join(DIR, 'qa-artifacts');
  await mkdir(dir, { recursive: true });
  const sheetHtml = join(dir, `${file}.html`);
  writeFileSync(sheetHtml, `<!doctype html><meta charset="utf-8"><style>body{margin:12px;font:12px system-ui;background:#fff;` +
    `display:grid;grid-template-columns:1fr 1fr;gap:12px}figure{margin:0}img{width:100%;max-height:900px;` +
    `object-fit:contain;object-position:top;border:1px solid #ccc}</style>${cells}`);
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1240, height: 800 });
    await page.goto(pathToFileURL(sheetHtml).href);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete), { timeout: 10000 }).catch(() => {});
    await page.screenshot({ path: join(dir, file), fullPage: true });
    console.log(`Contact sheet (check this, not each PNG): ${join(dir, file)}`);
  } finally {
    await page.close();
    rmSync(sheetHtml, { force: true });
  }
}

try {
  for (const shot of todo) {
    const page = await browser.newPage();
    try {
      // Device first: pixel ratio, touch and the user agent change what renders, so a
      // "mobile" screenshot taken in a narrow desktop window is not a mobile screenshot.
      const dev = device(shot.device ?? DEFAULT_DEVICE);
      await page.emulate({ ...dev, ...(shot.viewport ?? {}) });
      await page.setMedia({
        colorScheme: shot.dark ? 'dark' : 'light',
        reducedMotion: shot.reducedMotion ? 'reduce' : null
      });
      await page.goto(pathToFileURL(html).href);
      await page.waitForFunction(
        (list) => list.split(',').some((s) => document.querySelector(s.trim())),
        { timeout: 10000 },
        contract.root
      ).catch(() => die(`${shot.name}: nothing matched the mount point (${contract.root}).`));

      if (shot.rtl) await page.setDirection('rtl');

      if (dev.mobile) {
        const ok = await page.evaluate(
          (w) => Boolean(document.querySelector('meta[name="viewport"]')) && window.innerWidth <= w + 1,
          dev.width
        );
        if (!ok)
          die(
            `${shot.name}: device "${dev.name}", but the page has no usable <meta name="viewport">.\n` +
            `Chrome lays it out at 980px, so this would not be a phone screenshot at all.`
          );
      }

      if (shot.dark) {
        // Two routes, in order: the prototype's own toggle hook, else the emulated OS
        // preference already set above. Fail only when NEITHER produces a dark page. The
        // old code required a button whose text said "dark", which no localised or
        // icon-only toggle has.
        const beforeBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        const toggle = await page.$(contract.themeToggle);
        if (toggle) {
          await toggle.click();
          await new Promise((r) => setTimeout(r, 220));
        }
        const afterBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        if (afterBg === beforeBg)
          die(
            `${shot.name}: dark: true, but the page looks identical in dark.\n` +
            `It has no ${contract.themeToggle} control and does not respond to prefers-color-scheme,\n` +
            `so this shot would be a light screenshot labelled dark. Add the toggle hook, support\n` +
            `the media query, or drop \`dark\` from this shot.`
          );
      }

      if (shot.variant) {
        const sel = `[data-journey-variant="${shot.variant}"]`;
        const btn = await page.$(sel);
        if (!btn)
          die(
            `${shot.name}: no ${sel} in the prototype.\n` +
            `A before/after pair needs the Current/Proposed switch — see journey-prototype.md rule 10.`
          );
        await btn.click();
        await new Promise((r) => setTimeout(r, 200));
      }
      if (shot.option) {
        const sel = `[data-journey-option="${shot.option}"]`;
        const btn = await page.$(sel);
        if (!btn)
          die(
            `${shot.name}: no ${sel} in the prototype.\n` +
            `A layout-option shot needs the Option switch — see journey-prototype.md § Layout options.`
          );
        await btn.click();
        await new Promise((r) => setTimeout(r, 200));
      }
      if (shot.at) await shot.at(page, contract);
      await new Promise((r) => setTimeout(r, 300)); // let transitions settle

      const path = join(SCREENS, `${shot.name}.png`);
      const target = shot.selector ? await page.$(shot.selector) : null;
      if (shot.selector && !target) die(`${shot.name}: selector ${shot.selector} not found in this state.`);
      if (target) await target.screenshot({ path });
      else await page.screenshot({ path, fullPage: true });
      done.push(shot);
      console.log(`\x1b[32m✓\x1b[0m ${shot.name}.png${shot.variant ? ` (${shot.variant})` : ''}`);
    } finally {
      await page.close();
    }
  }
  await contactSheet();
  // A review round shoots only the changed screens (--only a,b): give them a sheet of their own.
  if (onlyList) await contactSheet(done, 'round-sheet.png');
} finally {
  await browser.close();
}

// Paste-ready Markdown for PRD.md — paths already relative to the PRD file.
const md = done.map((s) => `**${s.caption}**\n\n![${s.name}](screens/${s.name}.png)`).join('\n\n');
const mdPath = join(SCREENS, 'screens.md');
writeFileSync(mdPath, `${md}\n\n<!-- shot by ${STAMP} -->\n`);
console.log(`\nMarkdown for PRD.md: ${mdPath}`);
