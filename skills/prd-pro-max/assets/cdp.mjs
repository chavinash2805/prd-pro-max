/**
 * cdp.mjs — a dependency-free browser driver for the journey runners.
 *
 * prd-pro-max installs nothing. There is no `node_modules` in this skill: a vendored
 * dependency tree is a second thing to install, to keep in sync across machines, and to
 * explain to whoever inherits the skill. So the runners speak the Chrome DevTools
 * Protocol directly, over Node's built-in WebSocket and fetch.
 *
 * The surface below is a deliberate subset of puppeteer's `page` API — the part the
 * journey templates use — so a check written against puppeteer keeps working:
 *   goto · setViewport · evaluate · $ · $$ · $eval · $$eval · click · type
 *   keyboard.press · content · screenshot · waitForSelector · waitForFunction · addScriptTag
 * Element handles are (selector, index) pairs re-queried in the page rather than live
 * object ids: no handle lifecycle to leak, and it matches how the checks are written.
 *
 * Clicks are REAL input events dispatched at the element's centre coordinates, not
 * `el.click()`. That difference matters: a synthetic click succeeds on a panel painted
 * behind a drawer, so a popover with the wrong z-index would pass every check.
 *
 * Requires Node >= 22 (global WebSocket). Chrome/Chromium/Edge must already be installed;
 * nothing is downloaded. The browser always runs with a throwaway profile in a temp dir
 * and is killed in a `finally` — never the user's real profile.
 */
import { execFileSync, spawn } from 'node:child_process';
import { launchArgs } from './find-browser.mjs';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (typeof WebSocket === 'undefined') {
  throw new Error(
    `prd-pro-max needs Node 22 or newer (this is ${process.version}) — it drives Chrome over ` +
    `the built-in WebSocket instead of installing puppeteer. Upgrade Node, or run the ` +
    `journey runners on a machine that has 22+.`
  );
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class Conn {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Set();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(`${msg.error.message}${msg.error.data ? ` — ${msg.error.data}` : ''}`)) : resolve(msg.result);
      } else if (msg.method) {
        for (const l of this.listeners) l(msg);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
      setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error(`CDP timeout: ${method}`));
      }, 45000);
    });
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
}

