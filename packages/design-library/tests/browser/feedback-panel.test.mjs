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
  fixture = await realpath(await mkdtemp(join(parent, 'feedback-panel-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import FeedbackPanel from '../components/FeedbackPanel.astro';
import LoadingSpinner from '../components/LoadingSpinner.astro';
import Button from '../components/Button.astro';
---
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>FeedbackPanel fixture</title></head><body style="margin:16px;font-family:Poppins,sans-serif">
<button id="before">Before</button>
<FeedbackPanel id="reference" title="Connection lost">
  Trying to reconnect.<br/>Please, wait...
  <LoadingSpinner slot="indicator" />
  <Button id="leave" slot="actions" size="sm" variant="secondary">Leave Room</Button>
</FeedbackPanel>
<FeedbackPanel id="row" title="Title">Description goes here. Explain what happened and present the user with possible solutions.
  <Fragment slot="actions"><Button id="cancel" size="sm" variant="secondary">Secondary Button</Button><Button id="retry" size="sm">Primary Button</Button></Fragment>
</FeedbackPanel>
<FeedbackPanel id="minimal" title="Title"><p>Description</p></FeedbackPanel>
<FeedbackPanel id="only" title="Title" />
<FeedbackPanel id="native" title="Room ended" headingLevel={1} class="custom" data-room="ended" aria-describedby="native-description">
  The room no longer exists.
  <Fragment slot="actions"><Button id="home" href="#destination" size="sm" variant="secondary">Go to Homepage</Button><Button id="action" size="sm">Try again</Button></Fragment>
</FeedbackPanel>
<div id="narrow-parent" style="width:240px;max-width:100%"><FeedbackPanel id="narrow" title="Your connection is unavailable">
  ALongUnbrokenIdentifierThatMustWrapWithoutOverflowingTheContainer
  <Fragment slot="actions"><Button size="sm" variant="secondary">Leave Room</Button><Button href="#destination" size="sm">Join another room</Button></Fragment>
</FeedbackPanel></div>
<FeedbackPanel id="hidden" title="Hidden" hidden />
<button id="after">After</button><div id="destination">Destination</div>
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
async function newPage(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, ...options });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}



async function loadFonts(page) {
  const loaded = await page.evaluate(async () => {
    await Promise.all([document.fonts.load('500 20px Poppins'), document.fonts.load('400 16px Poppins'), document.fonts.load('500 16px Poppins')]);
    await document.fonts.ready;
    return document.fonts.check('500 20px Poppins') && document.fonts.check('400 16px Poppins');
  });
  assert.equal(loaded, true);
}

test('FeedbackPanel matches Figma dimensions, padding, typography, colors, spinner centering and section gaps', async () => {
  const page = await newPage();
  try {
    await loadFonts(page);
    const actual = await page.locator('#reference').evaluate(root => {
      const r = root.getBoundingClientRect(), css = getComputedStyle(root);
      const title = root.querySelector('h2'), description = root.querySelector('.pp-feedback-panel__description');
      const indicator = root.querySelector('.pp-feedback-panel__indicator'), actions = root.querySelector('.pp-feedback-panel__actions');
      const box = element => {const b = element.getBoundingClientRect(); return {x:b.x,y:b.y,width:b.width,height:b.height,right:b.right,bottom:b.bottom};};
      const type = el => {const s = getComputedStyle(el); return [s.fontFamily, s.fontSize, s.fontWeight, s.lineHeight, s.color, s.textAlign];};
      return {size: [r.width,r.height], padding:[css.paddingTop,css.paddingRight,css.paddingBottom,css.paddingLeft],radius:css.borderRadius,background:css.backgroundColor,shadow:css.boxShadow,border:css.borderWidth,title:type(title),description:type(description),titleBox:box(title),descriptionBox:box(description),indicatorBox:box(indicator),actionsBox:box(actions),root:box(root)};
    });
    assert.deepEqual(actual.size, [545,306]);
    assert.deepEqual(actual.padding, ['24px','48px','24px','48px']);
    assert.equal(actual.radius, '20px'); assert.equal(actual.background,'rgb(252, 253, 253)');
    assert.equal(actual.shadow,'none'); assert.equal(actual.border,'0px');
    assert.deepEqual(actual.title, ['Poppins, sans-serif','20px','500','normal','rgb(32, 26, 64)','center']);
    assert.deepEqual(actual.description, ['Poppins, sans-serif','16px','400','24px','rgb(98, 98, 106)','center']);
    assert.equal(actual.titleBox.height,30); assert.equal(actual.descriptionBox.height,48);
    assert.equal(actual.descriptionBox.y-actual.titleBox.bottom,16);
    assert.equal(actual.indicatorBox.y-actual.descriptionBox.bottom,32);
    assert.equal(actual.actionsBox.y-actual.indicatorBox.bottom,32);
    assert.deepEqual([actual.indicatorBox.width,actual.indicatorBox.height],[48,48]);
    assert.equal(actual.indicatorBox.x+24, actual.root.x+272.5);
    assert.equal(actual.actionsBox.height,52);
    assert.equal(await page.locator('#minimal').evaluate(n=>n.getBoundingClientRect().height),118);
    assert.equal(await page.locator('#only').evaluate(n=>n.getBoundingClientRect().height),78);
    const row = await page.locator('#row .pp-feedback-panel__actions').evaluate(n=>{
      const children=[...n.children].map(c=>c.getBoundingClientRect());
      return {gap:getComputedStyle(n).gap, sameRow:children[0].y===children[1].y};
    });
    assert.equal(row.gap,'16px'); assert.equal(row.sameRow,true);
  } finally {await page.close();}
});

test('narrow parents and mobile viewports wrap content and actions without clipping or fixed-height panels', async () => {
  const page=await newPage();
  try {
    await loadFonts(page);
    for (const width of [240,192]) {
      await page.locator('#narrow-parent').evaluate((n,width)=>n.style.width=width+'px',width);
      const sizes=await page.locator('#narrow').evaluate(root=>{
        const r=root.getBoundingClientRect(), children=[...root.querySelectorAll('h2,.pp-feedback-panel__description,.pp-feedback-panel__actions > *')].map(n=>n.getBoundingClientRect());
        return {width:r.width,height:r.height, fits:children.every(c=>c.left>=r.left && c.right<=r.right), scroll:root.scrollWidth<=root.clientWidth, actions:children.slice(-2).map(c=>[c.y,c.bottom])};
      });
      assert.equal(sizes.width,width); assert.equal(sizes.fits,true); assert.equal(sizes.scroll,true);
      assert.ok(sizes.height>306); assert.ok(sizes.actions[1][0]>=sizes.actions[0][1]+16);
    }
    await page.setViewportSize({width:320,height:1000});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.equal(await page.locator('#reference').evaluate(n=>n.getBoundingClientRect().width),288);
    assert.ok(await page.locator('#reference').evaluate(n=>n.getBoundingClientRect().height)>=306);
  } finally {await page.close();}
});

test('slotted native links and buttons preserve keyboard focus, activation and application-owned behavior', async () => {
  const page=await newPage();
  try {
    const panel=page.getByRole('region',{name:'Room ended',exact:true});
    assert.equal(await panel.count(),1);
    assert.equal(await panel.getByRole('heading',{level:1,name:'Room ended'}).count(),1);
    assert.equal(await page.locator('#native').getAttribute('data-room'),'ended');
    assert.equal(await page.locator('#native').getAttribute('aria-describedby'),'native-description');
    assert.equal(await page.locator('#hidden').isVisible(),false);
    await page.locator('#retry').focus(); await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'home');
    assert.equal(await page.locator('#home').evaluate(n=>n.matches(':focus-visible')),true);
    // The fixture deliberately relies on native focus outlines, as production callers may.
    assert.notEqual(await page.locator('#home').evaluate(n=>getComputedStyle(n).outlineStyle),'none');
    await page.keyboard.press('Enter'); assert.equal(new URL(page.url()).hash,'#destination');
    await page.locator('#home').focus();await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'action');
    await page.locator('#action').evaluate(n=>{n.dataset.clicks='0';n.addEventListener('click',()=>n.dataset.clicks=String(Number(n.dataset.clicks)+1));});
    await page.keyboard.press('Space');assert.equal(await page.locator('#action').getAttribute('data-clicks'),'1');
    assert.equal(await page.locator('#action').getAttribute('type'),'button');
    for(const id of ['reference','minimal','native']) {
      assert.equal(await page.locator('#'+id).getAttribute('aria-live'),null);
      assert.equal(await page.locator('#'+id).getAttribute('role'),null);
      assert.equal(await page.locator('#'+id).getAttribute('tabindex'),null);
    }
    assert.equal(await page.locator('#reference .pp-loading-spinner').getAttribute('aria-hidden'),'true');
    await page.locator('#native').evaluate(n=>n.hidden=true);assert.equal(await page.locator('#native').isVisible(),false);
    await page.locator('#native').evaluate(n=>n.hidden=false);assert.equal(await page.locator('#native').isVisible(),true);
  } finally {await page.close();}
});

test('reduced motion leaves panel layout unchanged and its composed spinner static', async () => {
  const page=await newPage();
  try {
    await loadFonts(page);
    const before=await page.locator('#reference').boundingBox();
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await page.locator('#reference').evaluate(n=>n.getAnimations({subtree:true}).length),0);
    assert.deepEqual(await page.locator('#reference').boundingBox(),before);
  } finally {await page.close();}
});
