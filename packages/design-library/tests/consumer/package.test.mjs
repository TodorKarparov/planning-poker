import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cp, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'astro';
import { chromium } from 'playwright';

const library = fileURLToPath(new URL('../../', import.meta.url));
let fixture, installed, manifest, packedFiles, server, browser, base;

before(async () => {
  // A physical tarball installation outside the monorepo prevents workspace or
  // source-copy resolution from concealing missing package files/dependencies.
  fixture = await realpath(await mkdtemp(join(tmpdir(), 'planning-poker-consumer-')));
  manifest = JSON.parse(await readFile(join(library, 'package.json'), 'utf8'));
  const [packed] = JSON.parse(execFileSync('npm', [
    'pack', '--json', '--ignore-scripts', '--pack-destination', fixture,
    '--cache', join(fixture, '.npm-cache'),
  ], { cwd: library, encoding: 'utf8' }));
  packedFiles = packed.files.map(file => file.path);
  installed = join(fixture, 'node_modules', manifest.name);
  await mkdir(installed, { recursive: true });
  execFileSync('tar', ['-xzf', join(fixture, packed.filename), '-C', installed, '--strip-components=1']);

  // Reuse only the installed Astro toolchain, not the workspace node_modules
  // directory or the source library. No install, lockfile edit or download needed.
  const astroManifest = fileURLToPath(import.meta.resolve('astro/package.json'));
  const astroVersion = JSON.parse(await readFile(astroManifest, 'utf8')).version;
  await symlink(dirname(astroManifest), join(fixture, 'node_modules/astro'), 'dir');
  await writeFile(join(fixture, 'package.json'), JSON.stringify({
    name: 'design-library-consumer-smoke', private: true, type: 'module',
    dependencies: { astro: astroVersion, [manifest.name]: `file:./${packed.filename}` },
  }, null, 2));
  await cp(new URL('./fixture/src/', import.meta.url), join(fixture, 'src'), { recursive: true });
  await build({
    root: pathToFileURL(`${fixture}/`), configFile: false, logLevel: 'silent',
    base: '/consumer/', cacheDir: join(fixture, '.astro'),
    vite: { cacheDir: join(fixture, '.vite') },
  });

  const directory = join(fixture, 'dist');
  const types = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.html': 'text/html' };
  server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (!pathname.startsWith('/consumer/')) { response.writeHead(404).end(); return; }
      const relative = pathname.slice('/consumer/'.length) || 'index.html';
      const file = resolve(directory, relative);
      if (!file.startsWith(directory + sep)) { response.writeHead(403).end(); return; }
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise((done, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', done); });
  base = `http://127.0.0.1:${server.address().port}/consumer/`;
  browser = await chromium.launch(process.env.VOTINGCARD_BROWSER_CHANNEL ? { channel: process.env.VOTINGCARD_BROWSER_CHANNEL } : {});
});

after(async () => {
  await browser?.close();
  if (server) await new Promise(done => server.close(done));
  if (fixture) await rm(fixture, { recursive: true, force: true });
});

async function newPage(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, ...options });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().startsWith(base) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  page.on('requestfailed', request => {
    if (request.url().startsWith(base)) errors.push(request.url());
  });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('html[data-consumer-ready="true"]');
  return { page, errors };
}

