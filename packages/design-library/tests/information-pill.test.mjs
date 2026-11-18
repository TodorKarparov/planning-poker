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
  fixture = await realpath(await mkdtemp(join(parent, 'information-pill-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import InformationPill from '../components/InformationPill.astro';
---
<InformationPill id="default">Pick your card</InformationPill>
<InformationPill id="custom" class="custom" class:list={['extra']} data-message="waiting" aria-describedby="hint">Waiting for <strong>others</strong> to vote</InformationPill>
<InformationPill id="announced" role="status" aria-live="polite">Application-controlled announcement</InformationPill>
<InformationPill id="hidden" hidden>Hidden message</InformationPill>
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });
const attribute = (s, key) => s.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];
function pill(id) {
  const match=[...html.matchAll(/<span\b([^>]*)>/g)].find(m=>attribute(m[1],'id')===id);
  assert.ok(match,id);return match[1];
}
test('InformationPill uses non-interactive semantics with slot text and no automatic live region',()=>{
  const p=pill('default');
  assert.equal(attribute(p,'role'),undefined);assert.equal(attribute(p,'aria-live'),undefined);assert.equal(attribute(p,'tabindex'),undefined);
  assert.ok(html.includes('Pick your card'));assert.doesNotMatch(html,/<button|<script/);
  assert.match(html,/<svg[^>]*aria-hidden="true"[^>]*focusable="false"/);
});
test('native attributes and caller classes forward; inline slot markup is preserved',()=>{
  const p=pill('custom');
  assert.equal(attribute(p,'data-message'),'waiting');assert.equal(attribute(p,'aria-describedby'),'hint');
  for(const c of ['pp-information-pill','custom','extra'])assert.ok(attribute(p,'class').split(/\s+/).includes(c));
  assert.match(html,/<strong>others<\/strong>/);
  assert.equal(attribute(pill('announced'),'role'),'status');assert.equal(attribute(pill('announced'),'aria-live'),'polite');
  assert.match(pill('hidden'),/\shidden(?:\s|=|$)/);
});
