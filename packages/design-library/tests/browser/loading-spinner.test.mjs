import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { createServer } from 'node:http';
import { cp, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'astro';
import { chromium } from 'playwright';
import { inflateSync } from 'node:zlib';

let fixture, server, browser, base;
before(async () => {
  const parent = fileURLToPath(new URL('../../.astro/test-fixtures/', import.meta.url));
  await mkdir(parent, { recursive: true });
  fixture = await realpath(await mkdtemp(join(parent, 'loading-spinner-browser-')));
  await symlink(dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json')))), join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import LoadingSpinner from '../components/LoadingSpinner.astro';
---
<html lang="en"><head><meta charset="utf-8"/><title>LoadingSpinner fixture</title></head><body style="margin:16px;font-family:Poppins,sans-serif">
<button id="before">Before</button>
<div id="white-capture" style="display:grid;place-items:center;width:64px;height:64px;background:white"><LoadingSpinner id="reference" /></div>
<div id="pale-capture" style="display:grid;place-items:center;width:64px;height:64px;background:#efecff"><LoadingSpinner id="pale" /></div>
<div id="message-row" style="display:flex;align-items:center;gap:16px;padding:8px"><LoadingSpinner id="with-message" /><span id="visible-message">Creating your room…</span></div>
<LoadingSpinner id="labelled" label="Loading room" />
<LoadingSpinner id="custom" class="custom" data-operation="results" aria-describedby="visible-message" label="Loading results" />
<LoadingSpinner id="hidden" hidden />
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


// Decode Chrome's 8-bit RGB/RGBA screenshot PNGs without adding a dependency.
function pixelReader(png) {
  const chunks = [];
  let width, height, channels;
  for (let cursor = 8; cursor < png.length;) {
    const length = png.readUInt32BE(cursor), type = png.toString('ascii', cursor + 4, cursor + 8);
    const body = png.subarray(cursor + 8, cursor + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4);
      assert.equal(body[8], 8); assert.ok([2, 6].includes(body[9]));
      channels = body[9] === 6 ? 4 : 3;
    }
    if (type === 'IDAT') chunks.push(body);
    cursor += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks)), stride = width * channels, rows = [];
  const paeth = (a, b, c) => {
    const p = a + b - c, distances = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
    return [a, b, c][distances.indexOf(Math.min(...distances))];
  };
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const start = y * (stride + 1), filter = raw[start];
    const row = Buffer.from(raw.subarray(start + 1, start + 1 + stride));
    assert.ok(filter <= 4);
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? row[x - channels] : 0, b = previous[x], c = x >= channels ? previous[x - channels] : 0;
      row[x] = (row[x] + [0, a, b, Math.floor((a + b) / 2), paeth(a, b, c)][filter]) & 255;
    }
    rows.push(row); previous = row;
  }
  return (x, y) => [...rows[y].subarray(x * channels, x * channels + 3)];
}
async function seek(page, selector, time) {
  await page.locator(selector).evaluate((root, time) => {
    const animation = root.getAnimations({subtree: true})[0];
    animation.pause(); animation.currentTime = time;
  }, time);
}
function assertAngle(matrix, angle) {
  const radians = angle * Math.PI / 180;
  assert.ok(Math.abs(matrix[0] - Math.cos(radians)) < .00001);
  assert.ok(Math.abs(matrix[1] - Math.sin(radians)) < .00001);
}

