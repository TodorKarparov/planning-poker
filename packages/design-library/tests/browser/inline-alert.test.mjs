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
  fixture = await realpath(await mkdtemp(join(parent, 'inline-alert-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import InlineAlert from '../components/InlineAlert.astro';
---
<html lang="en"><head><meta charset="utf-8"/><title>InlineAlert fixture</title></head><body style="margin:16px;font-family:Poppins,sans-serif">
<button id="before">Before</button>
<div style="width:358px;max-width:100%"><InlineAlert id="reference" title="Title" description="Description" /></div>
<div style="width:358px;max-width:100%"><InlineAlert id="title-only" title="Something went wrong" /></div>
<div style="width:358px;max-width:100%"><InlineAlert id="room-full" title="This room is full." description="Ask the host if a spot becomes available." /></div>
<div style="width:358px;max-width:100%"><InlineAlert id="multiline" title="Room creation failed">We couldn’t create your room.<br/>Please try again.</InlineAlert></div>
<div style="width:160px;max-width:100%"><InlineAlert id="narrow" title="This room is full." description="Ask the host if a spot becomes available." /></div>
<div style="width:120px;max-width:100%"><InlineAlert id="unbroken" title="ConnectionUnavailable" description="https://example.test/an-extremely-long-unbroken-room-identifier" /></div>
<InlineAlert id="native-hidden" title="Hidden" hidden />
<InlineAlert id="explicit-announcement" title="An application-controlled announcement" role="status" aria-live="polite" />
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

test('InlineAlert matches Figma inside stroke, shadow, padding, typography, icon and content-driven dimensions', async () => {
  const page = await newPage();
  try {
    await page.evaluate(async () => {
      await document.fonts.load('500 14px Poppins');
      await document.fonts.load('400 12px Poppins');
      await document.fonts.ready;
    });
    const styles = await page.locator('#reference').evaluate(root => {
      const css = getComputedStyle(root), outline = root.querySelector('.pp-inline-alert__border'), shape = outline.querySelector('rect'), border = getComputedStyle(shape);
      const icon = root.querySelector('.pp-inline-alert__icon'), image = icon.querySelector('img');
      const text = root.querySelector('.pp-inline-alert__text'), title = text.querySelector('[data-inline-alert-title]'), description = text.querySelector('[data-inline-alert-description]');
      const rect = root.getBoundingClientRect(), iconBox = icon.getBoundingClientRect(), textBox = text.getBoundingClientRect(), titleCss = getComputedStyle(title), descriptionCss = getComputedStyle(description);
      const type = css => [css.fontFamily, css.fontSize, css.fontWeight, css.lineHeight, css.color];
      return {
        size: [rect.width, rect.height], padding: [css.paddingTop, css.paddingRight, css.paddingBottom, css.paddingLeft],
        fill: css.backgroundColor, radius: css.borderRadius, shadow: css.boxShadow,
        stroke: [border.strokeWidth, border.stroke, border.rx, border.fill],
        shape: [shape.getBBox().x, shape.getBBox().y, shape.getBBox().width, shape.getBBox().height],
        pointerEvents: getComputedStyle(outline).pointerEvents,
        icon: [iconBox.width, iconBox.height, getComputedStyle(icon).backgroundColor],
        image: [image.clientWidth, image.clientHeight, image.naturalWidth, image.naturalHeight, image.complete],
        inset: [iconBox.left - rect.left, iconBox.top - rect.top], textWidth: textBox.width,
        gaps: [textBox.left - iconBox.right, description.getBoundingClientRect().top - title.getBoundingClientRect().bottom],
        title: type(titleCss), description: type(descriptionCss), animations: root.getAnimations({subtree: true}).length,
      };
    });
    assert.deepEqual(styles.size, [358, 64]);
    assert.deepEqual(styles.padding, ['12px', '16px', '12px', '16px']);
    assert.equal(styles.fill, 'rgb(255, 255, 255)'); assert.equal(styles.radius, '10px');
    assert.equal(styles.shadow, 'rgba(211, 93, 93, 0.12) 0px 8px 24px 0px');
    assert.deepEqual(styles.stroke, ['1.5px', 'rgb(211, 93, 93)', '9.25px', 'none']);
    assert.deepEqual(styles.shape, [.75, .75, 356.5, 62.5]);
    assert.equal(styles.pointerEvents, 'none');
    assert.deepEqual(styles.icon, [36, 36, 'rgb(248, 231, 231)']);
    assert.deepEqual(styles.image, [18, 18, 18, 18, true]);
    assert.deepEqual(styles.inset, [16, 14]); assert.equal(styles.textWidth, 276); assert.deepEqual(styles.gaps, [14, 2]);
    assert.match(styles.title[0], /Poppins/); assert.deepEqual(styles.title.slice(1), ['14px', '500', '20px', 'rgb(32, 26, 64)']);
    assert.match(styles.description[0], /Poppins/); assert.deepEqual(styles.description.slice(1), ['12px', '400', 'normal', 'rgb(98, 98, 106)']);
    assert.equal(styles.animations, 0);
    for (const [id, height] of [['title-only', 60], ['room-full', 64], ['multiline', 82]]) {
      assert.equal((await page.locator('#' + id).boundingBox()).height, height, id);
    }
    // Preserve the downloaded vector's visible slot and root dimensions.
    const source = await page.locator('#reference img').getAttribute('src');
    assert.match(source, /\.svg$/); assert.doesNotMatch(source, /^data:|figma\.com/);
    const svg = await page.request.get(new URL(source, base).href);
    assert.equal(svg.ok(), true);
    const markup = await svg.text();
    assert.match(markup, /<svg[^>]*width="18"[^>]*height="18"/);
    assert.match(markup, /#B43131/i);
  } finally { await page.close(); }
});

test('parent width controls wrapping, narrow and unbroken content remain contained without shrinking the icon', async () => {
  const page = await newPage({viewport: {width: 390, height: 1000}});
  try {
    for (const id of ['narrow', 'unbroken']) {
      const box = await page.locator('#' + id).evaluate(root => {
        const image = root.querySelector('.pp-inline-alert__icon'), text = root.querySelector('.pp-inline-alert__text');
        const r = root.getBoundingClientRect(), t = text.getBoundingClientRect();
        return {width: r.width, height: r.height, client: root.clientWidth, scroll: root.scrollWidth, icon: image.getBoundingClientRect().width, right: t.right, outerRight: r.right};
      });
      assert.equal(box.icon, 36); assert.ok(box.height > 64); assert.equal(box.scroll, box.client); assert.ok(box.right <= box.outerRight - 16 + .01);
    }
    await page.setViewportSize({width: 320, height: 1000});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal((await page.locator('#reference').boundingBox()).width, 288);
    await page.emulateMedia({reducedMotion: 'reduce'});
    assert.equal(await page.locator('#reference').evaluate(root => root.getAnimations({subtree: true}).length), 0);
  } finally { await page.close(); }
});

test('alerts are not focus stops, hidden wins over flex display, and only caller-selected announcement semantics apply', async () => {
  const page = await newPage();
  try {
    await page.locator('#before').focus(); await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'after');
    assert.equal(await page.locator('#native-hidden').isVisible(), false);
    const initial = await page.locator('#reference').getAttribute('role');
    assert.equal(initial, null); assert.equal(await page.locator('#reference').getAttribute('aria-live'), null);
    assert.equal(await page.locator('#explicit-announcement').getAttribute('role'), 'status');
    assert.equal(await page.locator('#explicit-announcement').getAttribute('aria-live'), 'polite');
    await page.locator('#reference').evaluate(root => {
      root.querySelector('[data-inline-alert-title]').textContent = 'Updated by the application';
      root.querySelector('[data-inline-alert-description]').textContent = '';
    });
    assert.equal(await page.locator('#reference [data-inline-alert-description]').isVisible(), false);
    assert.equal(await page.locator('#reference img').evaluate(image => image.complete && image.naturalWidth === 18), true);
  } finally { await page.close(); }
});
