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
  fixture = await realpath(await mkdtemp(join(parent, 'button-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import Button from '../components/Button.astro';
---
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Button fixture</title></head><body style="margin:16px;font-family:Poppins,sans-serif">
<style>a {text-decoration:underline;color:inherit} .matrix {display:grid;gap:20px;justify-items:start}</style>
<div class="matrix">
{['primary','secondary'].map(variant => ['lg','sm'].map(size => <div style="display:flex;gap:24px"><Button id={'button-'+variant+'-'+size} variant={variant} size={size}>Action</Button><Button id={'link-'+variant+'-'+size} href="#destination" variant={variant} size={size}>Action</Button></div>))}
</div>
<form id="form">
  <Button id="default">Default</Button>
  <Button id="submit" type="submit" name="intent" value="save">Save</Button>
  <Button id="disabled" disabled>Disabled</Button>
  <fieldset disabled><Button id="fieldset-disabled">Unavailable</Button><Button id="fieldset-link" href="#destination">Still a link</Button></fieldset>
  <Button id="before">Before link</Button>
  <Button id="navigation" href="#destination" aria-label="Visit destination" data-navigation="destination">Navigate</Button>
  <Button id="after">After link</Button>
</form>
<Button id="external" form="form" type="submit" name="intent" value="external">External submit</Button>
<Button id="attributes" href="#destination" target="_self" rel="help" download="guide.txt" hreflang="en" referrerpolicy="no-referrer" class="custom" class:list={['extra']} data-purpose="help" aria-describedby="help">Help</Button>
<Button id="filtered" href="#destination" {...({disabled:true,'aria-disabled':'true',type:'submit',form:'form',formaction:'/wrong',name:'intent',value:'wrong'} as any)}>Link</Button>
<Button id="hidden-link" href="#destination" hidden>Hidden</Button>
<div id="help">Help information</div><div id="destination">Destination</div>
<script is:inline>
window.submissions=[];window.activations=0;
document.querySelector('#form').addEventListener('submit',event=>{event.preventDefault();window.submissions.push([...new FormData(event.target,event.submitter)]);});
document.querySelector('#navigation').addEventListener('click',()=>window.activations++);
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
async function newPage(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, ...options });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}




async function appearance(locator) {
  return locator.evaluate(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return {geometry:[r.width,r.height],padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft],radius:s.borderRadius,border:[s.borderWidth,s.borderColor],font:[s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight,s.letterSpacing,s.textTransform],color:s.color,fill:s.backgroundColor,image:s.backgroundImage,shadow:s.boxShadow,decoration:s.textDecorationLine};});
}
for(const variant of ['primary','secondary']) for(const size of ['lg','sm']) {
  test(`${variant} ${size}: anchors match buttons in default, actual hover, pressed and keyboard focus states`,async()=>{
    const page=await newPage();
    try {
      await page.evaluate(async()=>{await document.fonts.load('500 16px Poppins');await document.fonts.load('500 24px Poppins');await document.fonts.ready;});
      const button=page.locator('#button-'+variant+'-'+size),link=page.locator('#link-'+variant+'-'+size);
      await page.mouse.move(1400,850);
      const initial=await appearance(button);assert.deepEqual(await appearance(link),initial);
      assert.equal(initial.geometry[1],size==='lg'?80:52);assert.equal(initial.decoration,'none');
      await button.hover();const hover=await appearance(button);
      await link.hover();assert.deepEqual(await appearance(link),hover);assert.notEqual(hover.shadow,'none');
      await page.mouse.down();const linkPressed=await appearance(link);await page.mouse.up();
      await button.hover();await page.mouse.down();const buttonPressed=await appearance(button);await page.mouse.up();
      assert.deepEqual(linkPressed,buttonPressed);assert.match(linkPressed.shadow,/inset/);
      assert.deepEqual(buttonPressed.geometry,initial.geometry);
      await page.mouse.move(1400,850);assert.deepEqual(await appearance(link),initial);
      await button.focus();await page.keyboard.press('Tab');
      assert.equal(await link.evaluate(n=>n===document.activeElement && n.matches(':focus-visible')),true);
      assert.notEqual(await link.evaluate(n=>getComputedStyle(n).outlineStyle),'none');
      assert.equal(await link.getAttribute('role'),null);
    } finally {await page.close();}
  });
}

