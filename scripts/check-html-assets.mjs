import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync('public/index.html', 'utf8');
const refs = [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(match => match[1].split('?')[0]);
for (const ref of refs) assert.ok(fs.existsSync(`public${ref}`), `Missing HTML asset: ${ref}`);
for (const view of ['home','setup','online-lobby','game','results','audio-quiz','mystery','palermo']) {
  assert.ok(html.includes(`id="view-${view}"`), `Missing app view: ${view}`);
}
for (const name of ['disciples','luke','paul','cain','ahab','delilah','judas','david-jonathan','aquila-priscilla','jezebel']) assert.ok(fs.existsSync(`public/images/roles/${name}.webp`), `Missing role artwork: ${name}`);
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
assert.deepEqual([...new Set(duplicates)], [], 'Static HTML ids must be unique.');
const css = fs.readFileSync('public/assets/css/app.v5.css', 'utf8');
for (const match of css.matchAll(/url\(["']?(\/images\/[^"')]+)["']?\)/g)) {
  assert.ok(fs.existsSync(`public${match[1]}`), `Missing CSS artwork: ${match[1]}`);
}
console.log(`HTML and local asset checks passed (${refs.length} referenced assets, eight views, unique ids).`);
