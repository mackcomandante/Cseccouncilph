/**
 * build-deck — turns the Claude Design prototype into a standalone deck.
 *
 * The prototype only runs inside the design tool: `support.js` hydrates the
 * `<x-dc>` template, resolves `<x-import>`/`<dc-import>` and hoists `<helmet>`
 * into the head. This build does those four things ahead of time so the result
 * is an ordinary HTML page that opens from the filesystem.
 *
 *   node build/build-deck.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderAppRail } from './lib/apprail.mjs';
import { readSections, replaceDcImports, elementEnd, attr } from './lib/dcsource.mjs';
import { ROOT, SRC, copyDesignSystem } from './lib/assets.mjs';

const OUT = join(ROOT, 'dist', 'deck');

const source = readFileSync(join(SRC, 'CSCP Platform Deck.dc.html'), 'utf8');

// The slides live inside the <x-import> that binds the deck-stage component.
const importOpen = source.indexOf('<x-import');
if (importOpen === -1) throw new Error('no <x-import> in the deck source');
const importEnd = elementEnd(source, importOpen, 'x-import');
const importTag = source.slice(importOpen, source.indexOf('>', importOpen) + 1);
const width = attr(importTag, 'width') || '1920';
const height = attr(importTag, 'height') || '1080';

const inner = source.slice(source.indexOf('>', importOpen) + 1, importEnd - '</x-import>'.length);

// `<dc-import name="AppRail" active="…">` → a static copy of the rail. The rail
// is a flex child of a fixed-height row, so the tag's `hint-size` (a design-tool
// placeholder hint) has no bearing on layout and is dropped.
const slides = replaceDcImports(inner, ({ name, active }) => {
  if (name !== 'AppRail') throw new Error(`unhandled dc-import: ${name}`);
  return renderAppRail({ active, indent: '        ' });
});

const sections = readSections(slides);
if (!sections.length) throw new Error('no slides found');

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CSCP Membership Platform — UI mockups</title>
<link rel="stylesheet" href="ds-styles.css">
<style>
  html, body { height: 100%; }
  body { margin: 0; }
  deck-stage { display: block; width: 100%; height: 100%; }
  /* Until the component upgrades, the raw slides would stack down the page. */
  deck-stage:not(:defined) { visibility: hidden; }
</style>
</head>
<body>
<deck-stage width="${width}" height="${height}">
${slides.trim()}
</deck-stage>
<script src="./deck-stage.js"></script>
</body>
</html>
`;

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'index.html'), page);
copyFileSync(join(SRC, 'deck-stage.js'), join(OUT, 'deck-stage.js'));
copyDesignSystem(OUT);

console.log(`deck → dist/deck/index.html (${sections.length} slides)`);
for (const s of sections) console.log(`  · ${s.label}`);
