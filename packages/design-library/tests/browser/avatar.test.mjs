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
  fixture = await realpath(await mkdtemp(join(parent, 'avatar-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import Avatar from '../components/Avatar.astro';
const states=[{voted:false,revealed:false},{voted:true,revealed:false},{voted:true,revealed:true,value:0},{voted:false,revealed:true}];
---
<html lang="en"><head><meta charset="utf-8"/><title>Avatar fixture</title></head><body style="margin:48px;background:white">
{(['lg','sm'] as const).map(size => <section style="display:flex;flex-wrap:wrap;align-items:start;gap:56px;margin-block:48px">
<Avatar id={'empty-'+size} size={size} />
{[false,true].map(currentUser => [false,true].map(host => states.map((state,i) =>
 <Avatar id={size+'-'+currentUser+'-'+host+'-'+i} size={size} name="Name" initial="N" currentUser={currentUser} host={host} {...state} />)))}
<Avatar id={'long-'+size} size={size} name="Alexandria Montgomery Extremely Long Participant Name" />
<Avatar id={'word-'+size} size={size} name="Supercalifragilisticexpialidocious" />
</section>)}
<Avatar id="custom" name="Nora" aria-label="Custom name" data-custom="forwarded" class="caller" />
<script>
import { updateAvatar, updateAvatars } from '../components/avatar';
Object.assign(window, { updateTestAvatar(id, state, options) { updateAvatar(document.getElementById(id), state, options); }, updateTestAvatars(updates, options) { updateAvatars(updates.map(({id,presentation})=>({element:document.getElementById(id),presentation})),options); } });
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
  await page.waitForFunction(() => typeof window.updateTestAvatar === 'function');
  return page;
}
async function update(page, id, state) { await page.evaluate(({id,state}) => window.updateTestAvatar(id,state), {id,state}); }
for (const size of ['lg','sm']) {
  test(`${size}: all static variants match Figma geometry, typography, colors and corrected border semantics`, async () => {
    const page=await newPage();
    try {
      for(const current of [false,true]) for(const host of [false,true]) for(let state=0;state<4;state++) {
        const root=page.locator(`#${size}-${current}-${host}-${state}`);
        const style=await root.evaluate(n=>{
          const c=n.querySelector('.pp-avatar__surface'),p=n.querySelector('[data-avatar-portrait]'),g=n.querySelector('[data-avatar-glyph]'),b=n.querySelector('.pp-avatar__border'),f=n.querySelector('.pp-avatar__crown-frame'),label=n.querySelector('[data-avatar-name]');
          const css=getComputedStyle(g),surface=getComputedStyle(c),border=getComputedStyle(b),r=p.getBoundingClientRect(),cr=f.getBoundingClientRect(),lr=label.getBoundingClientRect();
          return {diameter:[r.width,r.height],font:[css.fontSize,css.fontWeight,css.lineHeight,css.fontFamily],color:css.color,fill:surface.backgroundColor,border:[border.visibility,border.borderWidth,border.borderColor],glyph:g.textContent,name:label.textContent,gap:lr.y-r.bottom,caption:[lr.width,lr.height],crown:[getComputedStyle(f).visibility,cr.x-r.x,cr.y-r.y,cr.width,cr.height],motion:[css.animationName,css.transitionDuration]};
        });
        assert.deepEqual(style.diameter,size==='lg'?[80,80]:[60,60]);
        assert.deepEqual(style.font.slice(0,3),[size==='lg'?'32px':'28px','700','36px']);
        assert.match(style.font[3],/Poppins/);
        assert.equal(style.fill,current?'rgb(147, 129, 255)':'rgb(239, 236, 255)');
        assert.equal(style.color,current?'rgb(252, 253, 253)':'rgb(32, 26, 64)');
        assert.deepEqual(style.border,[state===1||state===2?'visible':'hidden','3px','rgb(147, 129, 255)']);
        assert.equal(style.glyph,['N','N','0','-'][state]);assert.equal(style.name,'Name');
        assert.equal(style.gap,8);assert.deepEqual(style.caption,size==='lg'?[110,36]:[90,36]);
        assert.deepEqual(style.crown,[host?'visible':'hidden',...(size==='lg'?[16,-34,48,48]:[12,-24,36,36])]);
        assert.deepEqual(style.motion,['none','0s']);
        if(host) {
          const image=root.locator('[data-avatar-crown]');
          const props=await image.evaluate(async n=>{await n.decode();const r=n.getBoundingClientRect();return {w:r.width,h:r.height,src:n.src,filter:getComputedStyle(n).filter};});
          const edge=size==='lg'?48:36;
          assert.deepEqual([props.w,props.h], [edge,edge]);assert.match(props.src,/\.svg$/);assert.equal(props.filter,'drop-shadow(rgba(0, 0, 0, 0.25) 0px 4px 2px)');
        }
      }
      const empty=page.locator(`#empty-${size}`);
      assert.equal(await empty.locator('.pp-avatar__surface').first().evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(238, 237, 248)');
      assert.equal(await empty.getAttribute('aria-hidden'),'true');
    } finally {await page.close();}
  });

  test(`${size}: all host crowns stay transparent and sharp at normal and 200% zoom on a 2x display`, async () => {
    const page=await newPage({deviceScaleFactor:2});
    try {
      for(const zoom of [1,2]) {
        await page.evaluate(zoom=>document.body.style.zoom=String(zoom),zoom);
        for(const current of [false,true]) {
          const root=page.locator(`#${size}-${current}-true-0`);
          const actual=await root.locator('[data-avatar-crown]').evaluate(async n=>{
            await n.decode();const css=getComputedStyle(n),frame=getComputedStyle(n.parentElement),rect=n.getBoundingClientRect();
            const canvas=document.createElement('canvas');canvas.width=rect.width*devicePixelRatio;canvas.height=rect.height*devicePixelRatio;
            const context=canvas.getContext('2d');context.drawImage(n,0,0,canvas.width,canvas.height);const {data}=context.getImageData(0,0,canvas.width,canvas.height);
            const alpha=data.filter((_,i)=>i%4===3);
            return {size:[rect.width,rect.height],opaque:alpha.includes(255),partial:alpha.some(a=>a>0&&a<255),background:[css.backgroundColor,frame.backgroundColor],shadow:css.filter,boxShadow:css.boxShadow,offset:[css.left,css.top],corners:[3,(canvas.width-1)*4+3,((canvas.height-1)*canvas.width)*4+3,(canvas.width*canvas.height-1)*4+3].map(i=>data[i])};
          });
          const edge=size==='lg'?48:36;
          assert.deepEqual(actual.size,[edge*zoom,edge*zoom]);
          assert.ok(actual.opaque && actual.partial, 'crown has visible artwork and antialiased edges');
          assert.deepEqual(actual.background,['rgba(0, 0, 0, 0)','rgba(0, 0, 0, 0)']);
          assert.deepEqual(actual.corners,[0,0,0,0]);
          assert.deepEqual(actual.offset,['0px','0px']);
          assert.equal(actual.boxShadow,'none');
          assert.equal(actual.shadow,'drop-shadow(rgba(0, 0, 0, 0.25) 0px 4px 2px)');
        }
      }
    } finally {await page.close();}
  });

  test(`${size}: two-line captions clamp overflow, preserve full accessible names and reserve equal height`, async () => {
    const page=await newPage();
    try {
      for(const id of [`long-${size}`,`word-${size}`]) {
        const root=page.locator('#'+id),name=root.locator('[data-avatar-name]');
        const measured=await name.evaluate(n=>{const c=getComputedStyle(n);return {height:n.getBoundingClientRect().height,clamp:c.webkitLineClamp,wrap:c.overflowWrap,align:c.textAlign,overflow:c.overflow,font:[c.fontSize,c.fontWeight],full:n.textContent,title:n.title,scroll:n.scrollHeight};});
        assert.equal(measured.height,36);assert.equal(measured.clamp,'2');assert.equal(measured.wrap,'anywhere');assert.equal(measured.align,'center');assert.equal(measured.overflow,'hidden');assert.deepEqual(measured.font,['12px','400']);assert.equal(measured.title,measured.full);
        assert.ok((await root.getAttribute('aria-label')).includes(measured.full));
      }
      assert.ok(await page.locator(`#long-${size} [data-avatar-name]`).evaluate(n=>n.scrollHeight>n.clientHeight),'long names must overflow and be clamped');
    } finally {await page.close();}
  });

  test(`${size}: static browser updates preserve root, circle, caption and crown positions across states`, async () => {
    const page=await newPage();
    try {
      const id=`${size}-false-true-0`,root=page.locator('#'+id);
      const measure=()=>root.evaluate(n=>[n,n.querySelector('[data-avatar-portrait]'),n.querySelector('[data-avatar-name]'),n.querySelector('.pp-avatar__crown-frame')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}));
      const before=await measure();await root.evaluate(n=>{window.avatarRoot=n;n.addEventListener('presentation-test',()=>window.listenerRetained=true);});
      for(const patch of [{voted:true},{revealed:true,value:0},{value:13},{value:34},{voted:false,value:null},{currentUser:true},{name:'A very long participant name that needs ellipsis'},{host:false},{name:''},{name:'Name',host:true,initial:'N',voted:false,revealed:false}]) {
        await update(page,id,patch);
        assert.deepEqual(await measure(),before);
        assert.equal(await root.evaluate(n=>n===window.avatarRoot),true);
        assert.equal(await root.evaluate(n=>n.getAnimations({subtree:true}).length),0);
      }
      await root.evaluate(n=>n.dispatchEvent(new Event('presentation-test')));
      assert.equal(await page.evaluate(()=>window.listenerRetained),true);
      await assert.rejects(update(page,id,{voted:true,revealed:true,value:null}),/requires a value/);
      assert.equal(await root.getAttribute('data-avatar-voted'),'false');
      await assert.rejects(update(page,id,{value:99}),/Unsupported avatar value/);
      await update(page,'custom',{currentUser:true,name:'New full name'});
      assert.equal(await page.locator('#custom').getAttribute('aria-label'),'Custom name');
      assert.equal(await page.locator('#custom').getAttribute('data-custom'),'forwarded');
      assert.match(await page.locator('#custom').getAttribute('class'),/caller/);
    } finally {await page.close();}
  });
}

async function motionUpdate(page,id,state,options) { await page.evaluate(({id,state,options})=>window.updateTestAvatar(id,state,options),{id,state,options}); }
async function pauseAndSeek(page,id,time) {
  await page.locator('#'+id).evaluate((n,time)=>{for(const a of n.getAnimations({subtree:true})){a.pause();a.currentTime=time;}},time);
}
async function finishMotion(page,id) {
  await page.locator('#'+id).evaluate(async n=>{const main=n.getAnimations({subtree:true}).find(a=>a.effect.target.matches('[data-avatar-rotor], [data-avatar-progress]'));main.finish();await main.finished;await Promise.resolve();});
}
async function fixedFrames(page,id) {
  return page.locator('#'+id).evaluate(n=>[n,n.querySelector('[data-avatar-portrait]'),n.querySelector('[data-avatar-name]'),n.querySelector('.pp-avatar__crown-frame'),n.querySelector('[data-avatar-crown]')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}));
}
for(const size of ['lg','sm']) {
  test(`${size}: vote draws once from the top for 600ms ease-out, holds and clears without reversing`,async()=>{
    const page=await newPage();const id=`${size}-false-true-0`;
    try {
      const before=await fixedFrames(page,id);
      await motionUpdate(page,id,{voted:true},{motion:'vote',eventKey:'round1-vote'});
      await pauseAndSeek(page,id,0);
      const timing=await page.locator('#'+id).evaluate(n=>{
        const a=n.getAnimations({subtree:true})[0];window.savedVote=a;const c=n.querySelector('[data-avatar-progress]');return {duration:a.effect.getTiming().duration,easing:a.effect.getTiming().easing,from:a.effect.getKeyframes()[0].strokeDashoffset,to:a.effect.getKeyframes().at(-1).strokeDashoffset,transform:c.getAttribute('transform'),dash:getComputedStyle(c).strokeDashoffset};
      });
      assert.equal(timing.duration,600);assert.equal(timing.easing,'ease-out');assert.equal(parseFloat(timing.from),1);assert.equal(parseFloat(timing.to),0);assert.equal(timing.transform,size==='lg'?'rotate(-90 40 40)':'rotate(-90 30 30)');assert.equal(parseFloat(timing.dash),1);
      await pauseAndSeek(page,id,300);
      const dash=await page.locator('#'+id+' [data-avatar-progress]').evaluate(n=>parseFloat(getComputedStyle(n).strokeDashoffset));assert.ok(dash>0&&dash<1);
      assert.deepEqual(await fixedFrames(page,id),before);
      await motionUpdate(page,id,{voted:true},{motion:'vote',eventKey:'round1-vote'});
      await update(page,id,{voted:true});
      assert.equal(await page.locator('#'+id).evaluate(n=>n.getAnimations({subtree:true})[0]===window.savedVote),true);
      await finishMotion(page,id);
      assert.equal(await page.locator('#'+id).getAttribute('data-avatar-motion'),null);
      assert.equal(await page.locator('#'+id+' .pp-avatar__border').first().evaluate(n=>getComputedStyle(n).visibility),'visible');
      await update(page,id,{voted:false});
      assert.equal(await page.locator('#'+id).evaluate(n=>n.getAnimations({subtree:true}).length),0);
      assert.equal(await page.locator('#'+id+' .pp-avatar__border').first().evaluate(n=>getComputedStyle(n).visibility),'hidden');
      await motionUpdate(page,id,{voted:true},{motion:'vote',eventKey:'round1-vote'});
      assert.equal(await page.locator('#'+id).evaluate(n=>n.getAnimations({subtree:true}).length),0,'reused event key must not replay');
      await update(page,id,{voted:false});
      await motionUpdate(page,id,{voted:true},{motion:'vote',eventKey:'round2-vote'});
      await update(page,id,{voted:false,revealed:false,value:null});
      assert.equal(await page.locator('#'+id).evaluate(n=>n.getAnimations({subtree:true}).length),0,'new-round reset cancels immediately');
    }finally{await page.close();}
  });

  test(`${size}: three-turn reveal switches glyphs at the final edge and keeps outer frame, name and crown stationary`,async()=>{
    const page=await newPage();const id=`${size}-true-true-0`;
    try {
      const root=page.locator('#'+id);await update(page,id,{voted:true});const before=await fixedFrames(page,id);
      await motionUpdate(page,id,{revealed:true,value:0},{motion:'reveal',eventKey:'reveal0'});
      await pauseAndSeek(page,id,0);
      const timing=await root.evaluate(n=>{
        const main=n.getAnimations({subtree:true}).find(a=>a.effect.target.matches('[data-avatar-rotor]'));window.savedReveal=main;
        return {duration:main.effect.getTiming().duration,easing:main.effect.getTiming().easing,to:main.effect.getKeyframes().at(-1).transform,old:[...n.querySelectorAll('[data-avatar-old-glyph]')].map(g=>[g.textContent,getComputedStyle(g).opacity]),value:getComputedStyle(n.querySelector('[data-avatar-glyph]')).opacity};
      });
      assert.equal(timing.duration,900);assert.equal(timing.easing,'ease-in-out');assert.equal(timing.to,'rotateY(1080deg)');assert.deepEqual(timing.old,[['N','1'],['N','1']]);assert.equal(timing.value,'0');
      for(const time of [100,300,450,650,800]) {await pauseAndSeek(page,id,time);assert.deepEqual(await fixedFrames(page,id),before);}
      const edge=await root.evaluate(n=>{
        const all=n.getAnimations({subtree:true}),main=all.find(a=>a.effect.target.matches('[data-avatar-rotor]'));let lo=0,hi=900;
        for(let i=0;i<30;i++){const mid=(lo+hi)/2;main.currentTime=mid;if(main.effect.getComputedTiming().progress<11/12)lo=mid;else hi=mid;}
        const read=time=>{for(const a of all)a.currentTime=time;return {angle:main.effect.getComputedTiming().progress*1080,old:getComputedStyle(n.querySelector('[data-avatar-old-glyph]')).opacity,next:getComputedStyle(n.querySelector('[data-avatar-glyph]')).opacity};};
        return {before:read(lo-.1),after:read(hi+.1)};
      });
      assert.ok(Math.abs(edge.before.angle-990)<1);assert.ok(Math.abs(edge.after.angle-990)<1);assert.deepEqual([edge.before.old,edge.before.next],['1','0']);assert.deepEqual([edge.after.old,edge.after.next],['0','1']);
      await motionUpdate(page,id,{revealed:true,value:0},{motion:'reveal',eventKey:'reveal0'});
      assert.equal(await root.evaluate(n=>n.getAnimations({subtree:true}).some(a=>a===window.savedReveal)),true);
      await finishMotion(page,id);
      assert.equal(await root.locator('[data-avatar-glyph]').textContent(),'0');assert.equal(await root.evaluate(n=>n.getAnimations({subtree:true}).length),0);assert.deepEqual(await fixedFrames(page,id),before);
      for(const value of [13,34]) {await motionUpdate(page,id,{revealed:false},{motion:'none'});await motionUpdate(page,id,{revealed:true,value},{motion:'reveal',eventKey:'reveal'+value});await finishMotion(page,id);assert.equal(await root.locator('[data-avatar-glyph]').textContent(),String(value));}
    }finally{await page.close();}
  });

  test(`${size}: cancellation settles the newest state and invalid updates leave running motion intact`,async()=>{
    const page=await newPage();const id=`${size}-false-true-0`,root=page.locator('#'+id);
    try {
      await motionUpdate(page,id,{voted:true},{motion:'vote',eventKey:'vote'});
      await motionUpdate(page,id,{revealed:true,value:13},{motion:'reveal',eventKey:'reveal'});
      assert.equal(await root.getAttribute('data-avatar-motion'),'reveal');
      await assert.rejects(motionUpdate(page,id,{value:99},{}),/Unsupported avatar value/);
      assert.equal(await root.getAttribute('data-avatar-motion'),'reveal');
      await motionUpdate(page,id,{voted:false,revealed:false,value:null},{motion:'none'});
      assert.equal(await root.getAttribute('data-avatar-motion'),null);assert.equal(await root.locator('[data-avatar-glyph]').textContent(),'N');assert.equal(await root.evaluate(n=>n.getAnimations({subtree:true}).length),0);
      await update(page,id,{voted:true});await motionUpdate(page,id,{revealed:true,value:0},{motion:'reveal',eventKey:'reveal2'});
      await update(page,id,{value:34});
      assert.equal(await root.getAttribute('data-avatar-motion'),null);assert.equal(await root.locator('[data-avatar-glyph]').textContent(),'34');
      assert.equal(await root.locator('[data-avatar-rotor]').evaluate(n=>getComputedStyle(n).transform),'none');
      assert.equal(await root.locator('[data-avatar-glyph]').evaluate(n=>getComputedStyle(n).opacity),'1');
      await assert.rejects(motionUpdate(page,id,{revealed:false},{motion:'reveal'}),/eventKey/);
    }finally{await page.close();}
  });
}

test('batch reveal synchronizes all sizes/roles, includes non-voters and settles on reduced-motion changes',async()=>{
  const page=await newPage();
  try {
    const ids=['lg','sm'].flatMap(size=>[false,true].flatMap(current=>[false,true].map(host=>`${size}-${current}-${host}-0`)));
    const updates=ids.map((id,i)=>({id,presentation:{voted:i!==7}}));
    await page.evaluate(updates=>window.updateTestAvatars(updates),updates);
    const revealed=ids.map((id,i)=>({id,presentation:{revealed:true,value:i===7?null:i%2===0?0:13}}));
    await page.evaluate(updates=>window.updateTestAvatars(updates,{motion:'reveal',eventKey:'one-reveal'}),revealed);
    const clocks=await page.evaluate(ids=>ids.map(id=>document.getElementById(id).getAnimations({subtree:true}).find(a=>a.effect.target.matches('[data-avatar-rotor]')).startTime),ids);
    assert.equal(new Set(clocks).size,1);assert.equal(typeof clocks[0],'number');
    assert.equal(await page.locator('#'+ids[7]+' [data-avatar-glyph]').textContent(),'-');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelectorAll('[data-avatar-motion]').length===0);
    for(const id of ids) assert.equal(await page.locator('#'+id).evaluate(n=>n.getAnimations({subtree:true}).length),0);
    await page.evaluate(ids=>window.updateTestAvatars(ids.map(id=>({id,presentation:{voted:false,revealed:false,value:null}})),{motion:'none'}),ids);
    await page.evaluate(ids=>window.updateTestAvatars(ids.map(id=>({id,presentation:{voted:true}})),{motion:'vote',eventKey:'reduced-vote'}),ids);
    assert.equal(await page.locator('[data-avatar-motion]').count(),0);
    await page.evaluate(ids=>window.updateTestAvatars(ids.map(id=>({id,presentation:{revealed:true,value:0}})),{motion:'reveal',eventKey:'reduced-reveal'}),ids);
    assert.equal(await page.locator('[data-avatar-motion]').count(),0);
    assert.equal(await page.locator('#'+ids[0]+' [data-avatar-glyph]').textContent(),'0');
    await page.emulateMedia({reducedMotion:'no-preference'});assert.equal(await page.locator('[data-avatar-motion]').count(),0);
  }finally{await page.close();}
});
