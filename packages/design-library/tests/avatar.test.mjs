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
  fixture = await realpath(await mkdtemp(join(parent, 'avatar-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import Avatar from '../components/Avatar.astro';
const states=[{voted:false,revealed:false},{voted:true,revealed:false},{voted:true,revealed:true,value:0},{voted:false,revealed:true}];
---
{(['lg','sm'] as const).map(size => <>
<Avatar id={'empty-'+size} size={size} />
{[false,true].map(currentUser => [false,true].map(host => states.map((state,i) =>
 <Avatar id={size+'-'+currentUser+'-'+host+'-'+i} size={size} name="Name" initial="N" currentUser={currentUser} host={host} {...state} />)))}
</>)}
<Avatar id="custom" name="Alexandria Montgomery" currentUser host voted aria-label="Custom participant" aria-describedby="help" class="custom" class:list={['extra']} data-test="forwarded" />
<Avatar id="secret" name="Nora" voted value={34} />
<Avatar id="unicode" name="👩🏽‍💻 Developer" />
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });
const attribute = (s, key) => s.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];
function avatar(id) {
  const match=[...html.matchAll(/<div\b([^>]*)>([\s\S]*?)<\/div>/g)].find(m=>attribute(m[1],'id')===id);
  assert.ok(match,id);return {attributes:match[1],content:match[2]};
}

test('all 34 static Avatar variants render the independent state matrix, including zero', () => {
  for(const size of ['lg','sm']) {
    assert.equal(attribute(avatar('empty-'+size).attributes,'aria-hidden'),'true');
    for(const current of [false,true]) for(const host of [false,true]) for(let state=0;state<4;state++) {
      const a=avatar(`${size}-${current}-${host}-${state}`);
      assert.equal(attribute(a.attributes,'data-avatar-current-user'),String(current));
      assert.equal(attribute(a.attributes,'data-avatar-host'),String(host));
      assert.equal(attribute(a.attributes,'data-avatar-voted'),String(state===1||state===2));
      assert.equal(attribute(a.attributes,'data-avatar-revealed'),String(state>=2));
      assert.match(a.content,new RegExp('data-avatar-glyph[^>]*>'+['N','N','0','-'][state]+'<'));
      assert.equal(attribute(a.attributes,'role'),'img');
      assert.doesNotMatch(a.content,/<button|tabindex=/);
    }
  }
});

test('current-user identity is accessible without changing visible names; full names survive clipping', () => {
  const a=avatar('lg-true-true-1');
  assert.equal(attribute(a.attributes,'aria-label'),'Name. You. Host. Has voted.');
  assert.doesNotMatch(a.content,/\(you\)|\(You\)/);
  const custom=avatar('custom');
  assert.match(custom.content,/title="Alexandria Montgomery"/);
  assert.match(custom.content,/>Alexandria Montgomery</);
  assert.equal(attribute(custom.attributes,'aria-label'),'Custom participant');
});

test('native attributes and caller classes forward and unrevealed values are not exposed', () => {
  const a=avatar('custom');
  assert.equal(attribute(a.attributes,'aria-describedby'),'help');
  assert.equal(attribute(a.attributes,'data-test'),'forwarded');
  for(const name of ['custom','extra']) assert.ok(attribute(a.attributes,'class').split(/\s+/).includes(name));
  const secret=avatar('secret');
  assert.equal(attribute(secret.attributes,'aria-label'),'Nora. Has voted.');
  assert.match(secret.content,/data-avatar-glyph[^>]*>N</);
  assert.doesNotMatch(secret.content,/>34</);
  assert.match(avatar('unicode').content,/data-avatar-glyph[^>]*>👩🏽‍💻</);
});
