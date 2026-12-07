import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { createServer } from 'node:http';
import { cp, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'astro';
import { chromium } from 'playwright';

let fixture, server, browser, base;
before(async () => {
  const parent = fileURLToPath(new URL('../../.astro/test-fixtures/', import.meta.url));
  await mkdir(parent, { recursive: true });
  fixture = await realpath(await mkdtemp(join(parent, 'dialog-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/layouts', import.meta.url)), join(fixture, 'src/layouts'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/styles', import.meta.url)), join(fixture, 'src/styles'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/pages/index.astro', import.meta.url)), join(fixture, 'src/pages/showcase.astro'));
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import Dialog from '../components/Dialog.astro';
import FeedbackPanel from '../components/FeedbackPanel.astro';
import LoadingSpinner from '../components/LoadingSpinner.astro';
import Button from '../components/Button.astro';
---
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Dialog fixture</title></head><body style="margin:16px;font-family:Poppins,sans-serif">
<button id="show">Open connection</button><button id="fallback">Fallback focus</button><input id="outside" aria-label="Outside input" />
<Dialog id="connection" aria-labelledby="connection-panel-title" aria-describedby="connection-panel-description" class="custom" data-context="connection">
 <FeedbackPanel id="connection-panel" title="Connection lost">Trying to reconnect.<br/>Please, wait...
  <LoadingSpinner slot="indicator" />
  <Button slot="actions" size="sm" variant="secondary" id="leave">Leave Room</Button>
 </FeedbackPanel>
</Dialog>
<Dialog id="failed" dismissible={false}>
 <FeedbackPanel id="failed-panel" title="We couldn’t reconnect">You can try again or leave the room and return to the homepage.
  <Fragment slot="actions"><Button size="sm" variant="secondary" id="failed-leave">Leave Room</Button><Button size="sm" id="retry">Try Again</Button></Fragment>
 </FeedbackPanel>
</Dialog>
<Dialog id="explicit" initialFocus="choice"><FeedbackPanel title="Choose an action"><a slot="actions" href="#done" id="choice">Choice</a></FeedbackPanel></Dialog>
<Dialog id="autofocus"><FeedbackPanel title="Autofocus"><button slot="actions" autofocus id="auto-choice">Continue</button></FeedbackPanel></Dialog>
<Dialog id="form"><FeedbackPanel title="Native form"><form method="dialog" slot="actions"><button id="form-close" value="confirmed">Confirm</button></form></FeedbackPanel></Dialog>
<Dialog id="long"><FeedbackPanel title="Long feedback">{Array.from({length:12},()=> <p>This is a long explanation which must wrap and remain readable in a short viewport.</p>)}<Button slot="actions" size="sm" id="long-close">Close</Button></FeedbackPanel></Dialog>
<Dialog id="empty" aria-label="Empty feedback" />
<div id="done">Destination</div>
<script>
 import {initializeDialog,openDialog,closeDialog} from '../components/dialog';
 window.dialogAPI={initializeDialog,openDialog,closeDialog};
 document.querySelector('#show').addEventListener('click',()=>openDialog(document.querySelector('#connection')));
 for(const id of ['leave','failed-leave','long-close'])document.getElementById(id).addEventListener('click',event=>closeDialog(event.target.closest('dialog'),'action'));
</script>
</body></html>`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  const directory = join(fixture, 'dist');
  server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = resolve(directory, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(directory + sep)) { response.writeHead(403).end(); return; }
      const type = file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'text/html';
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': type }); response.end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise((done, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', done); });
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch(process.env.VOTINGCARD_BROWSER_CHANNEL ? { channel: process.env.VOTINGCARD_BROWSER_CHANNEL } : {});
});
after(async () => {
  await browser?.close();
  if (server) await new Promise(done => server.close(done));
  if (fixture) await rm(fixture, { recursive: true, force: true });
});
async function newPage({ legacyDismissal = false, ...options } = {}) {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, ...options });
  if (legacyDismissal) await page.addInitScript(() => { delete HTMLDialogElement.prototype.closedBy; });
  await page.goto(base, { waitUntil: 'networkidle' });
  // Disable Chromium's native light dismissal to exercise the unsupported-browser path alone.
  if (legacyDismissal) await page.locator('dialog').evaluateAll(dialogs => dialogs.forEach(dialog => dialog.removeAttribute('closedby')));
  await page.evaluate(() => document.fonts.ready);
  return page;
}




async function open(page,id='connection',options={}) {
 await page.evaluate(({id,options})=>window.dialogAPI.openDialog(document.getElementById(id),options.returnFocus?{returnFocus:document.getElementById(options.returnFocus)}:{}),{id,options});
}
async function loadFonts(page) {
 await page.evaluate(async()=>{await document.fonts.load('500 20px Poppins');await document.fonts.load('400 16px Poppins');await document.fonts.load('500 16px Poppins');await document.fonts.ready;});
}

test('native showModal centers unchanged FeedbackPanel artwork with the approved purple 30% backdrop and 10px blur',async()=>{
 const page=await newPage();
 try {
  await loadFonts(page);await page.locator('#show').click();
  assert.equal(await page.getByRole('dialog',{name:'Connection lost',exact:true}).count(),1);
  const result=await page.locator('#connection').evaluate(dialog=>{
   const s=getComputedStyle(dialog),b=getComputedStyle(dialog,'::backdrop'),r=dialog.getBoundingClientRect(),p=dialog.querySelector('.pp-feedback-panel').getBoundingClientRect();
   return {modal:dialog.matches(':modal'),size:[r.width,r.height],panel:[p.width,p.height],center:[r.x+r.width/2,r.y+r.height/2],viewport:[innerWidth/2,innerHeight/2],padding:s.padding,border:s.borderWidth,shadow:s.boxShadow,backdrop:b.backgroundColor,blur:b.backdropFilter};
  });
  assert.equal(result.modal,true);assert.deepEqual(result.size,[545,306]);assert.deepEqual(result.panel,[545,306]);assert.deepEqual(result.center,result.viewport);
  assert.equal(result.padding,'0px');assert.equal(result.border,'0px');assert.equal(result.shadow,'none');
  assert.match(result.backdrop,/color\(srgb 0\.57647\d* 0\.50588\d* 1 \/ 0\.3\)/);assert.equal(result.blur,'blur(10px)');
  assert.equal(await page.locator('#connection').getAttribute('data-context'),'connection');
  assert.ok((await page.locator('#connection').getAttribute('class')).includes('custom'));
  await page.locator('#leave').click();await open(page,'failed');
  assert.equal(await page.locator('#failed').evaluate(n=>n.getBoundingClientRect().height),226);
  assert.equal(await page.locator('#failed').getAttribute('aria-labelledby'),'failed-panel-title');
 }finally{await page.close();}
});

test('initial focus reads the heading, stays inside the native modal and restores the trigger on Escape',async()=>{
 const page=await newPage();
 try {
  await page.locator('#show').click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'connection-panel-title');
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'leave');
  assert.equal(await page.locator('#leave').evaluate(n=>n.matches(':focus-visible')),true);
  assert.notEqual(await page.locator('#leave').evaluate(n=>getComputedStyle(n).outlineStyle),'none');
  await page.locator('#outside').evaluate(n=>n.focus());assert.equal(await page.evaluate(()=>document.activeElement.id),'leave');
  for(let i=0;i<4;i++) {
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>['show','fallback','outside'].includes(document.activeElement.id)),false);
  }
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('#connection').open);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'show');
  assert.equal(await page.locator('#connection').isVisible(),false);
 }finally{await page.close();}
});

for (const legacyDismissal of [false, true]) test(`Escape and backdrop clicks honor cancellation without dismissing content or drags (${legacyDismissal ? 'fallback' : 'native'})`,async()=>{
 const page=await newPage({legacyDismissal});
 try {
  await page.locator('#show').click();await page.locator('#connection-panel-title').click();
  assert.equal(await page.locator('#connection').evaluate(n=>n.open),true);
  const r=await page.locator('#connection').boundingBox();
  await page.mouse.move(r.x+20,r.y+20);await page.mouse.down();await page.mouse.move(5,5);await page.mouse.up();
  assert.equal(await page.locator('#connection').evaluate(n=>n.open),true);
  await page.mouse.click(5,5);await page.waitForFunction(()=>!document.querySelector('#connection').open);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'show');
  await open(page,'failed');await page.keyboard.press('Escape');await page.mouse.click(5,5);
  assert.equal(await page.locator('#failed').evaluate(n=>n.open),true);
  await page.locator('#failed-leave').click();await page.waitForFunction(()=>!document.querySelector('#failed').open);
  await open(page);
  await page.locator('#connection').evaluate(n=>n.addEventListener('cancel',e=>e.preventDefault(),{once:true}));
  await page.mouse.click(5,5);assert.equal(await page.locator('#connection').evaluate(n=>n.open),true);
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('#connection').open);
 }finally{await page.close();}
});

test('live dismissal changes update native behavior without reopening the modal',async()=>{
 const page=await newPage();
 try {
  await open(page,'failed');
  await page.locator('#failed').evaluate(n=>{n.dataset.dialogDismissible='true';});
  await page.waitForFunction(()=>document.querySelector('#failed').closedBy==='any');
  await page.mouse.click(5,5);await page.waitForFunction(()=>!document.querySelector('#failed').open);
  await open(page);
  await page.locator('#connection').evaluate(n=>{n.dataset.dialogDismissible='false';});
  await page.waitForFunction(()=>document.querySelector('#connection').closedBy==='none');
  await page.keyboard.press('Escape');await page.keyboard.press('Escape');await page.mouse.click(5,5);
  assert.equal(await page.locator('#connection').evaluate(n=>n.open),true);
  await page.locator('#leave').click();await page.waitForFunction(()=>!document.querySelector('#connection').open);
 }finally{await page.close();}
});

test('scrolling a modal or its backdrop does not move the underlying page',async()=>{
 const page=await newPage({viewport:{width:800,height:400}});
 try {
  await page.evaluate(()=>{document.body.style.height='3000px';});
  await open(page,'long');
  await page.mouse.move(400,200);await page.mouse.wheel(0,2000);
  await page.waitForFunction(()=>{const d=document.querySelector('#long');return d.scrollTop>0;});
  await page.mouse.wheel(0,1000);
  await page.mouse.move(5,5);await page.mouse.wheel(0,1000);
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(()=>scrollY),0);
 }finally{await page.close();}
});

test('explicit and native autofocus targets, native form close, empty dialogs and return-focus overrides work',async()=>{
 const page=await newPage();
 try {
  await page.locator('#show').focus();await open(page,'explicit');assert.equal(await page.evaluate(()=>document.activeElement.id),'choice');
  await page.keyboard.press('Escape');await open(page,'autofocus');assert.equal(await page.evaluate(()=>document.activeElement.id),'auto-choice');
  await page.keyboard.press('Escape');await open(page,'form');await page.locator('#form-close').click();
  await page.waitForFunction(()=>!document.querySelector('#form').open);
  assert.equal(await page.locator('#form').evaluate(n=>n.returnValue),'confirmed');
  await open(page,'empty');assert.equal(await page.locator('#empty').evaluate(n=>n.matches(':modal')),true);
  await page.keyboard.press('Escape');
  await open(page,'connection',{returnFocus:'fallback'});
  await page.locator('#show').evaluate(n=>n.remove());await page.locator('#leave').click();
  await page.waitForFunction(()=>document.activeElement.id==='fallback');
 }finally{await page.close();}
});

test('repeated initialization/open/close and immediate reopen do not duplicate listeners or steal focus',async()=>{
 const page=await newPage();
 try {
  await page.locator('#show').focus();await open(page);
  await page.evaluate(()=>{
   const d=document.querySelector('#connection');window.dialogAPI.initializeDialog(d);window.dialogAPI.initializeDialog(d);
   window.cancelCount=0;d.addEventListener('cancel',()=>window.cancelCount++);
   document.querySelector('#leave').focus();window.dialogAPI.openDialog(d);
  });
  assert.equal(await page.evaluate(()=>document.activeElement.id),'leave');
  await page.mouse.click(5,5);await page.waitForFunction(()=>!document.querySelector('#connection').open);
  assert.equal(await page.evaluate(()=>window.cancelCount),1);
  await page.evaluate(()=>{
   const d=document.querySelector('#connection');window.dialogAPI.openDialog(d);window.dialogAPI.closeDialog(d);window.dialogAPI.closeDialog(d);window.dialogAPI.openDialog(d);
  });
  await page.waitForTimeout(40);
  assert.equal(await page.locator('#connection').evaluate(n=>n.open&&n.matches(':modal')),true);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'connection-panel-title');
  await page.locator('#leave').click();await page.waitForFunction(()=>document.activeElement.id==='show');
 }finally{await page.close();}
});

test('narrow and short viewports keep the modal centered, scrollable and keyboard reachable; reduced motion stops only spinner',async()=>{
 const page=await newPage({viewport:{width:320,height:380},reducedMotion:'reduce'});
 try {
  await loadFonts(page);await page.locator('#show').click();
  const before=await page.locator('#connection').boundingBox();
  assert.equal(before.width,288);assert.ok(before.x>=16&&before.y>=16);assert.ok(before.height<=348);
  assert.equal(await page.locator('#connection').evaluate(n=>n.getAnimations({subtree:true}).length),0);
  await page.keyboard.press('Escape');await open(page,'long');
  const long=await page.locator('#long').boundingBox();assert.ok(long.height<=348);
  assert.equal(await page.locator('#long').evaluate(n=>n.scrollHeight>n.clientHeight),true);
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'long-close');
  const action=await page.locator('#long-close').boundingBox();assert.ok(action.y>=0&&action.y+action.height<=380);
  await page.keyboard.press('Enter');await page.waitForFunction(()=>!document.querySelector('#long').open);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }finally{await page.close();}
});


test('actual showcase spacing styles do not override modal centering; both examples and retry switching work',async()=>{
 const page=await newPage();
 try {
  await page.goto(base+'showcase/index.html',{waitUntil:'networkidle'});await loadFonts(page);
  for(const id of ['dialog-connection','dialog-failed']) {
   const trigger=page.locator('[data-dialog-demo-open="'+id+'"]');
   await trigger.click();
   const centered=await page.locator('#'+id).evaluate(n=>{const r=n.getBoundingClientRect();return Math.abs(r.x+r.width/2-innerWidth/2)<1&&Math.abs(r.y+r.height/2-innerHeight/2)<1;});
   assert.equal(centered,true,id+' centers on actual showcase');
   await page.keyboard.press('Escape');assert.equal(await trigger.evaluate(n=>n===document.activeElement),true);
  }
  await page.locator('[data-dialog-demo-open="dialog-failed"]').click();
  await page.locator('[data-dialog-demo-retry]').click();
  assert.equal(await page.locator('#dialog-failed').evaluate(n=>n.open),false);
  assert.equal(await page.locator('#dialog-connection').evaluate(n=>n.matches(':modal')),true);
  await page.locator('#dialog-connection [data-dialog-demo-close]').click();
  await page.waitForFunction(()=>document.activeElement.getAttribute('data-dialog-demo-open')==='dialog-failed');
  await page.setViewportSize({width:320,height:400});
  await page.locator('[data-dialog-demo-open="dialog-connection"]').click();
  const centered=await page.locator('#dialog-connection').evaluate(n=>{const r=n.getBoundingClientRect();return Math.abs(r.x+r.width/2-innerWidth/2)<1&&Math.abs(r.y+r.height/2-innerHeight/2)<1;});
  assert.equal(centered,true);
 }finally{await page.close();}
});
