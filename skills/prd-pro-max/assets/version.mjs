/**
 * version.mjs — the skill's version, read from the one place it is written.
 *
 * SKILL.md's frontmatter is canonical: it is what a human reads first, so duplicating the
 * number into a second file would only create something to drift. Everything else parses
 * it from there.
 *
 *   import { VERSION } from './version.mjs';
 *   node version.mjs            # prints it
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL_MD = join(dirname(dirname(fileURLToPath(import.meta.url))), 'SKILL.md');

function read() {
  try {
    const head = readFileSync(SKILL_MD, 'utf8').split('\n', 40).join('\n');
    return (/^version:\s*(.+)$/m.exec(head)?.[1] ?? '0.0.0-unknown').trim();
  } catch {
    return '0.0.0-unknown';
  }
}

export const VERSION = read();

/** For stamping an artifact so a reader knows what produced it. */
export const STAMP = `prd-pro-max ${VERSION}`;

if (import.meta.url === `file://${process.argv[1]}`) console.log(VERSION);
