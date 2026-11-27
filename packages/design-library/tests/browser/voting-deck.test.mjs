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
  fixture = await realpath(await mkdtemp(join(parent, 'voting-deck-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import VotingDeck from '../components/VotingDeck.astro';
import YourCard from '../components/YourCard.astro';
---
<html lang="en"><head><meta charset="utf-8"/><title>VotingDeck fixture</title></head><body style="margin:24px">
<h1 id="fallback" tabindex="-1">Fallback</h1>
{(['lg','sm'] as const).map(size=><section style="display:flex;gap:24px;align-items:start;width:100%;">
<YourCard id={'trigger-'+size} size={size} disabled={false} aria-controls={'deck-'+size} />
<VotingDeck id={'deck-'+size} size={size} />
</section>)}
<script>
import { updateVotingDeck } from '../components/voting-deck';
import { updateYourCard } from '../components/your-card';
Object.assign(window, { requests: [], presentYourCard(size,value) {
updateYourCard(document.getElementById('trigger-'+size),{value});
}, requestDeck(id,state,options={}) {
const result=updateVotingDeck(document.getElementById('deck-'+id),state,{trigger:document.getElementById('trigger-'+id),fallbackFocus:document.getElementById('fallback'),focusOnOpen:true,...options});
window.requests.push(result);
void result.catch(() => {});
} });
</script></body></html>`);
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
  await page.waitForFunction(()=>typeof window.requestDeck==='function');
  return page;
}
async function request(page,size,state,options={}) { await page.evaluate(({size,state,options})=>window.requestDeck(size,state,options),{size,state,options}); }
async function seek(page,size,time) { await page.locator('#deck-'+size).evaluate((root,time)=>{for(const a of root.getAnimations({subtree:true})){a.pause();a.currentTime=time;}},time); }
async function finish(page,size) { await page.locator('#deck-'+size).evaluate(async root=>{const all=root.getAnimations({subtree:true});for(const a of all)a.finish();await Promise.allSettled(all.map(a=>a.finished));await Promise.resolve();}); }
async function frame(page,size) { return page.locator('#trigger-'+size).evaluate(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}); }
for(const size of ['lg','sm']) {
 test(`${size}: original deal-card offsets, 680ms duration, 55ms stagger, overshoot and final sizes`,async()=>{
  const page=await newPage();try{
   const before=await frame(page,size);await request(page,size,{open:true});await seek(page,size,0);
   const data=await page.locator('#deck-'+size).evaluate(root=>root.getAnimations({subtree:true}).map(a=>({index:Number(a.effect.target.dataset.deckIndex),timing:a.effect.getTiming(),frames:a.effect.getKeyframes(),origin:getComputedStyle(a.effect.target).transformOrigin})));
   assert.equal(data.length,9);
   for(const item of data){const i=item.index;assert.equal(item.timing.duration,680);assert.equal(item.timing.delay,i*55);assert.equal(item.frames[1].offset,.65);assert.equal(item.frames[0].easing,'cubic-bezier(0.16, 0.75, 0.25, 1)');assert.equal(item.frames[1].easing,'ease-out');assert.match(item.frames[0].transform,/scale\(.86\)|scale\(0.86\)/);}
   const startMatch = await page.locator('#deck-'+size).evaluate(root => root.getAnimations({subtree:true}).every(animation => {
    const i=Number(animation.effect.target.dataset.deckIndex);
    const actual=new DOMMatrix(getComputedStyle(animation.effect.target).transform);
    const expected=new DOMMatrix().translate(360-i*70,155).rotate((i-4)*1.5).scale(.86);
    return ['a','b','c','d','e','f'].every(key=>Math.abs(actual[key]-expected[key])<.0001);
   }));assert.equal(startMatch,true,'all nine cards use the exact archive spread/tilt/scale');
   const rect=await page.locator('#deck-'+size+' button').first().evaluate(n=>({w:n.offsetWidth,h:n.offsetHeight}));assert.deepEqual(rect,size==='lg'?{w:118,h:167}:{w:100,h:142});
   const keyframeMatch=await page.locator('#deck-'+size).evaluate(root=>{
    for(const a of root.getAnimations({subtree:true})) {a.pause();const i=Number(a.effect.target.dataset.deckIndex);a.currentTime=i*55+442;const actual=new DOMMatrix(getComputedStyle(a.effect.target).transform),expected=new DOMMatrix().translate(i<5?-5:5,-7).rotate((i-4)*1.5*-.12);for(const k of ['a','b','c','d','e','f'])if(Math.abs(actual[k]-expected[k])>.0001)return false;}return true;
   });assert.equal(keyframeMatch,true);assert.deepEqual(await frame(page,size),before);
   await finish(page,size);assert.equal(await page.locator('#deck-'+size).evaluate(n=>n.inert),false);assert.equal(await page.locator('#trigger-'+size).getAttribute('aria-expanded'),'true');assert.equal(await page.evaluate(()=>document.activeElement.dataset.card),'0');
   await page.locator('#deck-'+size+' button[data-card="5"]').click();assert.equal(await page.locator('#deck-'+size).getAttribute('data-deck-selected'),'');assert.equal(await page.locator('#deck-'+size).getAttribute('data-deck-open'),'true','component must not manage votes or close itself');
  }finally{await page.close();}
 });
 test(`${size}: original closeDeck uses 340ms, reversed 22ms stagger and its own exit geometry`,async()=>{
  const page=await newPage();try{
   const before=await frame(page,size);await request(page,size,{open:true,selectedValue:0},{animate:false});await request(page,size,{open:false});await seek(page,size,40);
   const closing=await page.locator('#deck-'+size).evaluate(root=>root.getAnimations({subtree:true}).map(a=>({i:Number(a.effect.target.dataset.deckIndex),rate:a.playbackRate,timing:a.effect.getTiming(),transform:getComputedStyle(a.effect.target).transform,frames:a.effect.getKeyframes()})));
   assert.equal(closing.length,9);
   for(const item of closing){
    assert.equal(item.rate,1);assert.equal(item.timing.duration,340);assert.equal(item.timing.delay,(8-item.i)*22);
    assert.equal(item.timing.easing,'cubic-bezier(0.4, 0, 0.65, 1)');assert.equal(item.frames.length,2);
    assert.equal(item.frames[1].opacity,'0');
    assert.equal(item.frames[1].transform,`translate(${(360-item.i*70)*.22}px, 130px) rotate(${Number(((item.i-4)*1.5*.65).toFixed(6))}deg) scale(0.92)`);
   }
   assert.equal(closing.find(a=>a.i===0).transform,'matrix(1, 0, 0, 1, 0, 0)');assert.notEqual(closing.find(a=>a.i===8).transform,'matrix(1, 0, 0, 1, 0, 0)');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'trigger-'+size);assert.equal(await page.locator('#deck-'+size).evaluate(n=>n.inert),true);
   assert.deepEqual(await frame(page,size),before);await finish(page,size);
   assert.equal(await page.locator('#deck-'+size+' [data-deck-group]').isVisible(),false);assert.deepEqual(await frame(page,size),before);assert.equal(await page.locator('#deck-'+size).getAttribute('data-deck-selected'),'0');
   await request(page,size,{open:true});await finish(page,size);assert.equal(await page.evaluate(()=>document.activeElement.dataset.card),'0');
  }finally{await page.close();}
 });
 test(`${size}: interrupted opening/closing replaces cancelled effects without jumps or stale hiding/focus`,async()=>{
  const page=await newPage();try{
   await request(page,size,{open:true});await seek(page,size,350);
   const result=await page.evaluate(size=>{
    const root=document.getElementById('deck-'+size),items=[...root.querySelectorAll('[data-deck-card]')];const read=()=>items.map(n=>[getComputedStyle(n).transform,getComputedStyle(n).opacity]);const before=read();window.requestDeck(size,{open:false});const closing=read();const objects=root.getAnimations({subtree:true});for(const a of objects){a.pause();a.currentTime=200;}const mid=read();window.requestDeck(size,{open:true});return {before,closing,mid,reopening:read(),cancelled:objects.every(a=>a.playState==='idle'),count:root.getAnimations({subtree:true}).length};
   },size);
   assert.deepEqual(result.before,result.closing);assert.deepEqual(result.mid,result.reopening);assert.equal(result.cancelled,true);assert.equal(result.count,9);
   await finish(page,size);const statuses=await page.evaluate(()=>Promise.all(Reflect.get(window, "requests")));assert.deepEqual(statuses,[false,false,true]);assert.equal(await page.locator('#deck-'+size).evaluate(n=>n.inert),false);assert.equal(await page.locator('#deck-'+size+' [data-deck-group]').isVisible(),true);
   await request(page,size,{open:false});await request(page,size,{open:true},{animate:false});assert.equal(await page.locator('#deck-'+size+' [data-deck-group]').isVisible(),true);
  }finally{await page.close();}
 });
 test(`${size}: selection-only and repeated updates do not restart; native disabled state and focus fallback work`,async()=>{
  const page=await newPage();try{
   await request(page,size,{open:true});await seek(page,size,300);
   await page.locator('#deck-'+size).evaluate(n=>window.originalAnimations=n.getAnimations({subtree:true}));
   await request(page,size,{open:true,selectedValue:13});assert.equal(await page.locator('#deck-'+size).evaluate(n=>n.getAnimations({subtree:true}).every(a=>window.originalAnimations.includes(a))),true);
   await finish(page,size);assert.equal(await page.evaluate(()=>document.activeElement.dataset.card),'13');
   await request(page,size,{selectedValue:null});assert.equal(await page.locator('#deck-'+size).getAttribute('data-deck-open'),'true');
   await page.locator('#trigger-'+size).evaluate(n=>n.disabled=true);await request(page,size,{disabled:true,open:false});assert.equal(await page.evaluate(()=>document.activeElement.id),'fallback');await finish(page,size);
   await request(page,size,{open:true},{animate:false});assert.equal(await page.locator('#deck-'+size+' button').first().isDisabled(),true);
   await request(page,size,{selectedValue:99});
   await assert.rejects(page.evaluate(()=>Reflect.get(window, "requests").at(-1)),/Unsupported deck value/);
  }finally{await page.close();}
 });
 test(`${size}: a trigger disabled by its fieldset returns deck focus to the enabled fallback`,async()=>{
  const page=await newPage();try{
   await request(page,size,{open:true,selectedValue:0},{animate:false});
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.card),'0');
   const disabled=await page.locator('#trigger-'+size).evaluate(button=>{
    const fieldset=document.createElement('fieldset');fieldset.disabled=true;
    const root=button.closest('[data-your-card]');root.before(fieldset);fieldset.append(root);
    return {property:button.disabled,effective:button.matches(':disabled')};
   });
   assert.deepEqual(disabled,{property:false,effective:true});
   await request(page,size,{open:false});
   assert.equal(await page.evaluate(()=>document.activeElement.id),'fallback');
   await finish(page,size);
   assert.equal(await page.locator('#deck-'+size).getAttribute('data-deck-selected'),'0');
   assert.equal(await page.locator('#deck-'+size+' [data-deck-group]').isVisible(),false);
  }finally{await page.close();}
 });
 test(`${size}: reduced motion is immediate initially and when toggled during a deal`,async()=>{
  const page=await newPage({reducedMotion:'reduce'});try{
   await request(page,size,{open:true,selectedValue:0});assert.equal(await page.locator('#deck-'+size).evaluate(n=>n.getAnimations({subtree:true}).length),0);assert.equal(await page.evaluate(()=>document.activeElement.dataset.card),'0');
   await request(page,size,{open:false});assert.equal(await page.locator('#deck-'+size+' [data-deck-group]').isVisible(),false);
   await page.emulateMedia({reducedMotion:'no-preference'});await request(page,size,{open:true});await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>!document.querySelector('[data-deck-motion]'));assert.equal(await page.locator('#deck-'+size).evaluate(n=>n.inert),false);
   await page.emulateMedia({reducedMotion:'no-preference'});await request(page,size,{open:false});await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>!document.querySelector('[data-deck-motion]'));assert.equal(await page.locator('#deck-'+size+' [data-deck-group]').isVisible(),false);
  }finally{await page.close();}
 });
}

for (const size of ['lg', 'sm']) {
  test(`${size}: real open/select/close/reopen cycles keep YourCard and artwork fixed on every frame`, async () => {
    const page = await newPage();
    try {
      const result = await page.evaluate(async size => {
        const trigger = document.getElementById('trigger-' + size);
        const root = trigger.closest('[data-your-card]');
        const face = trigger.querySelector('[data-your-card-face]');
        const frames = [];
        let sampling = true;
        const sample = () => {
          frames.push([root, trigger, face].map(node => {
            const rect = node.getBoundingClientRect();
            return [rect.x, rect.y, rect.width, rect.height];
          }));
          if (sampling) requestAnimationFrame(sample);
        };
        sample();
        const request = async state => {
          Reflect.get(window, 'requestDeck')(size, state);
          await Reflect.get(window, 'requests').at(-1);
        };
        await request({open: true});
        Reflect.get(window, 'presentYourCard')(size, 0);
        await request({selectedValue: 0, open: false});
        const closedValue = trigger.value;
        await request({open: true});
        const focusedValue = document.activeElement.dataset.card;
        Reflect.get(window, 'presentYourCard')(size, 13);
        await request({selectedValue: 13, open: false});
        sampling = false;
        return {frames, closedValue, focusedValue, finalValue: trigger.value, focus: document.activeElement.id};
      }, size);
      assert.ok(result.frames.length > 60, 'sample actual running animations across all transitions');
      for (const rects of result.frames) assert.deepEqual(rects, result.frames[0]);
      assert.equal(result.closedValue, '0');
      assert.equal(result.focusedValue, '0');
      assert.equal(result.finalValue, '13');
      assert.equal(result.focus, 'trigger-' + size);
    } finally {
      await page.close();
    }
  });
}

for (const size of ['lg', 'sm']) {
  test(`${size}: one real close has one advancing timeline per card, no opacity rebound or second sequence`, async () => {
    const page = await newPage();
    try {
      const result = await page.evaluate(async size => {
        const root = document.getElementById('deck-' + size);
        const request = async state => {
          Reflect.get(window, 'requestDeck')(size, state);
          await Reflect.get(window, 'requests').at(-1);
        };
        await request({open: true});
        const created = [];
        const visibleAtCancel = [];
        const Constructor = window.Animation;
        window.Animation = new Proxy(Constructor, {
          construct(target, args) {
            const animation = Reflect.construct(target, args);
            created.push(animation);
            const cancel = animation.cancel.bind(animation);
            animation.cancel = () => {
              visibleAtCancel.push(animation.effect.target.getClientRects().length > 0);
              cancel();
            };
            return animation;
          },
        });
        Reflect.get(window, 'requestDeck')(size, {open: false});
        const closing = Reflect.get(window, 'requests').at(-1);
        for (let i = 0; i < 8; i++) Reflect.get(window, 'requestDeck')(size, {open: false});
        const cards = [...root.querySelectorAll('[data-deck-card]')];
        const frames = [];
        const start = performance.now();
        while (performance.now() - start < 800) {
          await new Promise(requestAnimationFrame);
          const animations = root.getAnimations({subtree: true});
          frames.push({
            active: animations.length,
            timeline: animations.map(animation => Number(animation.currentTime)),
            opacity: cards.map(card => card.getClientRects().length ? Number(getComputedStyle(card).opacity) : 0),
            directions: animations.map(animation => animation.playbackRate),
            perCard: cards.map(card => card.getAnimations().length),
          });
        }
        await closing;
        window.Animation = Constructor;
        await request({open: true});
        return {frames, created: created.length, visibleAtCancel, reopened: !root.inert && !root.querySelector('[data-deck-group]').hidden};
      }, size);
      assert.equal(result.created, 9, 'a close creates exactly nine idle effects, with no second batch');
      assert.equal(result.reopened, true);
      assert.deepEqual(result.visibleAtCancel, Array(9).fill(false), 'closed cards are hidden before fill effects are cancelled');
      assert.ok(result.frames.some(frame => frame.active === 9));
      assert.equal(result.frames.at(-1).active, 0);
      for (let i = 0; i < result.frames.length; i++) {
        const current = result.frames[i], previous = result.frames[i - 1];
        assert.ok(current.active <= 9);
        assert.ok(current.perCard.every(count => count <= 1));
        assert.ok(current.directions.every(rate => rate === 1));
        if (previous) for (let card = 0; card < 9; card++) {
          assert.ok(current.opacity[card] <= previous.opacity[card] + .00001, 'a closing card never reappears');
          if (current.timeline.length && previous.timeline.length) {
            assert.ok(current.timeline[card] >= previous.timeline[card] - .01, 'close never restarts its clock');
          }
        }
      }
    } finally {
      await page.close();
    }
  });

  test(`${size}: responsive scrolling and resize preserve original motion, fixed layout and native focus`, async () => {
    const page = await newPage({viewport: {width: 390, height: 1000}});
    try {
      await page.addStyleTag({content: 'section {display:grid!important;grid-template-columns:minmax(0,1fr);gap:24px!important}'});
      const before = await frame(page, size);
      await request(page, size, {open: true});await seek(page, size, 200);
      const initial = await page.locator('#deck-'+size).evaluate(root => {
        Reflect.set(window,'beforeResize',root.getAnimations({subtree:true}));
        return root.getAnimations({subtree:true}).map(a=>a.effect.getKeyframes());
      });
      await page.setViewportSize({width:430,height:1000});
      const resized = await page.locator('#deck-'+size).evaluate(root => ({
        same:root.getAnimations({subtree:true}).every(a=>Reflect.get(window,'beforeResize').includes(a)),
        frames:root.getAnimations({subtree:true}).map(a=>a.effect.getKeyframes()),
        stage:root.querySelector('[data-deck-stage]'),
      }));
      assert.equal(resized.same,true);assert.deepEqual(resized.frames,initial);assert.equal(resized.stage,null);
      await finish(page,size);
      await page.locator('#deck-'+size+' [data-deck-viewport]').evaluate(node=>node.scrollLeft=node.scrollWidth);
      await request(page,size,{open:false});await finish(page,size);
      assert.deepEqual(await frame(page,size),before);
      await request(page,size,{open:true,selectedValue:34});await finish(page,size);
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.card),'34');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal(await page.locator('#deck-'+size).evaluate(root=>[...root.querySelectorAll('[data-deck-card]')].every(card=>getComputedStyle(card).animationName==='none')),true,'no competing CSS animation');
    } finally {await page.close();}
  });
}
