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
  fixture = await realpath(await mkdtemp(join(parent, 'your-card-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import YourCard from '../components/YourCard.astro';
---
<form id="votes">
<YourCard id="empty" />
<YourCard id="zero" value={0} disabled={false} />
<YourCard id="selected" value="13" size="sm" disabled type="submit" name="vote"
 form="votes" aria-label="Custom name" aria-describedby="help" aria-expanded="true" aria-controls="deck"
 data-custom="forwarded" class="custom" class:list={['extra']} />
<YourCard /><YourCard />
</form><p id="help">Help</p><div id="deck"></div>`);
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

test('YourCard defaults to a disabled question mark and native button type', () => {
  const b=button('empty');
  assert.equal(attribute(b.attributes,'type'),'button');
  assert.match(b.attributes,/\sdisabled(?:\s|=|$)/);
  assert.equal(attribute(b.attributes,'aria-expanded'),'false');
  assert.equal(attribute(b.attributes,'aria-describedby'),'empty-hint');
  assert.match(b.content,/pp-your-card__question/);
  assert.doesNotMatch(b.content,/<svg/);
});

test('zero and disabled selected states use complete numbered YourCard artwork', () => {
  for(const [id,value] of [['zero','0'],['selected','13']]) {
    const b=button(id);
    assert.equal(attribute(b.attributes,'value'),value);
    assert.match(b.content,/data-artwork-context="your-card"/);
    assert.match(b.content,new RegExp('data-artwork-value="'+value+'"'));
    assert.equal([...b.content.matchAll(/<text\b/g)].length,3);
    assert.doesNotMatch(b.content,/pp-your-card__question|pp-card-artwork--selected/);
    assert.equal(attribute(b.attributes,'aria-pressed'),undefined);
  }
  assert.equal(attribute(button('zero').attributes,'aria-label'),'Your card: 0. Change your vote.');
});

test('native attributes and custom classes forward to the button; descriptions merge', () => {
  const b=button('selected');
  for(const [key,value] of Object.entries({type:'submit',name:'vote',form:'votes','aria-label':'Custom name','aria-describedby':'help selected-hint','aria-expanded':'true','aria-controls':'deck','data-custom':'forwarded'})) {
    assert.equal(attribute(b.attributes,key),value);
  }
  for(const name of ['custom','extra']) assert.ok(attribute(b.attributes,'class').split(/\s+/).includes(name));
  assert.match(b.content,/data-artwork-size="sm"/);
});

test('generated IDs are unique and each hidden hint is associated with its own button', () => {
  const buttons=[...html.matchAll(/<button\b([^>]*)>/g)].map(m=>m[1]);
  const ids=buttons.map(b=>attribute(b,'id'));
  assert.equal(new Set(ids).size,ids.length);
  for(const attributes of buttons.filter(b=>attribute(b,'id').startsWith('your-card-'))) {
    const id=attribute(attributes,'id');
    assert.equal(attribute(attributes,'aria-describedby'),id+'-hint');
    assert.ok(html.includes('id="'+id+'-hint"'));
  }
});