test('native links forward attributes, remain keyboard links and never submit forms or acquire disabled semantics',async()=>{
  const page=await newPage();
  try {
    const link=page.getByRole('link',{name:'Visit destination',exact:true});assert.equal(await link.count(),1);
    await page.locator('#before').focus();await page.keyboard.press('Tab');
    assert.equal(await link.evaluate(n=>n===document.activeElement),true);
    await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>window.activations),0);
    await page.keyboard.press('Enter');assert.equal(new URL(page.url()).hash,'#destination');
    assert.equal(await page.evaluate(()=>window.activations),1);assert.deepEqual(await page.evaluate(()=>window.submissions),[]);
    const attrs=page.locator('#attributes');
    for(const [key,value] of Object.entries({target:'_self',rel:'help',download:'guide.txt',hreflang:'en',referrerpolicy:'no-referrer','data-purpose':'help','aria-describedby':'help'})) assert.equal(await attrs.getAttribute(key),value);
    for(const value of ['custom','extra']) assert.ok((await attrs.getAttribute('class')).split(/\s+/).includes(value));
    for(const key of ['disabled','aria-disabled','type','form','formaction','name','value']) assert.equal(await page.locator('#filtered').getAttribute(key),null);
    assert.equal(await page.locator('#filtered').getAttribute('href'),'#destination');
    assert.equal(await page.locator('#hidden-link').isVisible(),false);
    await page.locator('#fieldset-link').click();assert.equal(new URL(page.url()).hash,'#destination');
    assert.deepEqual(await page.evaluate(()=>window.submissions),[]);
  } finally {await page.close();}
});

test('existing default, explicit submit, external form association and native disabled button behavior stay unchanged',async()=>{
  const page=await newPage();
  try {
    assert.equal(await page.locator('#default').getAttribute('type'),'button');
    await page.locator('#default').click();assert.deepEqual(await page.evaluate(()=>window.submissions),[]);
    await page.locator('#submit').click();assert.deepEqual(await page.evaluate(()=>window.submissions),[[['intent','save']]]);
    await page.locator('#external').click();assert.deepEqual(await page.evaluate(()=>window.submissions),[[['intent','save']],[['intent','external']]]);
    assert.equal(await page.locator('#disabled').isDisabled(),true);assert.equal(await page.locator('#fieldset-disabled').isDisabled(),true);
    await page.locator('#disabled').dispatchEvent('pointerover');
    assert.equal((await appearance(page.locator('#disabled'))).shadow,'none');
    await page.locator('#before').focus();await page.keyboard.press('Tab');await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'after');
  } finally {await page.close();}
});

test('touch-only links skip hover visuals while retaining native pressed feedback',async()=>{
  const page=await newPage({hasTouch:true,isMobile:true});
  try {
    const link=page.locator('#link-primary-sm');
    await link.hover();
    assert.equal((await appearance(link)).shadow,'none');
    await link.tap();
    assert.equal(await page.evaluate(()=>matchMedia('(hover: hover)').matches),false);
    const tapped=await appearance(link);
    assert.equal(tapped.image,'none');
    assert.ok(tapped.shadow==='none' || tapped.shadow.includes('inset'));
    // A native link may retain :active after touch/hash navigation in Chrome.
    // Assert its real native state rather than treating an inset press as hover.
    assert.equal(tapped.shadow==='none',!(await link.evaluate(n=>n.matches(':active'))));
  } finally {await page.close();}
});
