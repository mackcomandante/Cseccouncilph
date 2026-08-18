/**
 * build-single — folds a built output into one self-contained .html file.
 *
 * `dist/app/` and `dist/deck/` are folders of linked assets, which is right for
 * a repo but awkward to hand to someone. This inlines the stylesheets, the
 * scripts and the fonts (as data URIs) so a single file can be emailed,
 * attached, or published as a hosted page with no server and no network.
 *
 *   node build/build-single.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/assets.mjs';

/** Resolve `fonts/archivo.css` into @font-face rules carrying data: URIs. */
function inlineFonts(dir) {
  const css = readFileSync(join(dir, 'fonts', 'archivo.css'), 'utf8');
  return css.replace(/url\('([^']+\.woff2)'\)/g, (_, file) => {
    const bytes = readFileSync(join(dir, 'fonts', file));
    return `url('data:font/woff2;base64,${bytes.toString('base64')}')`;
  });
}

/** Inline every <link rel=stylesheet> and <script src> in `html`. */
function inlineAssets(html, dir) {
  return html
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => {
      const css = readFileSync(join(dir, href), 'utf8').replace(
        /@import url\('fonts\/archivo\.css'\);[^\n]*/,
        inlineFonts(dir),
      );
      return `<style>\n${css}\n</style>`;
    })
    .replace(/<script src="\.\/([^"]+)"><\/script>/g, (_, src) => {
      return `<script>\n${readFileSync(join(dir, src), 'utf8')}\n</script>`;
    });
}

/**
 * Strip the document skeleton, leaving head contents followed by body
 * contents — the shape a hosted artifact page expects, and still a valid
 * fragment for any wrapper.
 */
function bodyOnly(html) {
  const head = html.slice(html.indexOf('<head>') + 6, html.indexOf('</head>'));
  const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
  return (
    head
      .replace(/<meta[^>]*>\s*/g, '')
      .trim() +
    '\n' +
    body.trim() +
    '\n'
  );
}

for (const [name, out] of [
  ['app', 'cscp-app.html'],
  ['deck', 'cscp-deck.html'],
]) {
  const dir = join(ROOT, 'dist', name);
  const full = inlineAssets(readFileSync(join(dir, 'index.html'), 'utf8'), dir);
  const path = join(ROOT, 'dist', out);
  writeFileSync(path, bodyOnly(full));
  const kb = Math.round(readFileSync(path).length / 1024);
  console.log(`single file → dist/${out} (${kb} KB)`);
}
