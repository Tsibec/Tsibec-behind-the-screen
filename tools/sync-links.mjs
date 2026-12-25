// The nine links are written into site/index.html as plain <a> tags, so they work even if the 3D scene never starts
// (a script fails to load, or the browser can't run it). site/content.js stays the source: this copies its English
// tile names and links into index.html. Run after editing TILES:  node tools/sync-links.mjs   (--check only compares)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const htmlPath = path.join(root, 'site/index.html');
const src = fs.readFileSync(path.join(root, 'site/content.js'), 'utf8');
// Evaluate just the TILES table (and the GH prefix it uses) and the grid order: the rest of content.js needs a browser
const gh = src.match(/^const GH = .*$/m)[0];
const tiles = src.match(/^const TILES = \{[\s\S]*?^\};$/m)[0];
const grid = src.match(/^const GRID = .*$/m)[0];
const EN = new Function(`${gh}\n${tiles}\n${grid}\nreturn GRID.map(k => TILES[k].en);`)();
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const block = EN.map(([, name, , url]) => `      <a${url ? ` href="${esc(url)}"` : ''}>${esc(name)}</a>`).join('\n');

const html = fs.readFileSync(htmlPath, 'utf8');
const re = /(<!-- links: [^\n]*-->\n)[\s\S]*?([ \t]*<!-- \/links -->)/;
if (!re.test(html)) { console.error('FAIL: site/index.html has no <!-- links: --> … <!-- /links --> block'); process.exit(1); }
const out = html.replace(re, `$1${block}\n$2`);
if (process.argv.includes('--check')) {
  if (out !== html) { console.error('FAIL: the links in site/index.html differ from site/content.js; run node tools/sync-links.mjs'); process.exit(1); }
  console.log('OK: index.html links match content.js');
} else {
  fs.writeFileSync(htmlPath, out);
  console.log(out === html ? 'index.html links already match content.js' : 'index.html links updated from content.js');
}
