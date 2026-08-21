/**
 * a11y.mjs — a dependency-free accessibility audit, injected into the page as source.
 *
 * prd-pro-max installs nothing, so it does not bundle axe-core. Instead:
 *   - if the HOST project already has axe-core, the runner injects THAT (matching the
 *     version the app itself is audited with) and this file is unused;
 *   - otherwise this built-in subset runs, and the report says which one ran.
 *
 * It is a subset, deliberately and honestly labelled as one. It covers the failures that
 * actually show up in a hand-authored prototype: unreadable text, unnamed controls,
 * unlabelled inputs, images with no alternative, aria pointing at nothing, and tab order
 * broken by a positive tabindex. It does not attempt axe's full ruleset.
 */

/** Source evaluated in the page. Returns [{ id, count, target }]. */
export const AUDIT_SOURCE = String.raw`
(({ include, exclude }) => {
  const roots = (include && include.length ? include : ['body'])
    .flatMap((s) => Array.from(document.querySelectorAll(s)));
  const excluded = (exclude ?? []).flatMap((s) => Array.from(document.querySelectorAll(s)));
  const inScope = (el) => roots.some((r) => r.contains(el)) && !excluded.some((x) => x.contains(el));
  const all = (sel) => Array.from(document.querySelectorAll(sel)).filter(inScope);
  const path = (el) => {
    if (!el) return '';
    if (el.id) return '#' + el.id;
    const c = (el.className && typeof el.className === 'string') ? '.' + el.className.trim().split(/\s+/)[0] : '';
    return el.tagName.toLowerCase() + c;
  };
  const out = [];
  const add = (id, els) => { if (els.length) out.push({ id, count: els.length, target: path(els[0]) }); };

  const parseColor = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const over = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1
  });
  /** Effective background: walk up until something opaque. null if an image/gradient makes it uncomputable. */
  const bgOf = (el) => {
    let n = el;
    let acc = null;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parseColor(cs.backgroundColor);
      if (c && c.a > 0) { acc = acc ? over(acc, c) : c; if (acc.a >= 1) return acc; }
      n = n.parentElement;
    }
    return acc && acc.a >= 1 ? acc : { r: 255, g: 255, b: 255, a: 1 };
  };
  const name = (el) => {
    const byId = (v) => (v || '').split(/\s+/).map((i) => document.getElementById(i)?.innerText?.trim()).filter(Boolean).join(' ');
    return (
      el.getAttribute('aria-label')?.trim() ||
      byId(el.getAttribute('aria-labelledby')) ||
      el.innerText?.trim() ||
      el.getAttribute('title')?.trim() ||
      (el.querySelector('img[alt]')?.getAttribute('alt') || '').trim()
    );
  };

  // 1 ── text contrast
  const bad = [];
  let unchecked = 0;
  for (const el of all('p,span,a,button,label,h1,h2,h3,h4,h5,h6,li,td,th,div,small,strong,em')) {
    const direct = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!direct || !el.offsetParent) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
    const fg = parseColor(cs.color), bg = bgOf(el);
    // A background image or gradient anywhere up the chain makes the effective colour
    // uncomputable. Skipping silently used to mean one gradient on <body> reduced this
    // rule to nothing while the report still said "no violations" — so it is counted.
    if (!fg || !bg) { unchecked++; continue; }
    const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const l1 = lum(fg.a < 1 ? over(fg, bg) : fg), l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (ratio < (large ? 3 : 4.5)) bad.push(el);
  }
  add('color-contrast', bad);
  if (unchecked) out.push({ id: 'color-contrast-unchecked', count: unchecked, target: 'background image/gradient — effective colour uncomputable', info: true });

  // 2 ── images need an alternative (or to be explicitly decorative)
  add('image-alt', all('img').filter((el) =>
    !el.hasAttribute('alt') && el.getAttribute('role') !== 'presentation' &&
    el.getAttribute('aria-hidden') !== 'true'));

  // 3 ── every interactive control has an accessible name
  add('button-name', all('button,[role="button"]').filter((el) => !name(el)));
  add('link-name', all('a[href]').filter((el) => !name(el)));

  // 4 ── inputs are labelled
  add('label', all('input:not([type="hidden"]),select,textarea').filter((el) => {
    if (name(el)) return false;
    if (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) return false;
    return !el.closest('label');
  }));

  // 5 ── aria references that point at nothing
  const dangling = [];
  for (const el of all('[aria-labelledby],[aria-describedby],[aria-controls]')) {
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
      const v = el.getAttribute(attr);
      if (v && v.split(/\s+/).some((id) => id && !document.getElementById(id))) { dangling.push(el); break; }
    }
  }
  add('aria-valid-reference', dangling);

  // 6 ── duplicate ids break every aria reference that uses them
  const seen = new Map(), dup = [];
  for (const el of all('[id]')) {
    if (seen.has(el.id)) dup.push(el); else seen.set(el.id, el);
  }
  add('duplicate-id', dup);

  // 7 ── a positive tabindex reorders the whole page unpredictably
  add('tabindex-positive', all('[tabindex]').filter((el) => parseInt(el.getAttribute('tabindex'), 10) > 0));

  return out;
})
`;

/**
 * Run the audit on a page: the host project's axe-core when `axePath` is given, else the
 * built-in subset. Returns { engine, violations: string[] }.
 */
export async function audit(page, { include = [], exclude = [], axePath = null } = {}) {
  if (axePath) {
    await page.addScriptTag({ path: axePath });
    const violations = await page.evaluate(
      // eslint-disable-next-line no-undef
      async ({ include, exclude }) => {
        const scope = include.filter((s) => document.querySelector(s)).map((s) => [s]);
        const r = await window.axe.run(
          { include: scope.length ? scope : [['body']], exclude: exclude.map((s) => [s]) },
          { resultTypes: ['violations'], rules: { region: { enabled: false } } }
        );
        return r.violations.map((x) => `${x.id} (${x.nodes.length}) — ${x.nodes[0]?.target?.[0] ?? ''}`);
      },
      { include, exclude }
    );
    return { engine: 'axe-core (host project)', violations, notes: [] };
  }
  const found = await page.evaluate(
    `(${AUDIT_SOURCE})(${JSON.stringify({ include, exclude })})`
  );
  const rows = found ?? [];
  return {
    engine: 'built-in subset',
    violations: rows.filter((v) => !v.info).map((v) => `${v.id} (${v.count}) — ${v.target}`),
    notes: rows.filter((v) => v.info).map((v) => `${v.id}: ${v.count} — ${v.target}`)
  };
}
