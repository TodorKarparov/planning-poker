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
  fixture = await realpath(await mkdtemp(join(parent, 'text-field-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import TextField from '../components/TextField.astro';
---
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>TextField fixture</title></head><body style="margin:16px;font-family:Poppins,sans-serif">
<button id="before">Before fields</button>
<form id="form" style="display:grid;gap:16px;width:360px;max-width:100%">
 <p id="external-help">External description</p>
 <TextField id="name" label="Participant name" name="participant" hint="Use your display name." required autocomplete="nickname" maxlength="40" data-name aria-describedby="external-help" />
 <TextField id="error" label="Field with an error" name="invalid" hint="Hidden hint" error="Choose another name." value="Taken name" />
 <TextField id="disabled" label="Disabled field" name="disabled" disabled value="Excluded" placeholder="Placeholder" />
 <TextField id="readonly" label="Read-only field" name="readonly" readonly value="Preserved" />
 <fieldset disabled><TextField id="fieldset-disabled" label="Disabled by fieldset" name="inherited-disabled" value="Excluded too" /></fieldset>
 <button type="submit" id="submit">Submit</button>
</form>
<TextField id="external" label="External form field" name="external" form="form" value="Associated" />
<button id="after">After fields</button>
<script is:inline>
window.submissions=[];
document.querySelector('#form').addEventListener('submit',event=>{event.preventDefault();window.submissions.push([...new FormData(event.target)]);});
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

async function loadFonts(page) {
  const loaded=await page.evaluate(async()=>{
    await Promise.all([document.fonts.load('400 16px Poppins'),document.fonts.load('500 14px Poppins'),document.fonts.load('400 12px Poppins')]);
    await document.fonts.ready;
    return document.fonts.check('400 16px Poppins')&&document.fonts.check('500 14px Poppins')&&document.fonts.check('400 12px Poppins');
  });
  assert.equal(loaded,true);
}
async function appearance(input) {
  return input.evaluate(n=>{
    const s=getComputedStyle(n),r=n.getBoundingClientRect();
    return {geometry:[r.width,r.height],border:s.borderColor,borderWidth:s.borderWidth,shadow:s.boxShadow,outline:s.outlineStyle,fill:s.backgroundColor,opacity:s.opacity,padding:[s.paddingLeft,s.paddingRight],radius:s.borderRadius,font:[s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight]};
  });
}
function assertFocus(state,error=false) {
  assert.equal(state.border,error?'rgb(211, 93, 93)':'rgb(167, 152, 253)');
  assert.equal(state.shadow,error?'rgb(246, 223, 223) 0px 0px 0px 4px':'rgb(239, 236, 255) 0px 0px 0px 4px');
  assert.equal(state.outline,'none');
}

test('label activation, pointer focus and keyboard focus use the real input and the approved normal focus treatment',async()=>{
  const page=await newPage();
  try {
    await loadFonts(page);
    const input=page.getByRole('textbox',{name:'Participant name',exact:true});
    const baseline=await appearance(input);
    assert.deepEqual(baseline.geometry,[360,56]);assert.equal(baseline.border,'rgb(212, 210, 212)');assert.equal(baseline.shadow,'none');
    assert.deepEqual(baseline.padding,['16px','16px']);assert.equal(baseline.borderWidth,'1px');assert.equal(baseline.radius,'10px');
    assert.deepEqual(baseline.font,['Poppins, sans-serif','16px','400','24px']);
    await page.locator('label[for="name"]').click();assert.equal(await input.evaluate(n=>n===document.activeElement),true);assertFocus(await appearance(input));
    await page.locator('#before').click();await input.click();assertFocus(await appearance(input));
    await page.locator('#before').focus();await page.keyboard.press('Tab');
    assert.equal(await input.evaluate(n=>n===document.activeElement&&n.matches(':focus-visible')),true);assertFocus(await appearance(input));
    await input.fill('Ada Lovelace');assert.equal(await input.inputValue(),'Ada Lovelace');
    assert.deepEqual((await appearance(input)).geometry,baseline.geometry);
    assert.equal(await input.getAttribute('autocomplete'),'nickname');assert.equal(await input.getAttribute('maxlength'),'40');assert.notEqual(await input.getAttribute('data-name'),null);
    const spacing=await input.evaluate(n=>{const label=n.labels[0].getBoundingClientRect(),r=n.getBoundingClientRect(),message=document.getElementById('name-error').getBoundingClientRect();return [r.top-label.bottom,message.top-r.bottom];});
    assert.deepEqual(spacing,[6,6]);
  }finally{await page.close();}
});

test('blur removes focus effects; hint/error associations survive focus, typing and application-owned error updates',async()=>{
  const page=await newPage();
  try {
    const normal=page.locator('#name'),error=page.locator('#error');
    assert.equal(await normal.getAttribute('aria-describedby'),'external-help name-error');
    assert.equal(await error.getAttribute('aria-describedby'),'error-error');assert.equal(await error.getAttribute('aria-invalid'),'true');
    assert.equal(await page.locator('#error-error').textContent(),'Choose another name.');
    assert.equal(await page.getByText('Hidden hint',{exact:true}).count(),0);
    await error.click();assertFocus(await appearance(error),true);
    await page.locator('#before').focus();await page.keyboard.press('Tab');await page.keyboard.press('Tab');
    assert.equal(await error.evaluate(n=>n===document.activeElement&&n.matches(':focus-visible')),true);assertFocus(await appearance(error),true);
    await page.locator('#before').click();
    assert.equal((await appearance(error)).border,'rgb(211, 93, 93)');assert.equal((await appearance(error)).shadow,'none');
    assert.equal(await page.locator('#error-error').isVisible(),true);
    await normal.fill('A name');await page.locator('#before').click();
    assert.equal((await appearance(normal)).border,'rgb(212, 210, 212)');assert.equal((await appearance(normal)).shadow,'none');
    assert.equal(await page.locator('#name-error').textContent(),'Use your display name.');assert.equal(await page.locator('#name-error').isVisible(),true);
    // Validation stays outside the component: this models the documented DOM update contract.
    await normal.evaluate(n=>{n.setAttribute('aria-invalid','true');document.getElementById('name-error').textContent='Please choose another name.';});
    await normal.focus();assertFocus(await appearance(normal),true);
    assert.equal(await page.locator('#name-error').evaluate(n=>getComputedStyle(n).color),'rgb(180, 49, 49)');
    assert.equal(await page.locator('#name-error').getAttribute('aria-live'),'polite');assert.equal(await page.locator('#name-error').getAttribute('aria-atomic'),'true');
    await normal.evaluate(n=>{n.removeAttribute('aria-invalid');document.getElementById('name-error').textContent='Use your display name.';});
    assertFocus(await appearance(normal));
    assert.equal(await normal.getAttribute('aria-describedby'),'external-help name-error');
    assert.equal(await page.locator('#name-error').textContent(),'Use your display name.');
  }finally{await page.close();}
});

test('disabled and inherited-disabled fields skip keyboard input while read-only fields retain focus and values',async()=>{
  const page=await newPage();
  try {
    const disabled=page.locator('#disabled'),inherited=page.locator('#fieldset-disabled'),readonly=page.locator('#readonly');
    for(const input of [disabled,inherited]) {
      assert.equal(await input.isDisabled(),true);
      await input.evaluate(n=>n.focus());assert.equal(await input.evaluate(n=>n===document.activeElement),false);
      const css=await appearance(input);assert.equal(css.fill,'rgb(250, 250, 250)');assert.equal(css.opacity,'1');assert.equal(css.shadow,'none');
      assert.equal(css.border,'rgb(212, 210, 212)');
    }
    await page.locator('#error').focus();await page.keyboard.press('Tab');assert.equal(await readonly.evaluate(n=>n===document.activeElement),true);
    assertFocus(await appearance(readonly));
    await page.keyboard.press('End');await page.keyboard.type('cannot edit');assert.equal(await readonly.inputValue(),'Preserved');
    await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'submit');
    await disabled.evaluate(n=>{n.disabled=false;});await disabled.click();assertFocus(await appearance(disabled));
    assert.equal(await disabled.getAttribute('aria-invalid'),null);
  }finally{await page.close();}
});

test('native form submission includes named editable/read-only/external fields and excludes disabled fields',async()=>{
  const page=await newPage();
  try {
    await page.locator('#submit').click();assert.deepEqual(await page.evaluate(()=>window.submissions),[]);
    assert.equal(await page.locator('#name').evaluate(n=>n.validity.valueMissing),true);
    await page.locator('#name').fill('Ada');await page.locator('#submit').click();
    assert.deepEqual(await page.evaluate(()=>window.submissions),[[['participant','Ada'],['invalid','Taken name'],['readonly','Preserved'],['external','Associated']]]);
    // aria-invalid represents application validation; it does not invent native submission rules.
    assert.equal(await page.locator('#error').evaluate(n=>n.validity.valid),true);
  }finally{await page.close();}
});

for(const colorScheme of ['light','dark']) {
  test(`forced colors (${colorScheme}) keep native focus, a visible system border and readable messages without a shadow`,async()=>{
    const page=await newPage({forcedColors:'active',colorScheme});
    try {
      assert.equal(await page.evaluate(()=>matchMedia('(forced-colors: active)').matches),true);
      const input=page.locator('#name');
      const before=await appearance(input);await page.locator('#before').focus();await page.keyboard.press('Tab');
      assert.equal(await input.evaluate(n=>n===document.activeElement&&n.matches(':focus-visible')),true);
      const focused=await appearance(input);
      assert.equal(focused.borderWidth,'1px');assert.equal(focused.shadow,'none');assert.equal(focused.outline,'none');
      assert.notEqual(focused.border,focused.fill);assert.notEqual(focused.border,before.border);
      assert.deepEqual(focused.geometry,before.geometry);
      await input.fill('Readable in forced colors');assert.equal(await input.inputValue(),'Readable in forced colors');
      await page.locator('#error').focus();
      assert.equal((await appearance(page.locator('#error'))).shadow,'none');
      assert.equal(await page.locator('#error-error').textContent(),'Choose another name.');assert.equal(await page.locator('#error-error').isVisible(),true);
      const message=await page.locator('#error-error').evaluate(n=>{
        const canvas=document.createElement('span');canvas.style.backgroundColor='Canvas';document.body.append(canvas);
        const result={color:getComputedStyle(n).color,background:getComputedStyle(canvas).backgroundColor};
        canvas.remove();return result;
      });
      assert.notEqual(message.color,message.background);
    }finally{await page.close();}
  });
}
