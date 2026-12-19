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
  fixture = await realpath(await mkdtemp(join(parent, 'dialog-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import Dialog from '../components/Dialog.astro';
import FeedbackPanel from '../components/FeedbackPanel.astro';
import LoadingSpinner from '../components/LoadingSpinner.astro';
import Button from '../components/Button.astro';
---
<Dialog id="default"><FeedbackPanel id="content" title="Connection lost">Trying to reconnect.<LoadingSpinner slot="indicator" /><Button slot="actions" size="sm">Leave Room</Button></FeedbackPanel></Dialog>
<Dialog id="custom" dismissible={false} initialFocus="retry" class="custom" class:list={['extra']} data-state="failed" aria-labelledby="failure-title" aria-describedby="failure-copy" aria-label="Failure" hidden><button id="retry">Try again</button></Dialog>
<Dialog><p>First generated dialog</p></Dialog><Dialog><p>Second generated dialog</p></Dialog>
<Dialog id="no-ssr-open" {...({open:true} as any)}>Closed until showModal</Dialog>
`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => { if (fixture) await rm(fixture, { recursive: true, force: true }); });



const attribute = (s, key) => s.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];
function dialog(id) {
 const match=[...html.matchAll(/<dialog\b([^>]*)>([\s\S]*?)<\/dialog>/g)].find(m=>attribute(m[1],'id')===id);
 assert.ok(match,id);return {attributes:match[1],body:match[2]};
}
test('Dialog renders a closed native dialog around actual FeedbackPanel content without recreating its visual structure',()=>{
 const root=dialog('default');assert.match(root.attributes,/pp-dialog/);
 assert.equal(attribute(root.attributes,'data-dialog-dismissible'),'true');assert.equal(attribute(root.attributes,'closedby'),'any');
 assert.doesNotMatch(root.attributes,/\s(?:open|role|aria-live|tabindex)(?:=|\s|$)/);
 assert.match(root.body,/pp-feedback-panel/);assert.match(root.body,/pp-loading-spinner/);assert.match(root.body,/<button[^>]*>Leave Room<\/button>/);
 assert.doesNotMatch(dialog('no-ssr-open').attributes,/\sopen(?:=|\s|$)/);
});
test('Dialog preserves native IDs, classes, ARIA, data and initial-focus configuration',()=>{
 const attrs=dialog('custom').attributes;
 assert.equal(attribute(attrs,'closedby'),'none');
 for(const [key,value]of Object.entries({'data-dialog-dismissible':'false','data-dialog-initial-focus':'retry','data-state':'failed','aria-labelledby':'failure-title','aria-describedby':'failure-copy','aria-label':'Failure'})) assert.equal(attribute(attrs,key),value);
 for(const c of ['pp-dialog','custom','extra']) assert.ok(attribute(attrs,'class').split(/\s+/).includes(c));
 assert.match(attrs,/\shidden(?:\s|=|$)/);
 const ids=[...html.matchAll(/<dialog\b([^>]*)>/g)].map(m=>attribute(m[1],'id')).filter(id=>id.startsWith('pp-dialog-'));
 assert.equal(ids.length,2);assert.equal(new Set(ids).size,2);
});
test('native browser helper is explicitly exported without changing existing component exports',async()=>{
 const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
 assert.equal(pkg.exports['./dialog'],'./src/components/dialog.ts');
 assert.equal(pkg.exports['./components/*.astro'],'./src/components/*.astro');
 assert.ok(pkg.files.includes('src/components/'));
});
