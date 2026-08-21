/**
 * journey.qa.mjs — journey-specific QA for a PRD prototype.
 *
 * Copy next to journey.html as `journey.qa.mjs`; `qa-journey.mjs` auto-loads it and
 * runs these AFTER its generic battery (mount · shell contract · overflow · axe a11y ·
 * focus-visible · theme · console errors). Those cover the FLOOR. What they cannot know
 * is whether the journey actually walks — that is what this file is for.
 *
 * Each check is `async (page, contract) => ({ name, pass, detail })`.
 * `pass: true` → ✓ · `false` → hard fail (non-zero exit) · `null` → n/a (skipped).
 * `contract` carries the selectors (see journey-contract.mjs) so these checks stay
 * repo-neutral: use `contract.nav`, `contract.navItem`, `contract.main`,
 * `contract.overlay` rather than the host app's class names.
 *
 * Checks share ONE page: dismiss what you open, undo what you change, and do not
 * `page.reload()` (the built page re-fetches any web fonts, which fails offline).
 *
 * Checks 1–4 are generic to every journey — keep them. Check 5 is the one you MUST
 * write per PRD: the flow reaching its terminal state.
 */

/** First comma-separated part of a contract selector that matches. */
const one = async (page, list) => {
  for (const s of String(list).split(',').map((x) => x.trim()).filter(Boolean)) {
    if (await page.$(s)) return s;
  }
  return null;
};
/** Text of the main content area — the cheap "did the screen change" probe. */
const mainText = async (page, contract) => {
  const sel = await one(page, contract.main);
  return sel ? page.$eval(sel, (el) => el.innerText.trim()).catch(() => '') : '';
};
const label = (el) => el.getAttribute('aria-label') || el.textContent.trim();

