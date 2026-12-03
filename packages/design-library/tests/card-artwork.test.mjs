import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { cp, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile, readdir, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'astro';

let fixture;
let html;
const values = ['0', '1', '2', '3', '5', '8', '13', '21', '34'];
before(async () => {
  const parent = fileURLToPath(new URL('../.astro/test-fixtures/', import.meta.url));
  await mkdir(parent, { recursive: true });
  fixture = await realpath(await mkdtemp(join(parent, 'card-artwork-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import CardArtwork from '../components/CardArtwork.astro';
const values = [0, 1, 2, 3, 5, 8, 13, 21, 34] as const;
---
{values.map(value => <>
<CardArtwork value={value} />
<CardArtwork value={value} selected />
<CardArtwork value={value} size="sm" />
<CardArtwork value={value} size="sm" selected />
<CardArtwork value={value} context="your-card" selected />
<CardArtwork value={value} context="your-card" size="sm" selected />
</>)}
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });
const attribute = (s, name) => s.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
function artwork() {
  return [...html.matchAll(/<span\b([^>]*data-artwork-context[^>]*)>([\s\S]*?)<\/span>/g)].map(m => ({ attributes: m[1], svg: m[2] }));
}

test('all nine values including numeric zero render as three live text nodes in all six profiles', () => {
  const items = artwork();
  assert.equal(items.length, 54);
  for (const value of values) assert.equal(items.filter(i => attribute(i.attributes, 'data-artwork-value') === value).length, 6);
  for (const item of items) {
    const value = attribute(item.attributes, 'data-artwork-value');
    const text = [...item.svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
    assert.deepEqual(text, [value, value, value]);
    assert.match(item.svg, /rotate\(180\)/);
    assert.doesNotMatch(item.svg, /<(?:path|rect|button)\b/);
  }
});

test('layout footprints and decorative semantics are preserved; YourCard never gets deck selection glow', () => {
  for (const item of artwork()) {
    const context = attribute(item.attributes, 'data-artwork-context');
    const small = attribute(item.attributes, 'data-artwork-size') === 'sm';
    assert.equal(attribute(item.attributes, 'aria-hidden'), 'true');
    assert.match(item.svg, /focusable="false"/);
    assert.doesNotMatch(item.attributes, /\btabindex=/);
    const size = item.svg.match(/<svg[^>]*width="([^"]+)"[^>]*height="([^"]+)"/);
    assert.deepEqual(size.slice(1), context === 'deck' ? (small ? ['100', '142'] : ['118', '167']) : small ? ['120', '170'] : ['140', '200']);
    if (context === 'your-card') assert.ok(!item.attributes.includes('pp-card-artwork--selected'));
  }
  assert.equal(artwork().filter(i => i.attributes.includes('pp-card-artwork--selected')).length, 18);
});

test('geometry assets remain external build files rather than inline data URLs', async () => {
  const urls = new Set(artwork().map(item => item.svg.match(/<image[^>]*href="([^"]+)"/)[1]));
  assert.equal(urls.size, 9);
  for (const url of urls) {
    assert.ok(!url.startsWith('data:'));
    assert.ok(url.endsWith('.svg'));
    await access(join(fixture, 'dist', url));
  }
});

test('border assets have two physically open decorative segments and no masking overlays or baked-in values', async () => {
  const directory = fileURLToPath(new URL('../src/components/card-artwork/borders/', import.meta.url));
  const files = (await readdir(directory)).filter(n => n.endsWith('.svg'));
  assert.equal(files.length, 9);
  for (const file of files) {
    const svg = await readFile(join(directory, file), 'utf8');
    assert.doesNotMatch(svg, /<(?:rect|mask|clipPath|text)\b/);
    const segments = [...svg.matchAll(/<path[^>]*d="([^"]+)"[^>]*stroke="#A798FD"/g)].map(m => m[1]);
    assert.equal(segments.length, 2, file);
    for (const d of segments) { assert.ok(d.includes('C')); assert.ok(!/[zZ]/.test(d)); }
  }
});
