/**
 * AppRail — the left navigation rail, ported from `AppRail.dc.html`.
 *
 * The prototype rendered this through the design tool's `<dc-import>`; here it
 * is a plain function so the deck can inline a static copy per slide and the
 * app can render the same rail with real links.
 */

/** [routeKey, label, badge] — order and copy are the prototype's. */
export const NAV = [
  ['dashboard', 'Dashboard', ''],
  ['directory', 'Directory', '4,218'],
  ['events', 'Events', ''],
  ['learning', 'Learning', ''],
  ['messages', 'Messages', '12'],
  ['announcements', 'Announcements', '3'],
  ['partners', 'Partners', ''],
  ['about', 'About', ''],
  ['profile', 'Profile', ''],
];

const ITEM_STYLE =
  'display:flex;align-items:center;gap:8px;padding:9px 16px;' +
  'border-bottom:1px solid var(--color-divider);font:600 12.5px var(--font-heading);' +
  'letter-spacing:-.005em';

/**
 * @param {object}  [opts]
 * @param {string}  [opts.active]      route key of the highlighted item
 * @param {boolean} [opts.links]       render items as `#/route` anchors (app) or inert divs (deck)
 * @param {string}  [opts.indent]      leading whitespace for the emitted block
 */
export function renderAppRail({ active = 'dashboard', links = false, indent = '' } = {}) {
  const items = NAV.map(([key, label, badge]) => {
    const on = key === active;
    const style =
      `${ITEM_STYLE};background:${on ? 'var(--color-accent)' : 'transparent'};` +
      `color:${on ? 'var(--color-bg)' : 'var(--color-text)'}`;
    const inner =
      `<span style="flex:1">${label}</span>` +
      `<span style="font:400 10px var(--font-body);letter-spacing:.04em;opacity:.75">${badge}</span>`;
    return links
      ? `<a class="rail-item" href="#/${key}" style="${style};text-decoration:none"${on ? ' aria-current="page"' : ''}>${inner}</a>`
      : `<div style="${style}">${inner}</div>`;
  });

  const brand =
    '<div style="font:800 14px/1.06 var(--font-heading);letter-spacing:-.02em">CYBER SECURITY<br>COUNCIL<br>PHILIPPINES</div>' +
    '<div style="font:400 9px/1 var(--font-body);letter-spacing:.14em;text-transform:uppercase;color:var(--color-accent);margin-top:8px">Member Platform</div>';

  const lines = [
    '<div style="width:212px;flex:none;border-right:2px solid var(--color-divider);display:flex;flex-direction:column;background:var(--color-bg)">',
    `  <div style="padding:14px 16px 13px;border-bottom:2px solid var(--color-divider)">${links ? `<a href="#/dashboard" style="color:inherit;text-decoration:none">${brand}</a>` : brand}</div>`,
    ...items.map((i) => `  ${i}`),
    '  <div style="margin-top:auto;border-top:2px solid var(--color-divider);padding:12px 16px;display:flex;flex-direction:column;gap:8px">',
    '    <div style="font:400 9px var(--font-body);letter-spacing:.14em;text-transform:uppercase;color:color-mix(in srgb,var(--color-text) 55%,transparent)">Chapter</div>',
    '    <div style="font:600 12px var(--font-heading)">NCR — Metro Manila</div>',
    '    <div style="display:flex;gap:4px;margin-top:2px"><span class="tag tag-outline">PROFESSIONAL</span></div>',
    '  </div>',
    '</div>',
  ];
  return lines.join('\n' + indent);
}
