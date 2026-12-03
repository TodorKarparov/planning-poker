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
  fixture = await realpath(await mkdtemp(join(parent, 'feedback-panel-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import FeedbackPanel from '../components/FeedbackPanel.astro';
import LoadingSpinner from '../components/LoadingSpinner.astro';
import Button from '../components/Button.astro';
---
<FeedbackPanel id="default" title="Title">Description</FeedbackPanel>
<FeedbackPanel title="Generated one" />
<FeedbackPanel title="Generated two" />
<FeedbackPanel id="title-only" title="Title only" />
{[1, 2, 3, 4, 5, 6].map(level => <FeedbackPanel id={'level-' + level} headingLevel={level} title={'Heading ' + level} />)}
<FeedbackPanel id="composed" title="Connection lost" class="custom" class:list={['extra']} data-operation="reconnect" aria-describedby="context">
  <p>Trying to <strong>reconnect</strong>.</p>
  <LoadingSpinner slot="indicator" />
  <Fragment slot="actions"><a href="/home">Homepage</a><Button size="sm">Retry</Button></Fragment>
</FeedbackPanel>
<FeedbackPanel id="custom-name" title="Title" aria-labelledby="external" role="status" aria-live="polite" />
<FeedbackPanel id="hidden" title="Hidden" hidden />
<FeedbackPanel id="escaped" title={'<script>untrusted</script>'} />
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });



const attribute = (s, key) => s.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];
function panel(id) {
  const match = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/g)].find(m => attribute(m[1], 'id') === id);
  assert.ok(match, id);
  return {attributes: match[1], body: match[2]};
}
test('FeedbackPanel has semantic configurable headings, stable unique heading IDs and no automatic announcements or focus behavior', () => {
  const root = panel('default');
  assert.match(root.body, /<h2[^>]*id="default-title"[^>]*>Title<\/h2>/);
  assert.equal(attribute(root.attributes, 'aria-labelledby'), 'default-title');
  for (const key of ['role', 'aria-live', 'tabindex']) assert.equal(attribute(root.attributes, key), undefined);
  for (const level of [1, 2, 3, 4, 5, 6]) assert.match(panel('level-' + level).body, new RegExp(`<h${level}[^>]*>Heading ${level}</h${level}>`));
  const generated = [...html.matchAll(/<section\b([^>]*)>/g)].map(m => attribute(m[1], 'id')).filter(id => id.startsWith('pp-feedback-panel-'));
  assert.equal(generated.length, 2); assert.equal(new Set(generated).size, 2);
  for (const id of generated) assert.equal(attribute(panel(id).attributes, 'aria-labelledby'), id + '-title');
  assert.doesNotMatch(html, /<script\b|<dialog\b|aria-modal=/);
  assert.match(html, /&lt;script&gt;untrusted&lt;\/script&gt;/);
});
test('description, indicator and actions slots compose real components; absent slots create no empty sections', () => {
  assert.match(panel('default').body, /id="default-description"/);
  const minimal = panel('title-only').body;
  assert.doesNotMatch(minimal, /__description|__indicator|__actions/);
  const composed = panel('composed').body;
  assert.match(composed, /<p>Trying to <strong>reconnect<\/strong>\.<\/p>/);
  assert.match(composed, /pp-feedback-panel__indicator[\s\S]*pp-loading-spinner/);
  assert.match(composed, /pp-feedback-panel__actions[\s\S]*<a href="\/home">Homepage<\/a>[\s\S]*<button[^>]*type="button"/);
  assert.ok(composed.indexOf('__content') < composed.indexOf('__indicator'));
  assert.ok(composed.indexOf('__indicator') < composed.indexOf('__actions'));
});
test('native IDs, caller classes, data and explicit ARIA attributes are preserved', () => {
  const root = panel('composed').attributes;
  assert.equal(attribute(root, 'data-operation'), 'reconnect');
  assert.equal(attribute(root, 'aria-describedby'), 'context');
  for (const value of ['pp-feedback-panel', 'custom', 'extra']) assert.ok(attribute(root, 'class').split(/\s+/).includes(value));
  const named = panel('custom-name').attributes;
  assert.equal(attribute(named, 'aria-labelledby'), 'external');
  assert.equal(attribute(named, 'role'), 'status'); assert.equal(attribute(named, 'aria-live'), 'polite');
  assert.match(panel('hidden').attributes, /\shidden(?:\s|=|$)/);
});
