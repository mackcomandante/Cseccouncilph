/**
 * Shared asset copying for both builds.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC = join(ROOT, 'project');
const FONTS = join(ROOT, 'vendor', 'archivo');

/**
 * Copy the design system stylesheet into `outDir`, repointing its Google Fonts
 * `@import` at the self-hosted Archivo so the output works offline. Nothing
 * else in the stylesheet is touched — it stays the source of truth for the look.
 */
export function copyDesignSystem(outDir) {
  const css = readFileSync(join(SRC, 'ds-styles.css'), 'utf8');
  const local = css.replace(
    /@import url\('https:\/\/fonts\.googleapis\.com[^']*'\);/,
    "@import url('fonts/archivo.css'); /* self-hosted — see vendor/archivo */",
  );
  if (local === css) throw new Error('font @import not found in ds-styles.css');

  mkdirSync(join(outDir, 'fonts'), { recursive: true });
  writeFileSync(join(outDir, 'ds-styles.css'), local);
  for (const f of readdirSync(FONTS)) copyFileSync(join(FONTS, f), join(outDir, 'fonts', f));
}
