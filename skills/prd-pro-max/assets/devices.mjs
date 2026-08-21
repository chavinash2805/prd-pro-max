/**
 * devices.mjs — viewport presets for the product registers.
 *
 * `ux-craft.md` §0 says a consumer or marketing surface is mobile-first and an operator
 * tool is wide desktop. That is only real if the prototype can actually be rendered and
 * shot that way: a desktop browser squeezed to 390px has no touch, device pixel ratio 1
 * and a desktop user agent, so it proves nothing about the screen a thumb will use.
 */
export const DEVICES = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false, hasTouch: false },
  laptop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false, hasTouch: false },
  tablet: {
    width: 834, height: 1112, deviceScaleFactor: 2, mobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  },
  mobile: {
    width: 390, height: 844, deviceScaleFactor: 3, mobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  },
  'mobile-small': {
    width: 360, height: 740, deviceScaleFactor: 2, mobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
  }
};

/** Which devices a register is judged on, when the repo config does not say. */
export const REGISTER_DEVICES = {
  A: ['desktop'],                     // internal operator tool — wide desktop
  B: ['desktop', 'tablet'],           // business self-serve
  C: ['mobile', 'desktop'],           // consumer app — mobile first
  D: ['mobile', 'desktop'],           // public / marketing — mobile first
  E: ['desktop']                      // developer-facing
};

export function devicesFor(register, configured) {
  if (Array.isArray(configured) && configured.length) return configured.filter((d) => DEVICES[d]);
  const key = String(register ?? '').trim().charAt(0).toUpperCase();
  return REGISTER_DEVICES[key] ?? ['desktop'];
}

export function device(name) {
  const d = DEVICES[name];
  if (!d) throw new Error(`unknown device "${name}" — one of: ${Object.keys(DEVICES).join(', ')}`);
  return { name, ...d };
}