test('spinner retains 48px logical geometry, 56px artwork, transparent opening and the exact opaque angular gradient', async () => {
  const page = await newPage();
  try {
    await seek(page, '#reference', 301.5);
    await seek(page, '#pale', 301.5);
    const geometry = await page.locator('#reference').evaluate(root => {
      const css = getComputedStyle(root), art = root.firstElementChild, paint = getComputedStyle(art), r = root.getBoundingClientRect();
      return {logical: [r.width, r.height], visible: [art.offsetWidth, art.offsetHeight], offset: [art.offsetLeft, art.offsetTop], overflow: css.overflow, gradient: paint.backgroundImage, mask: paint.maskImage, shadow: paint.boxShadow, border: paint.borderWidth};
    });
    assert.deepEqual(geometry.logical, [48, 48]); assert.deepEqual(geometry.visible, [56, 56]); assert.deepEqual(geometry.offset, [-4, -4]);
    assert.equal(geometry.overflow, 'visible'); assert.equal(geometry.shadow, 'none'); assert.equal(geometry.border, '0px');
    assert.match(geometry.gradient, /conic-gradient\(from 180deg(?: in srgb)?,/);
    assert.match(geometry.gradient, /rgb\(255, 255, 255\).*rgb\(147, 129, 255\)/);
    assert.match(geometry.mask, /url\(/);
    const probes = [[32, 8, [201, 192, 255]], [55, 32, [174, 160, 255]], [31, 55, [254, 254, 254]], [33, 55, [149, 131, 255]], [8, 32, [229, 225, 255]]];
    for (const id of ['white-capture', 'pale-capture']) {
      const pixel = pixelReader(await page.locator('#' + id).screenshot());
      assert.deepEqual(pixel(32, 32), id === 'white-capture' ? [255, 255, 255] : [239, 236, 255]);
      for (const [x, y, color] of probes) {
        const actual = pixel(x, y);
        assert.ok(actual.every((value, i) => Math.abs(value - color[i]) <= 3), `${id} pixel ${x},${y}: ${actual}, Figma ${color}`);
      }
    }
  } finally { await page.close(); }
});

test('one CSS loop follows Phase 4 -> 2 -> 3 -> 4 with 300ms linear legs and 1ms holds, without moving surrounding content', async () => {
  const page = await newPage();
  try {
    const samples = await page.locator('#reference').evaluate(root => {
      const animations = root.getAnimations({subtree: true}), animation = animations[0], art = root.firstElementChild;
      animation.pause();
      const result = [0, .5, 151, 301, 301.5, 452, 602, 602.5, 753, 903, 1054].map(time => {
        animation.currentTime = time;
        const matrix = new DOMMatrix(getComputedStyle(art).transform), rect = root.getBoundingClientRect();
        return {time, matrix: [matrix.a, matrix.b], rect: [rect.x, rect.y, rect.width, rect.height]};
      });
      const timing = animation.effect.getTiming();
      return {count: animations.length, duration: timing.duration, easing: timing.easing, infinite: timing.iterations === Infinity, result};
    });
    assert.equal(samples.count, 1); assert.equal(samples.duration, 903); assert.equal(samples.easing, 'linear'); assert.equal(samples.infinite, true);
    const angles = [-68.9030782012, -68.9030782012, -34.4515391006, 0, 0, 89, 178, 178, 234.5484608994, -68.9030782012, -34.4515391006];
    samples.result.forEach((sample, index) => {assertAngle(sample.matrix, angles[index]);assert.deepEqual(sample.rect, samples.result[0].rect);});
    const original = await page.locator('#message-row').evaluate(row => [...row.children].map(n => {const r = n.getBoundingClientRect();return [r.x, r.y, r.width, r.height];}));
    await page.waitForTimeout(200);
    const after = await page.locator('#message-row').evaluate(row => [...row.children].map(n => {const r = n.getBoundingClientRect();return [r.x, r.y, r.width, r.height];}));
    assert.deepEqual(after, original);
    assert.equal(await page.locator('#reference').evaluate(root => root.getAnimations({subtree: true}).length), 1);
  } finally { await page.close(); }
});

test('reduced motion is a static complete Phase-4 ring, including preference changes during a loop', async () => {
  const page = await newPage({reducedMotion: 'reduce'});
  try {
    const read = () => page.locator('#reference').evaluate(root => {const m = new DOMMatrix(getComputedStyle(root.firstElementChild).transform);return {matrix: [m.a, m.b], count: root.getAnimations({subtree: true}).length};});
    assert.equal((await read()).count, 0); assertAngle((await read()).matrix, -68.9030782012);
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await page.waitForFunction(() => document.querySelector('#reference').getAnimations({subtree: true}).length === 1);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.waitForFunction(() => document.querySelector('#reference').getAnimations({subtree: true}).length === 0);
    assertAngle((await read()).matrix, -68.9030782012);
  } finally { await page.close(); }
});

test('default artwork is decorative; a label supplies a static accessible name without a live region or keyboard stop', async () => {
  const page = await newPage();
  try {
    assert.equal(await page.locator('#reference').getAttribute('aria-hidden'), 'true');
    assert.equal(await page.getByRole('img', {name: 'Loading room', exact: true}).count(), 1);
    for (const id of ['reference', 'labelled', 'custom']) assert.equal(await page.locator('#' + id).getAttribute('aria-live'), null);
    await page.locator('#before').focus();await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'after');
    assert.equal(await page.locator('#hidden').isVisible(), false);
    assert.equal(await page.locator('#custom').getAttribute('data-operation'), 'results');
    assert.equal(await page.locator('#custom').getAttribute('aria-describedby'), 'visible-message');
    await page.locator('#hidden').evaluate(root => root.hidden = false);
    assert.equal(await page.locator('#hidden').isVisible(), true);
    assert.equal(await page.locator('#hidden').evaluate(root => root.getAnimations({subtree: true}).length), 1);
    await page.locator('#hidden').evaluate(root => root.hidden = true);
    assert.equal(await page.locator('#hidden').evaluate(root => root.getAnimations({subtree: true}).length), 0);
    await page.setViewportSize({width: 320, height: 1000});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  } finally { await page.close(); }
});