test('packed public exports build in an independent Astro consumer without showcase files', async () => {
  assert.equal(await realpath(installed), installed);
  const require = createRequire(join(fixture, 'package.json'));
  const components = ['Button', 'TextField', 'CardArtwork', 'VotingCard', 'YourCard', 'VotingDeck', 'Avatar', 'InformationPill', 'InlineAlert', 'LoadingSpinner', 'FeedbackPanel', 'Dialog'];
  const entries = ['tokens', 'tokens/colors.css', ...components.map(name => `components/${name}.astro`), 'your-card', 'avatar', 'voting-deck', 'dialog'];
  for (const entry of entries) assert.ok(require.resolve(`${manifest.name}/${entry}`).startsWith(installed + sep), entry);
  for (const privatePath of ['src/pages/index.astro', 'src/styles/global.css', 'src/components/Button.astro']) {
    assert.throws(() => require.resolve(`${manifest.name}/${privatePath}`), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
  }
  assert.ok(!packedFiles.some(file => /^(src\/(pages|layouts|styles)|tests|dist)\//.test(file)));
  assert.equal(manifest.peerDependencies.astro, '^7.4.0');
  assert.deepEqual(manifest.dependencies ?? {}, {}, 'No undeclared runtime package should be required by the current library');
  const html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
  assert.match(html, /Independent consumer/);
  assert.doesNotMatch(html, /ShowcaseLayout|showcase\.astro|\/src\/components\//);
});

test('public styles, all four fonts and packaged SVG assets load at a deployment base path', async () => {
  const { page, errors } = await newPage();
  try {
    const fonts = await page.evaluate(async () => {
      const specifications = ['500 16px Poppins', '400 36px Lobster', '400 48px "Alfa Slab One"', '500 24px "Alumni Sans"'];
      return Promise.all(specifications.map(async specification => {
        const loaded = await document.fonts.load(specification);
        return loaded.length > 0 && loaded.every(font => font.status === 'loaded') && document.fonts.check(specification);
      }));
    });
    assert.deepEqual(fonts, [true, true, true, true]);
    const result = await page.evaluate(async () => {
      const css = selector => getComputedStyle(document.querySelector(selector));
      const box = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return [r.width, r.height]; };
      const svgImages = [...document.querySelectorAll('svg image')];
      const images = [...document.querySelectorAll('img')];
      await Promise.all(images.map(image => image.decode()));
      const sources = [...new Set(svgImages.map(image => image.getAttribute('href')))];
      const svgLoaded = await Promise.all(sources.map(async source => {
        const response = await fetch(source);
        const markup = await response.text();
        const image = new Image(); image.src = source; await image.decode();
        return response.ok && markup.includes('<svg') && image.naturalWidth > 0;
      }));
      const spinner = css('#spinner > span');
      const mask = spinner.maskImage;
      const maskSource = mask.match(/url\(["']?([^"')]+)/)?.[1];
      const maskLoaded = maskSource ? (await fetch(maskSource)).ok : mask.startsWith('url("data:');
      return {
        primary: css(':root').getPropertyValue('--color-primary-main').trim(),
        button: { box: box('#ordinary'), fill: css('#ordinary').backgroundColor, font: css('#ordinary').fontFamily },
        field: { box: box('#name'), border: css('#name').borderWidth },
        artwork: [box('#artwork-lg-deck-13'), box('#artwork-sm-deck-0')],
        centerFont: css('#artwork-lg-deck-13 text').fontFamily,
        cornerFont: css('#artwork-lg-deck-13 .pp-card-artwork__corner').fontFamily,
        svgLoaded, sources, imagesLoaded: images.every(image => image.naturalWidth > 0),
        crowns: [...document.querySelectorAll('[data-avatar-crown]')].map(image => new URL(image.src).pathname),
        // Measure the artwork's layout size, not its changing rotated bounding box.
        spinner: { box: box('#spinner'), artwork: [parseFloat(spinner.width), parseFloat(spinner.height)], gradient: spinner.backgroundImage, maskLoaded },
      };
    });
    // Production CSS minification may normalize hexadecimal letter case.
    assert.equal(result.primary.toLowerCase(), '#9381ff');
    assert.equal(result.button.box[1], 52); assert.equal(result.button.fill, 'rgb(147, 129, 255)'); assert.match(result.button.font, /Poppins/);
    assert.deepEqual(result.field.box, [360, 56]); assert.equal(result.field.border, '1px');
    assert.deepEqual(result.artwork, [[118, 167], [100, 142]]);
    assert.match(result.centerFont, /Alfa Slab One/); assert.match(result.cornerFont, /Alumni Sans/);
    assert.equal(result.sources.length, 9); assert.ok(result.sources.every(source => source.startsWith('/consumer/_astro/')));
    assert.ok(result.svgLoaded.every(Boolean)); assert.equal(result.imagesLoaded, true);
    assert.equal(result.crowns.length, 2);
    assert.equal(new Set(result.crowns).size, 1);
    assert.match(result.crowns[0], /^\/consumer\/_astro\/.*\.svg$/);
    assert.deepEqual(result.spinner.box, [48, 48]); assert.deepEqual(result.spinner.artwork, [56, 56]);
    assert.match(result.spinner.gradient, /conic-gradient/); assert.equal(result.spinner.maskLoaded, true);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('native controls and all four public helper modules work in the built consumer', async () => {
  const { page, errors } = await newPage({ reducedMotion: 'reduce' });
  try {
    await page.locator('label[for="name"]').click();
    assert.equal(await page.locator('#name').evaluate(node => document.activeElement === node), true);
    await page.locator('#name').fill('Ada');
    assert.equal(await page.locator('#name').evaluate(node => getComputedStyle(node).boxShadow), 'rgb(239, 236, 255) 0px 0px 0px 4px');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('#ordinary').evaluate(node => document.activeElement === node), true);
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#form').getAttribute('data-submission'), null);
    await page.locator('#ordinary').click(); assert.equal(await page.locator('#form').getAttribute('data-submission'), null);
    assert.equal(await page.locator('#disabled').isDisabled(), true);
    await page.locator('#submit').click(); assert.equal(await page.locator('#form').getAttribute('data-submission'), 'Ada');
    await page.locator('#link').click(); assert.ok(page.url().endsWith('#destination'));
    assert.equal(await page.locator('#vote').getAttribute('aria-pressed'), 'true');
    await page.locator('#own-card').click();
    assert.equal(await page.locator('#own-card').getAttribute('aria-expanded'), 'true');
    await page.locator('#deck button[value="0"]').click();
    assert.equal(await page.locator('#own-card').getAttribute('data-your-card-value'), '0');
    assert.equal(await page.locator('#own-card [data-artwork-value="0"]').count(), 1);
    assert.equal(await page.locator('#own-card').getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('#own-card').evaluate(node => document.activeElement === node), true);
    assert.equal(await page.locator('#deck button[value="0"]').isEnabled(), false);
    await page.locator('#record-vote').click(); assert.equal(await page.locator('#host').getAttribute('data-avatar-voted'), 'true');
    await page.locator('#reveal').click();
    assert.equal(await page.locator('#host [data-avatar-glyph]').textContent(), '0');
    assert.equal(await page.locator('#self [data-avatar-glyph]').textContent(), '13');
    await page.locator('#show-dialog').click();
    assert.equal(await page.locator('#feedback').evaluate(node => node.matches(':modal')), true);
    assert.equal(await page.locator('#panel-title').evaluate(node => document.activeElement === node), true);
    await page.locator('#close-dialog').click();
    await page.waitForFunction(() => document.activeElement?.id === 'show-dialog');
    assert.equal(await page.locator('#feedback').evaluate(node => node.open), false);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
