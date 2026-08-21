/**
 * journey-contract.mjs — the selector contract between a journey prototype and the
 * two runners (qa-journey.mjs, shoot-journey.mjs).
 *
 * prd-pro-max does not ship an app shell: you author one from the target repo's real
 * nav/layout (journey-prototype.md). The runners therefore cannot guess your class
 * names. Instead they look for these REPO-NEUTRAL data attributes, which you add to
 * the shell you write:
 *
 *   #root                              the mount point
 *   [data-journey-nav]                 the nav container
 *   [data-journey-nav-item]            each nav item; aria-current on the active one,
 *                                      aria-label (or text) carries its label
 *   [data-journey-main]                the main content region
 *   [data-journey-overlay]             drawer/modal root (role="dialog" also works)
 *   [data-demo-chrome]                 the annotation bar — NOT part of the product,
 *                                      excluded from the a11y and focus sweeps
 *   [data-journey-theme]               the light/dark toggle, if the prototype has one
 *   [data-journey-variant="current"]   the Current/Proposed switch buttons
 *   [data-journey-variant="proposed"]
 *
 * Retrofitting a prototype that already uses the host app's own selectors? Drop a
 * `journey.contract.mjs` next to journey.html exporting a partial `contract` object
 * and it is merged over these defaults:
 *
 *   export const contract = { main: '.app-content', overlay: '.my-drawer' };
 *
 * Each value may be a comma-separated selector list; the runners use the first part
 * that actually matches, so a fallback costs nothing.
 */
export const DEFAULT_CONTRACT = {
  root: '#root, [data-journey-root]',
  nav: '[data-journey-nav], nav',
  navItem: '[data-journey-nav-item], [role="menuitem"]',
  main: '[data-journey-main], main, [role="main"]',
  overlay: '[data-journey-overlay], [role="dialog"], [role="alertdialog"]',
  chrome: '[data-demo-chrome]',
  variant: '[data-journey-variant]',
  /**
   * The control that switches light/dark, if the prototype has one. Keyed off a hook
   * rather than matched on the words "theme/dark/light", which only ever worked for an
   * English, text-labelled button. When the prototype has no toggle the runners emulate
   * `prefers-color-scheme` instead, so a dark screenshot does not depend on one existing.
   */
  themeToggle: '[data-journey-theme]',
  /**
   * OPTIONAL. The aria-label/text of the nav item the journey must open on. Leave it unset
   * and the runner asserts the weaker, language-neutral version instead: the journey opens
   * on the FIRST nav item, and it reports which label that was so you can pin it here. Set
   * it when the entry point is not the first item, or when you want the stronger check —
   * but never hardcode an English "Home" for an app that does not use that word.
   */
  home: null
};

/**
 * Merge an optional override file over the defaults. Searched in the PRD folder first,
 * then `<repo-root>/.prd-pro-max/` — so a repo whose app uses its own selectors configures
 * them once instead of in every PRD folder.
 */
export async function loadContract(dir, { findConfig, pathToFileURL }) {
  const f = findConfig('journey.contract.mjs', dir);
  if (!f) return { ...DEFAULT_CONTRACT, _source: 'defaults' };
  const mod = await import(pathToFileURL(f).href + `?t=${process.hrtime.bigint()}`);
  return { ...DEFAULT_CONTRACT, ...(mod.contract ?? {}), _source: f };
}
