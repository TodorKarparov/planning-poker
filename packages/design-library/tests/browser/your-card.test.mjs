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
  fixture = await realpath(await mkdtemp(join(parent, 'your-card-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import YourCard from '../components/YourCard.astro';
---
<html lang="en"><head><meta charset="utf-8"/><title>YourCard browser fixture</title></head>
<body style="margin:32px;background:white"><form id="test-form" style="display:flex;align-items:start;gap:64px">
<button type="button" id="before">Before</button>
{(['lg','sm'] as const).map(size => <YourCard id={size} size={size} aria-controls="deck" aria-describedby="external" name="vote" data-test="forwarded" class="caller-class" />)}
<YourCard id="custom" disabled={false} value={0} aria-label="Custom name" />
<YourCard id="submit" disabled={false} value={13} type="submit" name="vote" />
<button id="after" type="button">After</button>
</form><p id="external">External description</p><div id="deck" hidden></div>
<script>
import { updateYourCard } from '../components/your-card';
Object.assign(window, { updateTestCard(id, state) { updateYourCard(document.getElementById(id), state); } });
</script>
<script is:inline>
window.clicks = 0; window.submissions = [];
document.querySelector('#test-form').addEventListener('click', event => { if(event.target.closest('.pp-your-card__button')) window.clicks++; });
document.querySelector('#test-form').addEventListener('submit', event => { event.preventDefault();window.submissions.push(Object.fromEntries(new FormData(event.target,event.submitter))); });
</script></body></html>`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  const directory = join(fixture, 'dist');
  server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = resolve(directory, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(directory + sep)) { response.writeHead(403).end(); return; }
      const type = file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'text/html';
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
  await page.waitForFunction(() => typeof window.updateTestCard === 'function');
  return page;
}
async function update(page, id, state) { await page.evaluate(({id,state}) => window.updateTestCard(id,state), {id,state}); }
function assertFixed(samples) {
  for (const sample of samples) {
    assert.deepEqual(sample.button, samples[0].button, 'button must remain anchored at every animation frame');
    assert.deepEqual(sample.root, samples[0].root, 'external dimensions must remain fixed');
    assert.deepEqual(sample.face, samples[0].face, 'artwork footprint must remain fixed');
    assert.deepEqual(sample.artwork, samples[0].artwork, 'actual question-mark/numbered artwork must remain anchored');
  }
}
for (const size of ['lg','sm']) {
  test(`${size}: card rectangles remain fixed before, during and after availability and artwork transitions`, async () => {
    const page = await newPage();
    try {
      const result = await page.evaluate(async id => {
        const button = document.getElementById(id), root = button.closest('[data-your-card]');
        const rect = element => { const r=element.getBoundingClientRect();return [r.x,r.y,r.width,r.height]; };
        const sample = () => ({button:rect(button),root:rect(root),face:rect(button.querySelector('[data-your-card-face]')),artwork:rect(button.querySelector('[data-your-card-face]').firstElementChild),labelY:root.querySelector('[data-your-card-label]').getBoundingClientRect().y,opacity:Number(getComputedStyle(root.querySelector('[data-your-card-hint]')).opacity)});
        const changes = [{disabled:false},{value:0},{value:13},{disabled:true},{value:null},{disabled:false},{disabled:true}];
        const groups = [];
        for (const change of changes) {
          const samples = [sample()];
          window.updateTestCard(id,change);
          const start=performance.now();
          do { await new Promise(requestAnimationFrame);samples.push(sample()); } while(performance.now()-start<260);
          groups.push(samples);
        }
        return groups;
      }, size);
      assertFixed(result.flat());
      assert.deepEqual(result[0][0].button.slice(2), size==='lg'?[140,200]:[120,170]);
      assert.deepEqual(result[0][0].root.slice(2), size==='lg'?[168,250]:[120,238]);
      const enabling = result[0];
      assert.equal(enabling[0].opacity,1);assert.equal(enabling.at(-1).opacity,0);
      assert.ok(enabling.some(s=>s.opacity>0 && s.opacity<1), 'fade has real intermediate frames');
      assert.equal(enabling.at(-1).labelY-enabling[0].labelY,size==='lg'?22:40);
      assert.ok(enabling.some(s=>s.labelY>enabling[0].labelY && s.labelY<enabling.at(-1).labelY),'label moves smoothly');
      const disabling = result[3];
      assert.equal(disabling.at(-1).opacity,1);
      assert.ok(disabling.at(-1).labelY<disabling[0].labelY);
    } finally { await page.close(); }
  });

  test(`${size}: native updates preserve button identity, focus, listeners, artwork and accessibility`, async () => {
    const page = await newPage();
    try {
      const card=page.locator(`#${size}`);
      assert.equal(await card.getAttribute('type'),'button');
      assert.equal(await card.getAttribute('name'),'vote');
      assert.equal(await card.getAttribute('data-test'),'forwarded');
      assert.match(await card.getAttribute('class'),/caller-class/);
      assert.equal(await card.getAttribute('aria-describedby'),`external ${size}-hint`);
      assert.equal(await card.isDisabled(),true);
      await update(page,size,{disabled:false});
      assert.equal(await card.getAttribute('aria-describedby'),'external');
      await card.evaluate(node=>{window.originalYourCard=node;node.addEventListener('click',()=>window.retainedListener=true);});
      await card.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
      assert.equal(await card.evaluate(n=>n.matches(':focus-visible')),true);
      const before=await card.boundingBox();
      for(const value of [0,1,2,3,5,8,13,21,34,null]) {
        await update(page,size,{value});
        assert.equal(await card.evaluate(node=>node===window.originalYourCard && document.activeElement===node),true);
        assert.deepEqual(await card.boundingBox(),before);
        if(value!==null) {
          assert.deepEqual(await card.locator('[data-your-card-face] text').allTextContents(),[String(value),String(value),String(value)]);
          assert.equal(await card.locator('[data-your-card-face] .pp-card-artwork').getAttribute('data-artwork-context'),'your-card');
          assert.equal(await card.locator('[data-your-card-face] .pp-card-artwork').evaluate(n=>getComputedStyle(n).boxShadow),'none');
        } else assert.equal(await card.locator('[data-your-card-face]').innerText(),'?');
      }
      await update(page,size,{value:0});
      assert.equal(await card.getAttribute('aria-label'),'Your card: 0. Change your vote.');
      await page.keyboard.press('Space');await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>window.retainedListener),true);
      assert.equal(await page.evaluate(()=>window.clicks),2);
      assert.deepEqual(await page.evaluate(()=>window.submissions),[]);
      assert.equal(await card.getAttribute('aria-expanded'),'false');
      assert.equal(await card.getAttribute('aria-controls'),'deck');
      assert.equal(await card.getAttribute('aria-pressed'),null);
      await update(page,size,{disabled:true});
      assert.equal(await card.getAttribute('aria-label'),'Your card: 0.');
      assert.deepEqual(await card.locator('[data-your-card-face] text').allTextContents(),['0','0','0']);
      await card.evaluate(n=>n.click());assert.equal(await page.evaluate(()=>window.clicks),2);
      await update(page,size,{value:null});
      const face=card.locator('.pp-your-card__question');
      const colors=await face.evaluate(n=>{const c=getComputedStyle(n);return [c.backgroundColor,c.borderColor,c.color,c.borderWidth,c.borderRadius,c.fontSize]});
      assert.deepEqual(colors,['rgb(238, 237, 248)','rgb(212, 210, 212)','rgb(98, 98, 106)','1px','6px','48px']);
      await update(page,size,{disabled:false});
      assert.deepEqual(await face.evaluate(n=>[getComputedStyle(n).backgroundColor,getComputedStyle(n).borderColor]),['rgb(239, 236, 255)','rgb(198, 191, 233)']);
      await assert.rejects(update(page,size,{value:99}),/Unsupported card value/);
      assert.equal(await card.getAttribute('data-your-card-value'),'');
      await update(page,'custom',{value:21});
      assert.equal(await page.locator('#custom').getAttribute('aria-label'),'Custom name');
      await page.locator('#submit').click();
      assert.deepEqual(await page.evaluate(()=>window.submissions),[{vote:'13'}]);
    } finally { await page.close(); }
  });

  test(`${size}: reduced motion removes transitions while preserving the anchor`, async () => {
    const page=await newPage({reducedMotion:'reduce'});
    try {
      const card=page.locator(`#${size}`),before=await card.boundingBox();
      await update(page,size,{disabled:false,value:0});
      assert.deepEqual(await card.boundingBox(),before);
      const root=card.locator('..');
      assert.equal(await root.locator('[data-your-card-label]').evaluate(n=>getComputedStyle(n).transitionDuration),'0s');
      const label = root.locator('[data-your-card-label]');
      const hint = root.locator('[data-your-card-hint]');
      assert.equal(await hint.evaluate(n=>getComputedStyle(n).opacity),'0');
      const votingLabel = await label.boundingBox();
      await hint.evaluate(node => node.textContent = '');
      await update(page,size,{disabled:true});
      assert.equal(await hint.getAttribute('aria-hidden'),'true');
      assert.equal(await hint.isVisible(),false);
      assert.equal(await card.getAttribute('aria-describedby'),'external');
      assert.deepEqual(await label.boundingBox(),votingLabel);
      assert.deepEqual(await card.boundingBox(),before);
      await hint.evaluate(node => node.textContent = 'Reconnect');
      await update(page,size,{disabled:true});
      assert.equal(await hint.isVisible(),true);
      assert.equal(await card.getAttribute('aria-describedby'),`external ${size}-hint`);
    } finally {await page.close();}
  });
}