const KEYS = {
  Escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' },
  Tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
  Backspace: { key: 'Backspace', code: 'Backspace', keyCode: 8 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  ' ': { key: ' ', code: 'Space', keyCode: 32, text: ' ' }
};

class ElementHandle {
  constructor(page, selector, index) { this.page = page; this.selector = selector; this.index = index; }
  /** Re-query in the page, then run fn on the element. */
  evaluate(fn, ...args) {
    return this.page._eval(
      `(${fn})(document.querySelectorAll(${JSON.stringify(this.selector)})[${this.index}]` +
      `${args.length ? ',' + args.map((a) => JSON.stringify(a)).join(',') : ''})`
    );
  }
  async boundingBox() {
    return this.evaluate((el) => {
      if (!el) return null;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      return r.width && r.height ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
    });
  }
  /** A real mouse event at the element's centre — hit-tested by the browser. */
  async click() {
    const box = await this.boundingBox();
    if (!box) throw new Error(`not clickable (no box): ${this.selector}[${this.index}]`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await this.page._send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.page._send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.page._send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(30);
  }
  async focus() { await this.evaluate((el) => el?.focus()); }
  async screenshot(opts = {}) { return this.page.screenshot({ ...opts, _handle: this }); }
}

class Page {
  constructor(conn, sessionId) {
    this.conn = conn;
    this.sessionId = sessionId;
    this.errors = [];          // console / exception / failed-request messages
    this.viewport = { width: 1280, height: 900 };
    conn.on((msg) => {
      if (msg.sessionId && msg.sessionId !== sessionId) return;
      const p = msg.params ?? {};
      if (msg.method === 'Runtime.consoleAPICalled' && p.type === 'error')
        this.errors.push(`console: ${(p.args ?? []).map((a) => a.value ?? a.description ?? a.type).join(' ')}`);
      else if (msg.method === 'Runtime.exceptionThrown')
        this.errors.push(`page: ${p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? 'exception'}`);
      else if (msg.method === 'Network.loadingFailed' && !p.canceled)
        this.errors.push(`request failed: ${p.errorText}`);
    });
  }
  _send(method, params) { return this.conn.send(method, params, this.sessionId); }
  async _eval(expression) {
    const r = await this._send('Runtime.evaluate', {
      expression: `(async () => (${expression}))()`,
      awaitPromise: true, returnByValue: true, userGesture: true
    });
    if (r.exceptionDetails)
      throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? 'evaluate failed');
    return r.result?.value;
  }
  async init() {
    for (const d of ['Page', 'Runtime', 'Network', 'Log']) await this._send(`${d}.enable`);
    await this.setViewport(this.viewport);
  }
  async setViewport({ width, height, deviceScaleFactor = 1, mobile = false }) {
    this.viewport = { width, height, deviceScaleFactor, mobile };
    await this._send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile });
  }

  /**
   * A real device, not a narrow desktop window: pixel ratio, touch and the user agent all
   * change what the page renders and how it behaves. `ux-craft.md` §0 asks for mobile-first
   * judgement on consumer and marketing surfaces — this is what makes that judgement real.
   */
  async emulate({ width, height, deviceScaleFactor = 1, mobile = false, hasTouch = false, userAgent = null }) {
    await this.setViewport({ width, height, deviceScaleFactor, mobile });
    await this._send('Emulation.setTouchEmulationEnabled', { enabled: hasTouch, maxTouchPoints: hasTouch ? 5 : 0 })
      .catch(() => {});
    if (userAgent) await this._send('Emulation.setUserAgentOverride', { userAgent }).catch(() => {});
    this.hasTouch = hasTouch;
  }

  /**
   * Emulated media features. `colorScheme` is how a dark screenshot is taken when the
   * prototype has no toggle — the OS-level preference every modern stylesheet honours —
   * which is strictly more general than looking for a button labelled "dark".
   */
  async setMedia({ colorScheme = null, reducedMotion = null } = {}) {
    const features = [];
    if (colorScheme) features.push({ name: 'prefers-color-scheme', value: colorScheme });
    if (reducedMotion) features.push({ name: 'prefers-reduced-motion', value: reducedMotion });
    await this._send('Emulation.setEmulatedMedia', { features }).catch(() => {});
  }

  /** Right-to-left. There is no CDP switch for it: set it on the document, as a locale would. */
  async setDirection(dir) {
    await this._eval(`(document.documentElement.setAttribute('dir', ${JSON.stringify(dir)}), true)`);
  }
  async goto(url, { timeout = 45000 } = {}) {
    const loaded = new Promise((resolve) => {
      const off = this.conn.on((m) => {
        if (m.method === 'Page.loadEventFired' && (!m.sessionId || m.sessionId === this.sessionId)) { off(); resolve(); }
      });
      setTimeout(() => { off(); resolve(); }, timeout);
    });
    await this._send('Page.navigate', { url });
    await loaded;
    await sleep(120);            // let the first paint and any microtask settle
  }
  evaluate(fn, ...args) {
    const body = typeof fn === 'function'
      ? `(${fn})(${args.map((a) => JSON.stringify(a)).join(',')})`
      : String(fn);
    return this._eval(body);
  }
  async $(selector) {
    const n = await this._eval(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    return n > 0 ? new ElementHandle(this, selector, 0) : null;
  }
  async $$(selector) {
    const n = await this._eval(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    return Array.from({ length: n }, (_, i) => new ElementHandle(this, selector, i));
  }
  async $eval(selector, fn, ...args) {
    const found = await this._eval(`!!document.querySelector(${JSON.stringify(selector)})`);
    if (!found) throw new Error(`$eval: no element matches ${selector}`);
    return this._eval(
      `(${fn})(document.querySelector(${JSON.stringify(selector)})` +
      `${args.length ? ',' + args.map((a) => JSON.stringify(a)).join(',') : ''})`
    );
  }
  $$eval(selector, fn, ...args) {
    return this._eval(
      `(${fn})(Array.from(document.querySelectorAll(${JSON.stringify(selector)}))` +
      `${args.length ? ',' + args.map((a) => JSON.stringify(a)).join(',') : ''})`
    );
  }
  async click(selector) {
    const h = await this.$(selector);
    if (!h) throw new Error(`click: no element matches ${selector}`);
    await h.click();
  }
  async type(selector, text) {
    const h = await this.$(selector);
    if (!h) throw new Error(`type: no element matches ${selector}`);
    await h.click();
    await this._send('Input.insertText', { text });
    await sleep(20);
  }
  get keyboard() {
    return {
      press: async (name) => {
        const k = KEYS[name] ?? { key: name, code: name, keyCode: 0 };
        const base = { key: k.key, code: k.code, windowsVirtualKeyCode: k.keyCode, nativeVirtualKeyCode: k.keyCode };
        await this._send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(k.text ? { text: k.text } : {}) });
        await this._send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
        await sleep(30);
      },
      type: async (text) => { await this._send('Input.insertText', { text }); }
    };
  }
  content() { return this._eval('document.documentElement.outerHTML'); }
  async addScriptTag({ path, content }) {
    const src = content ?? readFileSync(path, 'utf8');
    const r = await this._send('Runtime.evaluate', { expression: src, returnByValue: false });
    if (r.exceptionDetails) throw new Error(`addScriptTag failed: ${r.exceptionDetails.text}`);
  }
  async waitForSelector(selector, { timeout = 10000 } = {}) {
    const until = Date.now() + timeout;
    while (Date.now() < until) {
      if (await this._eval(`!!document.querySelector(${JSON.stringify(selector)})`)) return new ElementHandle(this, selector, 0);
      await sleep(80);
    }
    throw new Error(`waitForSelector timed out: ${selector}`);
  }
  async waitForFunction(fn, { timeout = 10000 } = {}, ...args) {
    const until = Date.now() + timeout;
    while (Date.now() < until) {
      if (await this.evaluate(fn, ...args)) return true;
      await sleep(80);
    }
    throw new Error('waitForFunction timed out');
  }
  async screenshot({ path, fullPage = false, _handle = null } = {}) {
    const params = { format: 'png' };
    if (_handle) {
      const box = await _handle.boundingBox();
      if (!box) throw new Error('screenshot: element has no box');
      params.clip = { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 };
    } else if (fullPage) {
      // Do NOT use captureBeyondViewport: it renders `position: fixed` elements at the top
      // of the tall image (or repeats them), and the journey's annotation bar is fixed by
      // design — so on any page taller than the viewport the screenshot would lie. Instead
      // grow the VIEWPORT to the content height and take an ordinary shot: fixed elements
      // then land exactly once, where the reader would see them.
      const m = await this._send('Page.getLayoutMetrics');
      const size = m.cssContentSize ?? m.contentSize;
      const full = Math.min(Math.ceil(size.height), 12000);   // guard a runaway page
      const before = { ...this.viewport };
      if (full > before.height) {
        await this.setViewport({ ...before, height: full });
        await sleep(120);                                     // let sticky/fixed settle
      }
      const shot = await this._send('Page.captureScreenshot', { format: 'png' });
      if (full > before.height) {
        await this.setViewport(before);
        await sleep(80);
      }
      const buf = Buffer.from(shot.data, 'base64');
      if (path) writeFileSync(path, buf);
      return buf;
    }
    const { data } = await this._send('Page.captureScreenshot', params);
    const buf = Buffer.from(data, 'base64');
    if (path) writeFileSync(path, buf);
    return buf;
  }
  async close() { await this._send('Page.close').catch(() => {}); }
}

