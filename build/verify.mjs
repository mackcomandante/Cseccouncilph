/**
 * verify — proves the built output differs from the prototype only where the
 * build says it should.
 *
 * The deck: every slide must be byte-identical to its source section once the
 * inlined rail is collapsed back to the `<dc-import>` tag it replaced.
 * The app: every screen must be byte-identical to its slide's content pane
 * once the `overflow:hidden` → `overflow:auto` rewrite is undone.
 *
 *   node build/verify.mjs
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSections, elementEnd } from './lib/dcsource.mjs';
import { ROOT, SRC } from './lib/assets.mjs';

const source = readFileSync(join(SRC, 'CSCP Platform Deck.dc.html'), 'utf8');
const deck = readFileSync(join(ROOT, 'dist', 'deck', 'index.html'), 'utf8');
const app = readFileSync(join(ROOT, 'dist', 'app', 'index.html'), 'utf8');

const RAIL_OPEN = '<div style="width:212px;flex:none;border-right:2px solid var(--color-divider);display:flex;flex-direction:column;background:var(--color-bg)">';
const MARK = '@@RAIL@@';

/** Collapse an inlined rail (and any surrounding blank space) to one marker. */
function foldRail(html) {
  let out = html;
  for (;;) {
    const open = out.indexOf(RAIL_OPEN);
    if (open === -1) return out;
    out = out.slice(0, open) + MARK + out.slice(elementEnd(out, open, 'div'));
  }
}

/** Collapse the source's `<dc-import>` tag to the same marker. */
function foldImport(html) {
  return html.replace(/<dc-import\b[^>]*>\s*<\/dc-import>/g, MARK);
}

const problems = [];
const srcSections = new Map(readSections(source).map((s) => [s.label, s.html]));
const outSections = new Map(readSections(deck).map((s) => [s.label, s.html]));

if (srcSections.size !== outSections.size) {
  problems.push(`slide count: source ${srcSections.size}, deck ${outSections.size}`);
}

for (const [label, src] of srcSections) {
  const out = outSections.get(label);
  if (!out) {
    problems.push(`deck is missing slide "${label}"`);
    continue;
  }
  const a = foldImport(src).replace(/\s+/g, ' ').trim();
  const b = foldRail(out).replace(/\s+/g, ' ').trim();
  if (a !== b) {
    const at = [...a].findIndex((ch, i) => ch !== b[i]);
    problems.push(
      `slide "${label}" diverges at char ${at}:\n    source: …${a.slice(Math.max(0, at - 40), at + 60)}…\n    deck:   …${b.slice(Math.max(0, at - 40), at + 60)}…`,
    );
  }
}

// App screens, keyed by the slide they came from.
const SCREEN_OF = {
  '1a Dashboard': 'dashboard',
  '1b Directory': 'directory',
  '1c Profile': 'profile',
  '1d Events': 'events',
  '1e Event detail': 'event-detail',
  '1f Learning': 'learning',
  '1g Course player': 'course',
  '1h Messages': 'messages',
  '1i Thread detail': 'thread',
  '1j Announcements': 'announcements',
  '1k About': 'about',
};

function template(key) {
  const open = app.indexOf(`<template data-screen="${key}">`);
  if (open === -1) return null;
  const start = app.indexOf('>', open) + 1;
  return app.slice(start, app.indexOf('</template>', start));
}

for (const [label, key] of Object.entries(SCREEN_OF)) {
  const section = srcSections.get(label);
  const railEnd = section.indexOf('</dc-import>');
  const paneOpen = section.indexOf('<div', railEnd);
  const pane = section.slice(paneOpen, elementEnd(section, paneOpen, 'div'));

  const built = template(key);
  if (built === null) {
    problems.push(`app is missing screen "${key}"`);
    continue;
  }
  // Undo the one rewrite the app build makes.
  const reclipped = built.replace(/overflow:auto(?!;text-overflow)/g, 'overflow:hidden');
  if (pane.replace(/\s+/g, ' ').trim() !== reclipped.replace(/\s+/g, ' ').trim()) {
    problems.push(`screen "${key}" does not match slide "${label}"`);
  }
}

if (problems.length) {
  console.error('FAIL\n' + problems.map((p) => '  · ' + p).join('\n'));
  process.exit(1);
}
console.log(`ok — ${srcSections.size} slides and ${Object.keys(SCREEN_OF).length} screens match the prototype`);
