/**
 * build-app — lifts the screen mockups out of the deck into a routed app.
 *
 * Each slide frames a 1280×840 (or 1060×1000, …) card: a rail on the left and
 * a content pane on the right. The pane markup is already flex/grid-based, so
 * the app takes it verbatim and lets the viewport play the part of the frame.
 * Only three things change, and each is applied mechanically here rather than
 * by hand so the screens stay diffable against the prototype:
 *
 *   1. the fixed-size card wrapper is dropped — the pane fills the viewport;
 *   2. `overflow:hidden` regions (which clipped to fit the frame) scroll;
 *   3. elements that the prototype only implied were navigable get a
 *      `data-link`, wired by the router at runtime (see LINKS).
 *
 *   node build/build-app.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderAppRail } from './lib/apprail.mjs';
import { readSections, elementEnd } from './lib/dcsource.mjs';
import { ROOT, SRC, copyDesignSystem } from './lib/assets.mjs';

const OUT = join(ROOT, 'dist', 'app');
const source = readFileSync(join(SRC, 'CSCP Platform Deck.dc.html'), 'utf8');

/** slide label → route key. Slides not listed here (the 2x variations) stay deck-only. */
const SCREENS = {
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

/**
 * Navigation the mockups imply. Matched at build time against element text —
 * `closest` climbs from the matched element to the enclosing row/card so the
 * whole block is clickable, the way it would be in the real product.
 *
 * Detail screens exist for exactly one event, one course and one thread, so
 * only those rows link through; the rest are deliberately inert rather than
 * pointing at a detail page that was never designed.
 */
const LINKS = {
  dashboard: [
    { text: 'All events →', href: '#/events' },
    { text: 'Catalog →', href: '#/learning' },
    { text: 'All →', href: '#/announcements' },
    { text: 'Feed →', href: '#/messages' },
    { text: 'Resume', href: '#/learning/course' },
    { text: 'National Cyber Resilience Summit 2026', href: '#/events/summit' },
    { text: 'Incident Response Fundamentals', href: '#/learning/course' },
    { text: 'Phishing wave impersonating a government payroll portal', href: '#/messages/thread' },
    { text: 'MC', href: '#/profile' },
  ],
  directory: [
    { selector: '[style*="grid-template-columns:repeat(3,1fr)"] > div:not([style*="border:2px"])', href: '#/profile' },
    { text: 'MC', href: '#/profile' },
  ],
  profile: [{ text: '← Directory', href: '#/directory' }],
  events: [
    { text: 'Details', href: '#/events/summit' },
    { text: 'National Cyber Resilience Summit 2026', href: '#/events/summit' },
  ],
  'event-detail': [{ text: '← Events', href: '#/events' }],
  learning: [
    { text: 'Resume module 3', href: '#/learning/course' },
    {
      text: 'Incident Response Fundamentals',
      closest: '[style*="border:1px solid var(--color-divider);display:flex;flex-direction:column"]',
      href: '#/learning/course',
    },
    { text: 'MC', href: '#/profile' },
  ],
  course: [{ text: '← Catalog', href: '#/learning' }],
  messages: [
    {
      text: 'Phishing wave impersonating a government payroll portal — IOCs and Sigma rule inside',
      closest: '[style*="display:flex;border-bottom:1px solid var(--color-divider)"]',
      href: '#/messages/thread',
    },
  ],
  thread: [{ text: '← c/incidents-ph', href: '#/messages' }],
  announcements: [],
  about: [],
  // Pre-auth. Sign-in is the entry route, so these are what let a reader walk
  // into the platform at all.
  'sign-in': [
    { text: 'Sign in', href: '#/dashboard' },
    { contains: 'Not yet a member?', href: '#/apply' },
  ],
  apply: [{ text: 'Back', href: '#/sign-in' }],
};

/** Which rail item is lit for a given route. */
const RAIL_ACTIVE = {
  dashboard: 'dashboard',
  directory: 'directory',
  profile: 'profile',
  events: 'events',
  'event-detail': 'events',
  learning: 'learning',
  course: 'learning',
  messages: 'messages',
  thread: 'messages',
  announcements: 'announcements',
  about: 'about',
  partners: 'partners',
};

/**
 * The content pane of a slide: the `.dv-card`'s second child, i.e. everything
 * to the right of the rail.
 */
function contentPane(sectionHtml) {
  const card = sectionHtml.indexOf('<div class="dv-card"');
  if (card === -1) throw new Error('no .dv-card');
  const railEnd = sectionHtml.indexOf('</dc-import>', card);
  if (railEnd === -1) throw new Error('no rail in card');
  const paneOpen = sectionHtml.indexOf('<div', railEnd);
  return sectionHtml.slice(paneOpen, elementEnd(sectionHtml, paneOpen, 'div'));
}

/** The two standalone cards on the sign-in slide, which has no rail. */
function standaloneCards(sectionHtml) {
  const cards = [];
  let from = 0;
  for (;;) {
    const open = sectionHtml.indexOf('<div class="dv-card"', from);
    if (open === -1) break;
    const end = elementEnd(sectionHtml, open, 'div');
    cards.push(sectionHtml.slice(open, end));
    from = end;
  }
  return cards;
}

/**
 * Frame-fitting clips become scroll regions. `overflow:hidden` paired with
 * `text-overflow:ellipsis` is truncation, not clipping — leave it alone.
 */
function unclip(html) {
  return html.replace(/overflow:hidden(?!;text-overflow)/g, 'overflow:auto');
}

/**
 * Drop the card's own fixed geometry so the pane fills its container.
 */
function fluidCard(html) {
  return html.replace(
    /<div class="dv-card" style="width:\d+px;height:\d+px;overflow:hidden;/,
    '<div class="dv-card" style="',
  );
}

const sections = readSections(source);
const byLabel = new Map(sections.map((s) => [s.label, s]));

/** route key → { html, notes } */
const screens = {};

for (const [label, key] of Object.entries(SCREENS)) {
  const section = byLabel.get(label);
  if (!section) throw new Error(`slide "${label}" missing from the deck`);
  screens[key] = { html: unclip(contentPane(section.html)), notes: section.notes };
}

const signIn = byLabel.get('1l Sign-in');
const [signInCard, applyCard] = standaloneCards(signIn.html);
screens['sign-in'] = { html: unclip(fluidCard(signInCard)), notes: signIn.notes, standalone: true };
screens.apply = { html: unclip(fluidCard(applyCard)), notes: signIn.notes, standalone: true };

// Partners has a rail entry but no designed screen — say so in the system's own
// voice rather than inventing one.
screens.partners = {
  standin: true,
  notes: 'Not part of the mockup set — flagged as the next screen to design.',
  html: `<div style="flex:1;display:flex;flex-direction:column;min-width:0">
            <div style="display:flex;align-items:center;gap:14px;padding:11px 22px;border-bottom:2px solid var(--color-divider)">
              <div style="font:800 15px var(--font-heading)">Partners</div>
            </div>
            <div style="flex:1;display:flex;align-items:center;justify-content:center;padding:40px">
              <div style="max-width:520px">
                <div style="font:400 10px var(--font-body);letter-spacing:.16em;text-transform:uppercase;color:var(--color-accent)">Not yet designed</div>
                <h2 style="margin:12px 0 0;font-size:30px">Partners</h2>
                <p style="font:400 13.5px/1.75 var(--font-body);opacity:.75;margin:12px 0 0">This screen has a place in the navigation but no mockup in the handoff — the designer listed it, with mobile screens and the admin console, as the next thing to draw. It is a stand-in, not a design.</p>
                <a class="btn btn-secondary" href="#/dashboard" style="align-self:flex-start;margin-top:8px">Back to dashboard</a>
              </div>
            </div>
          </div>`,
};

const templates = Object.entries(screens)
  .map(([key, s]) => `<template data-screen="${key}">\n${s.html}\n</template>`)
  .join('\n\n');

const routes = Object.fromEntries(
  Object.entries(screens).map(([key, s]) => [
    key,
    { rail: RAIL_ACTIVE[key] ?? null, standalone: !!s.standalone, links: LINKS[key] ?? [] },
  ]),
);

// One rail per highlighted item, rendered from the same module the deck uses so
// the two builds can't drift.
const rails = Object.fromEntries(
  [...new Set(Object.values(RAIL_ACTIVE))].map((active) => [
    active,
    renderAppRail({ active, links: true }),
  ]),
);

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CSCP Member Platform</title>
<link rel="stylesheet" href="ds-styles.css">
<link rel="stylesheet" href="app.css">
</head>
<body>
<div id="app"></div>

${templates}

<script>
window.CSCP_ROUTES = ${JSON.stringify(routes, null, 2)};
window.CSCP_RAILS = ${JSON.stringify(rails)};
</script>
<script src="./app.js"></script>
</body>
</html>
`;

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'index.html'), page);
copyFileSync(join(ROOT, 'build', 'app-src', 'app.js'), join(OUT, 'app.js'));
copyFileSync(join(ROOT, 'build', 'app-src', 'app.css'), join(OUT, 'app.css'));
copyDesignSystem(OUT);

console.log(`app → dist/app/index.html (${Object.keys(screens).length} screens)`);
for (const [k, s] of Object.entries(screens)) {
  console.log(`  · ${k}${s.standin ? '  (stand-in — no mockup)' : ''}`);
}
