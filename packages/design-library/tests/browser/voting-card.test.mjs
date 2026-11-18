import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { createServer } from 'node:http';
import { cp, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'astro';
import { chromium } from 'playwright';

let fixture;
let server;
let browser;
let base;
before(async () => {
  const parent = fileURLToPath(new URL('../../.astro/test-fixtures/', import.meta.url));
  await mkdir(parent, { recursive: true });
  fixture = await realpath(await mkdtemp(join(parent, 'voting-card-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import VotingCard from '../components/VotingCard.astro';
---
<html lang="en"><head><meta charset="utf-8" /><title>VotingCard test fixture</title></head><body>
<form id="votes" style="display:flex;flex-wrap:wrap;gap:32px;padding:32px">
{(['lg','sm'] as const).map(size => <>
<VotingCard id={'default-'+size} value={0} size={size} />
<VotingCard id={'selected-'+size} value={13} size={size} selected />
<VotingCard id={'disabled-'+size} value={5} size={size} disabled />
<VotingCard id={'selected-disabled-'+size} value={21} size={size} selected disabled />
</>)}
<VotingCard id="submit" value={13} type="submit" name="vote" aria-label="Choose thirteen" />
</form>
<script is:inline>
window.cardClicks = 0; window.submissions = [];
document.querySelector('#votes').addEventListener('click', event => {
 if (event.target.closest('button')) window.cardClicks++;
});
document.querySelector('#votes').addEventListener('submit', event => {
 event.preventDefault();
 window.submissions.push(Object.fromEntries(new FormData(event.target, event.submitter)));
});
</script>
</body></html>`);
  await build({ root: pathToFileURL(`${fixture}/`), cacheDir: join(fixture, '.astro'), vite: { cacheDir: join(fixture, '.vite') }, configFile: false, logLevel: 'silent' });
  const directory = join(fixture, 'dist');
  server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = resolve(directory, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(directory + sep)) { response.writeHead(403).end(); return; }
      const type = file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.css') ? 'text/css' : 'text/html';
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

const glow = 'rgba(169, 154, 255, 0.25) 0px 0px 4px 4px';
async function pageForTest() {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
async function shadow(locator) { return locator.evaluate(node => getComputedStyle(node).boxShadow); }
async function outline(locator) {
  return locator.evaluate(node => {
    const css = getComputedStyle(node);
    return { style: css.outlineStyle, width: css.outlineWidth, color: css.outlineColor, offset: css.outlineOffset };
  });
}
const keyboardOutline = { style: 'solid', width: '2px', color: 'rgb(147, 129, 255)', offset: '3px' };

for (const size of ['lg', 'sm']) {
  test(`${size}: hover leaves unselected cards, persists for selected cards, and never stacks on artwork`, async () => {
    const page = await pageForTest();
    try {
      const normal = page.locator(`#default-${size}`), selected = page.locator(`#selected-${size}`);
      const dimensions = await normal.boundingBox();
      assert.equal(dimensions.width, size === 'lg' ? 118 : 100);
      assert.equal(dimensions.height, size === 'lg' ? 167 : 142);
      assert.equal(await shadow(normal), 'none');
      await normal.hover(); assert.equal(await shadow(normal), glow);
      await page.mouse.move(0, 0); assert.equal(await shadow(normal), 'none');
      assert.equal(await shadow(selected), glow);
      await selected.hover(); assert.equal(await shadow(selected), glow);
      await page.mouse.move(0, 0); assert.equal(await shadow(selected), glow);
      for (const card of [normal, selected]) assert.equal(await shadow(card.locator('.pp-card-artwork')), 'none');
      const after = await normal.boundingBox();
      assert.deepEqual([after.width, after.height], [dimensions.width, dimensions.height]);
      await normal.evaluate(node => node.setAttribute('aria-pressed', 'true'));
      assert.equal(await shadow(normal), glow);
      await normal.evaluate(node => node.setAttribute('aria-pressed', 'false'));
      assert.equal(await shadow(normal), 'none');
    } finally { await page.close(); }
  });

  test(`${size}: disabled cards ignore hover and activation while selected disabled cards retain selection`, async () => {
    const page = await pageForTest();
    try {
      const disabled = page.locator(`#disabled-${size}`), selected = page.locator(`#selected-disabled-${size}`);
      await disabled.hover(); assert.equal(await shadow(disabled), 'none');
      await selected.hover(); assert.equal(await shadow(selected), glow);
      assert.equal(await selected.getAttribute('aria-pressed'), 'true');
      await selected.evaluate(node => node.click());
      assert.equal(await page.evaluate(() => window.cardClicks), 0);
      const normal = page.locator(`#default-${size}`);
      await normal.hover(); await normal.evaluate(node => node.disabled = true);
      assert.equal(await shadow(normal), 'none');
      await normal.evaluate(node => { node.setAttribute('aria-pressed', 'true'); });
      assert.equal(await shadow(normal), glow);
      assert.equal(await selected.evaluate(node => getComputedStyle(node).opacity), '1');
    } finally { await page.close(); }
  });

  test(`${size}: ordinary pointer clicks show no focus outline and preserve the glow`, async () => {
    const page = await pageForTest();
    try {
      for (const id of ['default', 'selected']) {
        const card = page.locator(`#${id}-${size}`);
        await card.click();
        assert.equal(await card.evaluate(node => node.matches(':focus')), true);
        assert.equal(await card.evaluate(node => node.matches(':focus-visible')), false);
        assert.equal((await outline(card)).style, 'none');
        assert.equal(await shadow(card), glow);
        await page.mouse.move(0, 0);
        assert.equal(await shadow(card), id === 'selected' ? glow : 'none');
      }
    } finally { await page.close(); }
  });

  test(`${size}: keyboard focus is independent, Space/Enter activate without managing selection or submitting`, async () => {
    const page = await pageForTest();
    try {
      const card = page.locator(`#default-${size}`);
      await card.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
      assert.equal(await card.evaluate(node => node.matches(':focus-visible')), true);
      assert.deepEqual(await outline(card), keyboardOutline);
      assert.equal(await shadow(card), 'none');
      await page.keyboard.press('Space'); await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => window.cardClicks), 2);
      assert.equal(await card.getAttribute('aria-pressed'), 'false');
      assert.deepEqual(await page.evaluate(() => window.submissions), []);
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), `selected-${size}`);
      assert.equal(await shadow(page.locator(`#selected-${size}`)), glow);
      assert.deepEqual(await outline(page.locator(`#selected-${size}`)), keyboardOutline);
      assert.equal((await outline(card)).style, 'none');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), size === 'lg' ? 'default-sm' : 'submit');
    } finally { await page.close(); }
  });
}

test('accessible names and explicit native submit behavior remain available', async () => {
  const page = await pageForTest();
  try {
    assert.equal(await page.getByRole('button', { name: 'Vote 0', exact: true }).count(), 2);
    await page.getByRole('button', { name: 'Choose thirteen', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.submissions), [{ vote: '13' }]);
  } finally { await page.close(); }
});

test('touch-only devices do not receive hover glow', async () => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage(); await page.goto(base);
    assert.equal(await page.evaluate(() => matchMedia('(hover: hover)').matches), false);
    await page.locator('#default-lg').hover();
    assert.equal(await shadow(page.locator('#default-lg')), 'none');
    assert.equal(await shadow(page.locator('#selected-lg')), glow);
  } finally { await context.close(); }
});
