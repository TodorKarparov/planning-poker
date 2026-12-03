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
  fixture = await realpath(await mkdtemp(join(parent, 'voting-card-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import VotingCard from '../components/VotingCard.astro';
---
<form id="votes">
<VotingCard id="zero" value={0} />
<VotingCard id="selected" value="13" size="sm" selected disabled type="submit" name="vote"
  form="votes" aria-label="Choose thirteen" aria-describedby="help" data-card="13"
  class="custom" class:list={['extra']} />
<VotingCard id="unselected" value={8} selected={false} disabled={false}
  {...{'aria-pressed': 'true'}} />
</form>
<p id="help">Example guidance</p>
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });
const attribute = (s, key) => s.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];
function button(id) {
  const match = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].find(m => attribute(m[1], 'id') === id);
  assert.ok(match);
  return { attributes: match[1], content: match[2] };
}

test('renders a native type=button with an accessible name and valid zero artwork', () => {
  const b = button('zero');
  assert.equal(attribute(b.attributes, 'type'), 'button');
  assert.equal(attribute(b.attributes, 'value'), '0');
  assert.equal(attribute(b.attributes, 'aria-label'), 'Vote 0');
  assert.equal(attribute(b.attributes, 'aria-pressed'), 'false');
  assert.match(b.content, /data-artwork-value="0"/);
  assert.match(b.content, /aria-hidden="true"/);
  assert.doesNotMatch(b.content, /<button\b/);
});

test('selected controls aria-pressed, survives disabled, and cannot be contradicted by forwarded attributes', () => {
  assert.equal(attribute(button('selected').attributes, 'aria-pressed'), 'true');
  assert.match(button('selected').attributes, /\sdisabled(?:\s|=|$)/);
  assert.equal(attribute(button('unselected').attributes, 'aria-pressed'), 'false');
  assert.doesNotMatch(button('unselected').attributes, /\sdisabled(?:\s|=|$)/);
});

test('forwards native button attributes, submit value, custom accessible name and classes', () => {
  const b = button('selected');
  for (const [key, value] of Object.entries({ type: 'submit', value: '13', name: 'vote', form: 'votes', 'aria-label': 'Choose thirteen', 'aria-describedby': 'help', 'data-card': '13' })) {
    assert.equal(attribute(b.attributes, key), value);
  }
  const classes = attribute(b.attributes, 'class').split(/\s+/);
  for (const value of ['pp-voting-card', 'custom', 'extra']) assert.ok(classes.includes(value));
  assert.match(b.content, /data-artwork-size="sm"/);
});

test('selection is never delegated to the nested artwork', () => {
  for (const id of ['zero', 'selected', 'unselected']) {
    assert.doesNotMatch(button(id).content, /pp-card-artwork--selected/);
    assert.match(button(id).content, /data-artwork-context="deck"/);
  }
});
