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
  fixture = await realpath(await mkdtemp(join(parent, 'information-pill-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import InformationPill from '../components/InformationPill.astro';
---
<html lang="en"><head><meta charset="utf-8"/><title>InformationPill fixture</title></head><body style="margin:32px;font-family:Poppins,sans-serif">
<button id="before">Before</button>
<div><InformationPill id="reference">Information Pill</InformationPill></div>
<div><InformationPill id="short">Pick your card</InformationPill></div>
<div><InformationPill id="long">Waiting for host to start voting</InformationPill></div>
<div id="narrow" style="width:160px"><InformationPill id="wrapped">Waiting for others to vote</InformationPill></div>
<div id="unbroken" style="width:100px"><InformationPill id="word">Supercalifragilisticexpialidocious</InformationPill></div>
<div style="background:#efecff;padding:24px"><InformationPill id="background">Waiting for others to vote</InformationPill></div>
<InformationPill id="native-hidden" hidden>Hidden</InformationPill>
<button id="after">After</button>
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
test('Small pill matches Figma typography, proportions, transparent fill and exact SVG dash geometry',async()=>{
  const page=await newPage();
  try {
    const styles=await page.locator('#reference').evaluate(n=>{
      const css=getComputedStyle(n),text=n.querySelector('.pp-information-pill__text'),type=getComputedStyle(text),rect=n.querySelector('rect'),stroke=getComputedStyle(rect),box=n.getBoundingClientRect(),outline=n.querySelector('.pp-information-pill__border').getBoundingClientRect(),shape=rect.getBBox(),textBox=text.getBoundingClientRect();
      return {width:box.width,height:box.height,padding:[css.paddingLeft,css.paddingTop,css.paddingRight,css.paddingBottom],background:css.backgroundColor,radius:css.borderRadius,border:css.borderWidth,type:[type.fontFamily,type.fontSize,type.fontWeight,type.lineHeight,type.letterSpacing,type.textTransform,type.color],dash:[stroke.stroke,stroke.strokeWidth,stroke.strokeDasharray,stroke.strokeLinecap,stroke.fill],radiusXY:[stroke.rx,stroke.ry],shape:[shape.x,shape.y,shape.width,shape.height],outline:[outline.x-box.x,outline.y-box.y,outline.width,outline.height],textX:textBox.x-box.x,textWidth:textBox.width};
    });
    assert.equal(styles.height,52);assert.deepEqual(styles.padding,['28px','8px','28px','8px']);assert.equal(styles.border,'2px');assert.equal(styles.radius,'64px');assert.equal(styles.background,'rgba(0, 0, 0, 0)');
    assert.match(styles.type[0],/Poppins/);assert.deepEqual(styles.type.slice(1),['16px','500','24px','0.48px','uppercase','rgb(32, 26, 64)']);
    assert.deepEqual(styles.dash,['rgb(150, 137, 214)','2px','6px, 6px','butt','none']);
    assert.deepEqual(styles.outline,[0,0,styles.width,styles.height]);assert.deepEqual(styles.shape,[1,1,styles.width-2,styles.height-2]);
    assert.equal(styles.textX,30);assert.ok(Math.abs(styles.width-styles.textWidth-60)<.1);
    const radius=await page.locator('#reference rect').evaluate(n=>n.getPointAtLength(0).x-1);
    assert.equal(radius,25);
    const dimensions=await Promise.all(['short','long'].map(id=>page.locator('#'+id).boundingBox()));
    assert.ok(dimensions[0].width<dimensions[1].width);assert.equal(dimensions[0].height,52);assert.equal(dimensions[1].height,52);
  }finally{await page.close();}
});
test('narrow containers wrap without overflow, retain padding and recalculate the round dashed border',async()=>{
  const page=await newPage();
  try {
    for(const id of ['wrapped','word']) {
      const p=page.locator('#'+id);
      const m=await p.evaluate(n=>{const r=n.getBoundingClientRect(),parent=n.parentElement.getBoundingClientRect(),text=n.querySelector('.pp-information-pill__text').getBoundingClientRect(),rect=n.querySelector('rect');return {width:r.width,height:r.height,parentWidth:parent.width,scroll:n.scrollWidth,textWidth:text.width,rectWidth:rect.getBBox().width,rectHeight:rect.getBBox().height,rx:rect.getPointAtLength(0).x-1,ry:parseFloat(getComputedStyle(rect).ry)};});
      assert.ok(m.width<=m.parentWidth);assert.ok(m.height>52);assert.ok(m.textWidth<=m.width-60+.1);assert.equal(m.rectWidth,m.width-2);assert.equal(m.rectHeight,m.height-2);assert.equal(m.rx,m.ry);assert.equal(m.rx,Math.min(63,m.width/2-1,m.height/2-1));
    }
    await page.setViewportSize({width:240,height:900});
    await page.locator('#narrow').evaluate(n=>n.style.width='100%');
    assert.ok((await page.locator('#wrapped').boundingBox()).width<=176);
  }finally{await page.close();}
});
test('pill has no button interaction or focus stop, and remains transparent over the room background',async()=>{
  const page=await newPage();
  try {
    const pill=page.locator('#short');const before=await pill.evaluate(n=>({color:getComputedStyle(n).color,background:getComputedStyle(n).backgroundColor,shadow:getComputedStyle(n).boxShadow}));
    await pill.hover();await page.mouse.down();
    assert.deepEqual(await pill.evaluate(n=>({color:getComputedStyle(n).color,background:getComputedStyle(n).backgroundColor,shadow:getComputedStyle(n).boxShadow})),before);
    await page.mouse.up();await page.locator('#before').focus();await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'after');
    assert.equal(await page.getByRole('button').count(),2);
    assert.equal(await pill.getAttribute('aria-live'),null);assert.equal(await pill.getAttribute('role'),null);
    assert.equal(await page.locator('#background').evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)');
    assert.equal(await page.locator('#native-hidden').isVisible(),false);
  }finally{await page.close();}
});
