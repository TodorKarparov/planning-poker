import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { cp, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'astro';

let fixture;
let html;
before(async () => {
  const parent = fileURLToPath(new URL('../.astro/test-fixtures/', import.meta.url));
  await mkdir(parent, { recursive: true });
  fixture = await realpath(await mkdtemp(join(parent, 'loading-spinner-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import LoadingSpinner from '../components/LoadingSpinner.astro';
---
<LoadingSpinner id="default" />
<LoadingSpinner id="labelled" label="Loading room" />
<LoadingSpinner id="custom" label="Fallback" aria-label="Loading results" class="custom" class:list={['extra']} data-operation="results" aria-describedby="context" />
<LoadingSpinner id="hidden" hidden />
<LoadingSpinner id="escaped" label={'A \"quoted\" & plain label'} />
<LoadingSpinner id="labelled-by" aria-labelledby="external-label" />
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });


const attribute = (s, key) => s.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];
function spinner(id) {
  const match = [...html.matchAll(/<span\b([^>]*)>/g)].find(m => attribute(m[1], 'id') === id);
  assert.ok(match, id);
  return match[1];
}
test('LoadingSpinner is decorative by default and optionally named without announcing, focusing or running JavaScript', () => {
  const root = spinner('default');
  assert.equal(attribute(root, 'aria-hidden'), 'true');
  for (const key of ['role', 'aria-label', 'aria-live', 'aria-busy', 'tabindex']) assert.equal(attribute(root, key), undefined);
  assert.equal(attribute(spinner('labelled'), 'role'), 'img');
  assert.equal(attribute(spinner('labelled'), 'aria-label'), 'Loading room');
  assert.equal(attribute(spinner('labelled'), 'aria-live'), undefined);
  assert.doesNotMatch(html, /(?:^|>)\s*<(?:button|script|img|svg)\b|role="status"/);
  assert.match(html, /pp-loading-spinner__artwork[^>]*aria-hidden="true"/);
});
test('native attributes, IDs, labels, classes and hidden forward without exposing production phase controls', () => {
  const root = spinner('custom');
  assert.equal(attribute(root, 'data-operation'), 'results');
  assert.equal(attribute(root, 'aria-label'), 'Loading results');
  assert.equal(attribute(root, 'aria-describedby'), 'context');
  for (const value of ['pp-loading-spinner', 'custom', 'extra']) assert.ok(attribute(root, 'class').split(/\s+/).includes(value));
  assert.match(spinner('hidden'), /\shidden(?:\s|=|$)/);
  assert.equal(attribute(spinner('escaped'), 'aria-label'), 'A &quot;quoted&quot; &amp; plain label');
  assert.equal(attribute(spinner('labelled-by'), 'aria-labelledby'), 'external-label');
  assert.equal(attribute(spinner('labelled-by'), 'role'), 'img');
  assert.equal(attribute(spinner('labelled-by'), 'aria-hidden'), undefined);
  assert.doesNotMatch(html, /data-phase|data-state|data-loading/);
});
