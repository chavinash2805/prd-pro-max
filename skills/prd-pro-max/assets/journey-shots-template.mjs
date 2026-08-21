/**
 * journey.shots.mjs — the PRD's screenshot list.
 *
 * Copy next to journey.html as `journey.shots.mjs`, then shoot:
 *   node "$HOME/.claude/skills/prd-pro-max/assets/shoot-journey.mjs" --dir <prd-folder>
 *
 * Each shot loads journey.html fresh, optionally flips the Current/Proposed switch,
 * drives the journey to a state, and writes screens/<name>.png.
 * Fields: name, caption, variant?, at?, selector?, viewport?, dark?
 * `at` receives (page, contract) — use contract.navItem etc. to stay repo-neutral.
 *
 * Keep the list SHORT — 2 to 6 shots. The PRD wants the before/after pair for every
 * screen it changes plus the one or two states its acceptance criteria hinge on, not a
 * frame-by-frame recording (that is what the attached journey.html is for).
 */
export const shots = [
  {
    name: '01-<screen>-current',
    caption: 'Current — TODO(shots): what the reviewer should notice is missing or wrong',
    variant: 'current',
    // TODO(shots): drive to the screen. Real clicks, same as a user.
    at: async (page) => {
      await page.click('[data-journey-nav-item="TODO"]');
    }
  },
  {
    name: '02-<screen>-proposed',
    caption: 'Proposed — TODO(shots): the change, and the requirement it shows (req N)',
    variant: 'proposed',
    at: async (page) => {
      await page.click('[data-journey-nav-item="TODO"]');
    }
  }
  // TODO(shots): one more pair per changed screen, plus the validation-error or empty
  // state if an acceptance criterion depends on it.
];
