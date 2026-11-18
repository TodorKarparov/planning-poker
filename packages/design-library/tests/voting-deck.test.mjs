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
  fixture = await realpath(await mkdtemp(join(parent, 'voting-deck-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import VotingDeck from '../components/VotingDeck.astro';
---
<VotingDeck id="closed" />
<VotingDeck id="open" open size="sm" selectedValue={0} label="Choose estimate" class="custom" class:list={['extra']} data-test="forwarded" />
<VotingDeck id="disabled" open disabled selectedValue={13} />
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });
const attribute = (s, key) => s.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];
function deck(id) {
  const match=[...html.matchAll(/<div\b([^>]*)>/g)].find(m=>attribute(m[1],'id')===id);
  assert.ok(match,id);return match[1];
}
test('VotingDeck renders nine actual native VotingCards and closed decks are inert and hidden',()=>{
  assert.equal([...html.matchAll(/<button\b/g)].length,27);
  assert.equal([...html.matchAll(/class="pp-voting-card/g)].length,27);
  assert.match(deck('closed'),/\sinert(?:\s|=|$)/);
  assert.equal(attribute(deck('closed'),'aria-hidden'),'true');
  assert.match(html,/<fieldset[^>]*hidden[^>]*disabled/);
  assert.doesNotMatch(html,/<script/);
});
test('open, selected zero and disabled state remain independent; attributes and classes forward',()=>{
  const root=deck('open');assert.equal(attribute(root,'data-deck-open'),'true');assert.equal(attribute(root,'data-deck-selected'),'0');assert.equal(attribute(root,'data-deck-size'),'sm');assert.equal(attribute(root,'data-test'),'forwarded');
  for(const c of ['custom','extra'])assert.ok(attribute(root,'class').split(/\s+/).includes(c));
  assert.match(html,/<legend[^>]*>Choose estimate<\/legend>/);
  assert.equal(attribute(deck('disabled'),'data-deck-disabled'),'true');assert.equal(attribute(deck('disabled'),'data-deck-selected'),'13');
  assert.equal([...html.matchAll(/aria-pressed="true"/g)].length,2);
});