export const checks = [
  // 1 ── The app frame is really there, not just a mounted root.
  async (page, contract) => {
    const nav = await one(page, contract.nav);
    if (!nav) return { name: 'app shell renders', pass: false, detail: 'no nav container matched' };
    const itemSel = await one(page, contract.navItem);
    const labels = itemSel
      ? await page.$$eval(itemSel, (els) => els.map((e) => e.getAttribute('aria-label') || e.textContent.trim()))
      : [];
    const body = (await mainText(page, contract)).length;
    return {
      name: 'app shell renders (nav + content)',
      pass: labels.length > 0 && body > 0,
      detail: `${labels.length} nav item(s), ${body} chars of content`
    };
  },

  // 2 ── Step 0 is the app's own entry screen. A journey that opens straight into the new
  //      feature is the single most common failure of this prototype: it hides how the user
  //      actually gets there, which is half of what the PRD claims.
  //      Language-neutral by default — it asserts the journey opens on the FIRST nav item
  //      and reports which one that is. Set `home` in journey.contract.mjs to assert a
  //      specific label instead (do that when the entry point is not the first item).
  async (page, contract) => {
    const itemSel = await one(page, contract.navItem);
    if (!itemSel) return { name: 'journey starts on the entry screen', pass: false, detail: 'no nav items matched' };
    const state = await page.$$eval(itemSel, (els) => ({
      first: els[0] ? (els[0].getAttribute('aria-label') || els[0].textContent.trim()) : null,
      active: (() => {
        const el = els.find((e) => e.hasAttribute('aria-current'));
        return el ? (el.getAttribute('aria-label') || el.textContent.trim()) : null;
      })()
    }));
    if (!state.active) {
      return { name: 'journey starts on the entry screen', pass: false, detail: 'no nav item marked aria-current' };
    }
    if (contract.home) {
      return {
        name: `journey starts on ${contract.home}`,
        pass: state.active === contract.home,
        detail: `active: ${state.active}`
      };
    }
    return {
      name: 'journey starts on the first nav item (entry screen)',
      pass: state.active === state.first,
      detail: `active: ${state.active} · first: ${state.first}` +
        (state.active === state.first ? ' — pin it with `home` in journey.contract.mjs' : '')
    };
  },

  // 3 ── Every nav item the prototype renders must lead somewhere. An item that paints
  //      a blank content area reads to a reviewer as a broken product. Deliberately
  //      only asserts "not blank", not "content changed": items outside the PRD's scope
  //      legitimately stay on the current screen.
  async (page, contract) => {
    const itemSel = await one(page, contract.navItem);
    if (!itemSel) return null;
    const items = await page.$$(itemSel);
    const dead = [];
    for (let i = 0; i < items.length; i++) {
      const els = await page.$$(itemSel);          // re-query: clicking may re-render
      const el = els[i];
      if (!el) continue;
      const name = await el.evaluate((e) => e.getAttribute('aria-label') || e.textContent.trim());
      await el.click().catch(() => {});
      await new Promise((r) => setTimeout(r, 120));
      if ((await mainText(page, contract)).length === 0) dead.push(name);
    }
    // Back to the entry screen so later checks start from a known step.
    const els = await page.$$(itemSel);
    const homeLabel = contract.home;
    for (const [i, el] of els.entries()) {
      const n = await el.evaluate((e) => e.getAttribute('aria-label') || e.textContent.trim());
      if (homeLabel ? n === homeLabel : i === 0) { await el.click().catch(() => {}); break; }
    }
    await new Promise((r) => setTimeout(r, 120));
    return {
      name: 'no nav item lands on a blank screen',
      pass: dead.length === 0,
      detail: dead.length ? `blank: ${dead.join(', ')}` : `${items.length} item(s) all render`
    };
  },

  // 4 ── If the flow uses a drawer/modal, Escape must dismiss it — the real app does, and
  //      a prototype that traps the reviewer inside the overlay stops the walkthrough
  //      dead. Genuinely n/a when the journey has no overlay at all; a FAILURE when the
  //      prototype clearly has one and this check was left unconfigured, because a silent
  //      skip here reads as a pass on the one control most likely to be broken.
  //      TODO(journey): set `trigger` to this journey's real opener.
  async (page, contract) => {
    const trigger = null; // e.g. 'button[aria-label="Create mapping"]'
    if (!trigger) {
      const html = await page.content();
      const hasOverlay = /data-journey-overlay|role=["']?(alert)?dialog/.test(html);
      return hasOverlay
        ? {
            name: 'overlay opens from its real trigger and Escape dismisses it',
            pass: false,
            detail: 'this journey renders an overlay but `trigger` is still null — set it, or remove the overlay'
          }
        : { name: 'overlay Escape-dismiss', pass: null, detail: 'no overlay in this journey' };
    }
    await page.click(trigger);
    await new Promise((r) => setTimeout(r, 250));
    const opened = Boolean(await one(page, contract.overlay));
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 250));
    const closed = !(await one(page, contract.overlay));
    return {
      name: 'overlay opens from its real trigger and Escape dismisses it',
      pass: opened && closed,
      detail: `opened=${opened} closedOnEscape=${closed}`
    };
  },

  // 5 ── TODO(journey): THE check. Walk the PRD's happy path click by click and assert
  //      the terminal state the acceptance criteria describe. Then add one per
  //      non-happy state the PRD specifies (validation error, empty, loading).
  //
  //      A dropdown that opens INSIDE a drawer needs a hit-test, not a click:
  //      `page.click` succeeds on a panel painted BEHIND the drawer, so a popover with
  //      the wrong z-index passes every naive check. Take the option's own centre and
  //      assert `document.elementFromPoint` returns it.
  //
  //      async (page, contract) => {
  //        await page.click('[data-journey-nav-item="flows"]');
  //        await page.click('button[aria-label="New flow"]');
  //        await page.type('input[name="name"]', 'high_risk_payer_v3');
  //        await page.click('button[type="submit"]');
  //        await new Promise((r) => setTimeout(r, 300));
  //        const text = await mainText(page, contract);
  //        return {
  //          name: 'req 3 — submitting the draft shows it awaiting review',
  //          pass: text.includes('Awaiting review'),
  //          detail: text.slice(0, 120)
  //        };
  //      },
  async () => ({
    name: 'TODO(journey): PRD happy path reaches its terminal state',
    pass: false,
    detail: 'EXPECTED FAILURE — this template ships red on purpose. Write the check (or delete it if the PRD has no UI flow).'
  })
];
