/**
 * Byte-preserving extraction helpers for Claude Design `.dc.html` sources.
 *
 * The prototypes are the visual source of truth, so nothing here re-serialises
 * markup: we locate element boundaries by index and splice strings. Every
 * region we don't explicitly rewrite comes through byte-identical.
 */

/**
 * Index just past the `>` of the tag that starts at `open`.
 */
function tagEnd(src, open) {
  const gt = src.indexOf('>', open);
  if (gt === -1) throw new Error(`unterminated tag at ${open}`);
  return gt + 1;
}

/**
 * Walk from the opening tag of `name` at index `open` to the index just past
 * its matching close tag. Depth counting only — the generated markup has no
 * `<div` inside attribute values, and no element type we scan for is void.
 */
export function elementEnd(src, open, name) {
  const openRe = new RegExp(`<${name}(?=[\\s/>])`, 'gi');
  const closeRe = new RegExp(`</${name}\\s*>`, 'gi');
  let depth = 0;
  let cursor = open;

  for (;;) {
    openRe.lastIndex = cursor;
    closeRe.lastIndex = cursor;
    const nextOpen = openRe.exec(src);
    const nextClose = closeRe.exec(src);
    if (!nextClose) throw new Error(`unclosed <${name}> at ${open}`);

    if (nextOpen && nextOpen.index < nextClose.index) {
      // A self-closing `<tag/>` never opens a level.
      const end = tagEnd(src, nextOpen.index);
      if (src[end - 2] !== '/') depth++;
      cursor = end;
    } else {
      depth--;
      cursor = nextClose.index + nextClose[0].length;
      if (depth === 0) return cursor;
    }
  }
}

/**
 * Every top-level `<section>` of the deck, in document order.
 */
export function readSections(src) {
  const out = [];
  const re = /<section(?=[\s>])/g;
  let m;
  while ((m = re.exec(src))) {
    const end = elementEnd(src, m.index, 'section');
    const html = src.slice(m.index, end);
    out.push({
      html,
      label: attr(html, 'data-label') ?? '',
      notes: attr(html, 'data-speaker-notes') ?? '',
    });
    re.lastIndex = end;
  }
  return out;
}

/**
 * Read an attribute off the first tag of `html`. Values in these files are
 * always double-quoted.
 */
export function attr(html, name) {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(html.slice(0, tagEnd(html, 0)));
  return m ? m[1] : null;
}

/**
 * Replace every `<dc-import …></dc-import>` with the markup returned by
 * `render(props)`. Props come from the tag's attributes.
 */
export function replaceDcImports(src, render) {
  return src.replace(/<dc-import\b[^>]*>\s*<\/dc-import>/g, (tag) => {
    const props = {};
    for (const [, k, v] of tag.matchAll(/([\w-]+)="([^"]*)"/g)) props[k] = v;
    return render(props);
  });
}

/**
 * Decode the HTML entities the design tool emits in attribute values.
 */
export function decodeEntities(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}
