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
  fixture = await realpath(await mkdtemp(join(parent, 'inline-alert-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import InlineAlert from '../components/InlineAlert.astro';
---
<InlineAlert id="default" title="Could not save" />
<InlineAlert id="description" title="This room is full." description="Ask the host if a spot becomes available." />
<InlineAlert id="custom" title="Unable to join" description="Fallback copy" class="custom" class:list={['extra']} data-error="join" aria-describedby="hint">Please <strong>try again</strong>.</InlineAlert>
<InlineAlert id="announced" title="Unable to join" role="alert" aria-atomic="true" aria-live="assertive" />
<InlineAlert id="hidden" title="Hidden message" hidden />
<InlineAlert id="escaped" title={'<script>untrusted</script>'} description={'<b>plain text</b>'} />
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });

const attribute = (s, key) => s.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];
function alert(id) {
  const match = [...html.matchAll(/<div\b([^>]*)>/g)].find(m => attribute(m[1], 'id') === id);
  assert.ok(match, id);
  return match[1];
}
test('InlineAlert renders configurable text and the decorative local icon without automatic semantics or JavaScript', () => {
  const root = alert('default');
  for (const name of ['role', 'aria-live', 'tabindex']) assert.equal(attribute(root, name), undefined);
  assert.match(html, /Could not save/);
  assert.match(html, /Ask the host if a spot becomes available\./);
  assert.match(html, /<span[^>]*aria-hidden="true"[^>]*>\s*<img[^>]*width="18"[^>]*height="18"[^>]*alt=""/);
  assert.doesNotMatch(html, /<button|<script|https:\/\/www\.figma\.com|data:image/);
});
test('native IDs, classes, hidden and caller-selected ARIA attributes forward; slots override description props', () => {
  const root = alert('custom');
  assert.equal(attribute(root, 'data-error'), 'join');
  assert.equal(attribute(root, 'aria-describedby'), 'hint');
  for (const name of ['pp-inline-alert', 'custom', 'extra']) assert.ok(attribute(root, 'class').split(/\s+/).includes(name));
  assert.match(html, /Please <strong>try again<\/strong>\./);
  assert.doesNotMatch(html, /Fallback copy/);
  assert.equal(attribute(alert('announced'), 'role'), 'alert');
  assert.equal(attribute(alert('announced'), 'aria-live'), 'assertive');
  assert.equal(attribute(alert('announced'), 'aria-atomic'), 'true');
  assert.match(alert('hidden'), /\shidden(?:\s|=|$)/);
  assert.match(html, /&lt;script&gt;untrusted&lt;\/script&gt;/);
  assert.match(html, /&lt;b&gt;plain text&lt;\/b&gt;/);
});
