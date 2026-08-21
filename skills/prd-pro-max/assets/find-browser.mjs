/**
 * find-browser.mjs — locate a Chromium-family browser on any platform, and pick safe
 * launch flags. Shared by qa-journey.mjs and shoot-journey.mjs so they can never
 * disagree about which browser ran.
 *
 * Order: CHROME_PATH → PUPPETEER_EXECUTABLE_PATH → anything on PATH → the usual install
 * locations for this platform → a browser puppeteer downloaded into its own cache.
 *
 * Never point any of this at the user's real profile: the runners launch with a
 * throwaway profile and close the browser in a `finally`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';

const PATH_NAMES = [
  'google-chrome-stable', 'google-chrome', 'chromium-browser', 'chromium',
  'microsoft-edge-stable', 'microsoft-edge', 'brave-browser', 'chrome'
];

const BY_PLATFORM = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    join(homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
  ],
  linux: [
    '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser', '/usr/bin/chromium',
    '/usr/bin/microsoft-edge-stable', '/usr/bin/microsoft-edge',
    '/snap/bin/chromium', '/snap/bin/google-chrome-stable',
    '/var/lib/flatpak/exports/bin/org.chromium.Chromium',
    '/opt/google/chrome/chrome'
  ],
  win32: [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    join(homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
    join(homedir(), 'AppData\\Local\\Chromium\\Application\\chrome.exe')
  ]
};

/** Anything puppeteer downloaded for itself, if a host project ever ran its installer. */
function puppeteerCache() {
  const roots = [
    process.env.PUPPETEER_CACHE_DIR,
    join(homedir(), '.cache/puppeteer'),
    join(homedir(), 'Library/Caches/puppeteer'),
    join(homedir(), 'AppData\\Local\\puppeteer')
  ].filter(Boolean);
  const rel = {
    darwin: ['chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
             'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'],
    linux: ['chrome-linux64/chrome'],
    win32: ['chrome-win64\\chrome.exe']
  }[platform()] ?? [];
  const out = [];
  for (const root of roots) {
    const dir = join(root, 'chrome');
    if (!existsSync(dir)) continue;
    for (const build of readdirSync(dir)) for (const r of rel) out.push(join(dir, build, r));
  }
  return out;
}

function onPath() {
  const finder = platform() === 'win32' ? 'where' : 'which';
  const out = [];
  for (const n of PATH_NAMES) {
    try {
      const p = execFileSync(finder, [n], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split(/\r?\n/)[0].trim();
      if (p && existsSync(p)) out.push(p);
    } catch { /* not on PATH */ }
  }
  return out;
}

/** Absolute path to a usable browser, or null. */
export function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    ...onPath(),
    ...(BY_PLATFORM[platform()] ?? []),
    ...puppeteerCache()
  ].filter(Boolean);
  return candidates.find(existsSync) ?? null;
}

export const NOT_FOUND =
  'No Chrome/Chromium/Edge found.\n' +
  '  Install one, or point the runners at an existing binary:  export CHROME_PATH=/path/to/chrome\n' +
  `  Looked on PATH (${PATH_NAMES.slice(0, 4).join(', ')}…), in the standard ${platform()} locations, and in puppeteer's cache.`;

/**
 * `--no-sandbox` is a real security downgrade, so it is only added where Chrome cannot
 * start without it: as root, or inside a container/CI sandbox. On a normal workstation
 * the sandbox stays on.
 */
export function launchArgs() {
  const rootish = typeof process.getuid === 'function' && process.getuid() === 0;
  const containerish = existsSync('/.dockerenv') || Boolean(process.env.CI) || Boolean(process.env.CONTAINER);
  return rootish || containerish ? ['--no-sandbox', '--disable-dev-shm-usage'] : [];
}