class Browser {
  constructor(proc, conn, dir) { this.proc = proc; this.conn = conn; this.dir = dir; }
  async newPage() {
    const { targetId } = await this.conn.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await this.conn.send('Target.attachToTarget', { targetId, flatten: true });
    const page = new Page(this.conn, sessionId);
    await page.init();
    return page;
  }
  async close() {
    try { await this.conn.send('Browser.close'); } catch { /* already gone */ }
    try { this.conn.ws.close(); } catch { /* ignore */ }
    await new Promise((r) => {
      const t = setTimeout(() => { try { this.proc.kill('SIGKILL'); } catch {} r(); }, 2500);
      this.proc.once('exit', () => { clearTimeout(t); r(); });
    });
    rmSync(this.dir, { recursive: true, force: true });
  }
}

/** Launch Chrome with a throwaway profile and attach to it. */
/** `--headless=new` exists from Chrome 109; older builds only know plain `--headless`. */
function headlessFlag(chromePath) {
  try {
    const out = execFileSync(chromePath, ['--version'], { encoding: 'utf8', timeout: 5000 });
    const major = parseInt((/(\d+)\.\d+\.\d+/.exec(out) ?? [])[1] ?? '999', 10);
    return major >= 112 ? '--headless=new' : '--headless';
  } catch {
    return '--headless=new';
  }
}

export async function launch({ chromePath, headless = true, args = [], windowSize = '1280,900' } = {}) {
  if (!chromePath || !existsSync(chromePath)) throw new Error(`launch: no browser at ${chromePath}`);
  const dir = mkdtempSync(join(tmpdir(), 'prd-pro-max-profile-'));
  const argv = [
    '--remote-debugging-port=0',
    `--user-data-dir=${dir}`,
    ...(headless ? [headlessFlag(chromePath)] : []),
    `--window-size=${windowSize}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--disable-sync', '--disable-default-apps',
    '--metrics-recording-only', '--mute-audio',
    // --no-sandbox only where Chrome cannot start without it (root, container, CI); on a
    // normal workstation the sandbox stays on.
    ...launchArgs(),
    ...args, 'about:blank'
  ];
  const proc = spawn(chromePath, argv, { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d.toString().slice(0, 2000); });

  // Chrome writes the chosen port here once the DevTools endpoint is up.
  const portFile = join(dir, 'DevToolsActivePort');
  const until = Date.now() + 30000;
  let endpoint = null;
  while (Date.now() < until) {
    if (proc.exitCode !== null)
      throw new Error(`the browser exited (code ${proc.exitCode}) before DevTools came up.\n${stderr.trim()}`);
    if (existsSync(portFile)) {
      const [port, path] = readFileSync(portFile, 'utf8').split('\n');
      if (port && path) { endpoint = `ws://127.0.0.1:${port.trim()}${path.trim()}`; break; }
    }
    await sleep(80);
  }
  if (!endpoint) {
    try { proc.kill('SIGKILL'); } catch {}
    rmSync(dir, { recursive: true, force: true });
    throw new Error(`the browser never reported a DevTools port.\n${stderr.trim()}`);
  }

  const ws = new WebSocket(endpoint);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error(`could not connect to ${endpoint}`)), { once: true });
  });
  return new Browser(proc, new Conn(ws), dir);
}
