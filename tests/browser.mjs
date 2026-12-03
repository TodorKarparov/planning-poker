// Run against npm run dev. Screenshots are written outside the source tree.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.POKER_URL || 'http://127.0.0.1:8787';
const output = process.env.POKER_SCREENSHOTS || '/tmp/planning-poker-visual';
const hand = page => page.locator('.hand:visible');
const own = page => hand(page).locator('[data-your-card] button');
const deck = page => hand(page).locator('[data-voting-deck]');
async function settled(page) {
  await page.waitForFunction(() => !document.querySelector('[data-deck-motion]'));
}
async function capture(page, name) {
  await page.evaluate(async () => {
    await Promise.all(['400 16px Poppins', '500 16px Poppins', '400 36px Lobster', '400 48px "Alfa Slab One"', '500 24px "Alumni Sans"'].map(font => document.fonts.load(font)));
    await document.fonts.ready;
    window.scrollTo(0, 0);
  });
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${output}/${name}.png` });
  const fonts = await page.evaluate(() => ['400 16px Poppins', '500 16px Poppins', '400 36px Lobster', '400 48px "Alfa Slab One"', '500 24px "Alumni Sans"'].every(font => document.fonts.check(font)));
  assert.equal(fonts, true, 'all required fonts loaded');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no page-wide horizontal overflow');
  if (await page.locator('#game:visible').count()) {
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), false, 'room fits vertically');
    assert.equal(await hand(page).locator('button').evaluateAll(buttons => buttons.filter(button => button.getClientRects().length).every(button => {
      const rect = button.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight;
    })), true, 'settled cards remain fully visible');
  }
  assert.equal(await page.locator('img').evaluateAll(images => images.filter(img => img.getClientRects().length).every(img => img.complete && img.naturalWidth > 0)), true, 'visible assets loaded');
}

test('real host/guest flow preserves library controls, votes, recovery and responsive geometry', { timeout: 120000 }, async () => {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch();
  try {
    const hostContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const guestContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await hostContext.addInitScript(() => {
      Math.random = () => 0;
      window.roomLayout = { overflow: null, motions: [] };
      const sample = () => {
        if (document.querySelector('#game:not([hidden])')) {
          const motion = document.querySelector('[data-deck-motion]')?.dataset.deckMotion;
          if (motion && !window.roomLayout.motions.includes(motion)) window.roomLayout.motions.push(motion);
          const excess = document.documentElement.scrollHeight - innerHeight;
          if (excess > 0) window.roomLayout.overflow ??= { excess, motion, width: innerWidth, height: innerHeight };
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await guestContext.addInitScript(() => { Math.random = () => 1 - Number.EPSILON; });
    const host = await hostContext.newPage(), guest = await guestContext.newPage();
    const errors = [];
    for (const page of [host, guest]) page.on('pageerror', error => errors.push(error.message));
    await host.goto(base);
    await capture(host, 'home-1440');
    await host.locator('#show-create').click();
    assert.equal(await host.locator('#name').inputValue(), 'Brave Badger');
    await host.locator('#name').blur();
    await capture(host, 'create-1440');
    await host.locator('#name').fill('');
    await host.locator('button[type=submit]').filter({ hasText: 'Create room' }).click();
    assert.equal(await host.locator('#name').getAttribute('aria-invalid'), 'true');
    assert.equal(await host.locator('#name').evaluate(el => el === document.activeElement), true);
    await host.locator('#name').fill('Curious Capybara');
    await host.locator('#team-name').fill('Sprint Wizards');
    await host.locator('button[type=submit]').filter({ hasText: 'Create room' }).click();
    await host.waitForURL('**/room?id=*');
    await host.locator('#game').waitFor({ state: 'visible' });
    assert.equal(await own(host).isDisabled(), true);
    await capture(host, 'host-alone-1440');
    await guest.goto(host.url());
    await guest.locator('#join').waitFor({ state: 'visible' });
    assert.equal(await guest.locator('#name').inputValue(), 'Witty Wombat');
    await guest.locator('#name').blur();
    await capture(guest, 'join-1440');
    await guest.locator('#name').fill('Playful Penguin');
    await guest.locator('button[type=submit]').click();
    await guest.locator('#game').waitFor({ state: 'visible' });
    assert.equal(await guest.locator('[data-seat="0"] [data-avatar-name]').textContent(), 'Curious Capybara');
    assert.equal(await guest.locator('[data-seat="1"] [data-avatar-name]').textContent(), 'Playful Penguin');
    assert.equal(await guest.locator('#host-action').isVisible(), false);
    await capture(guest, 'guest-waiting-1440');
    await host.locator('#host-action').click();
    await host.waitForFunction(() => document.querySelector('#game').dataset.phase === 'voting');
    await settled(host);
    await capture(host, 'voting-1440');
    const before = await own(host).boundingBox();
    await hand(host).locator('button[data-card="0"]').click();
    await host.waitForFunction(() => document.querySelector('#own').value === '0');
    await settled(host);
    assert.deepEqual(await own(host).boundingBox(), before, 'own-card rectangle stays fixed');
    assert.match(await own(host).getAttribute('aria-label'), /Your card: 0/);
    assert.equal(await deck(host).getAttribute('data-deck-open'), 'false');
    await hand(guest).locator('button[data-card="34"]').click();
    await guest.waitForFunction(() => document.querySelector('#own').value === '34');
    assert.equal(await guest.locator('[data-avatar]').first().getAttribute('data-avatar-revealed'), 'false');
    await settled(host);
    assert.equal(await deck(host).getAttribute('data-deck-open'), 'false', 'another vote snapshot must not reopen the deck');
    await host.locator('#host-action').click();
    await host.waitForFunction(() => document.querySelector('#game').dataset.phase === 'revealed');
    assert.equal(await host.locator('#average').textContent(), '17');
    assert.equal(await own(host).isDisabled(), true);
    await host.waitForTimeout(1000);
    await capture(host, 'revealed-1440');
    await host.locator('#host-action').click();
    await host.waitForFunction(() => document.querySelector('#game').dataset.phase === 'voting');
    await host.waitForFunction(() => document.querySelector('#deck').dataset.deckMotion === 'opening');
    await settled(host);
    for (const value of ['0', '1', '2', '3', '5', '8', '13', '21', '34']) {
      if (await deck(host).getAttribute('data-deck-open') !== 'true') await own(host).click();
      await settled(host);
      await hand(host).locator(`button[data-card="${value}"]`).click();
      await host.waitForFunction(value => document.querySelector('#own').value === value, value);
      await settled(host);
    }
    await own(host).focus();
    await host.keyboard.press('Enter');
    await settled(host);
    assert.equal(await hand(host).locator('button[data-card="34"]').evaluate(el => el === document.activeElement), true);
    await host.keyboard.press('Enter');
    await settled(host);
    await hostContext.setOffline(true);
    await host.locator('#recovery').waitFor({ state: 'visible' });
    assert.equal(await own(host).isDisabled(), true);
    await host.keyboard.press('Escape');
    assert.equal(await host.locator('#recovery').isVisible(), true);
    await capture(host, 'recovery-1440');
    await hostContext.setOffline(false);
    await host.locator('#recovery').waitFor({ state: 'hidden' });
    assert.equal(await own(host).getAttribute('value'), '34');
    assert.equal(await host.locator('#summary').evaluate(el => el === document.activeElement), true);
    for (const [width, height] of [[1280,720], [1366,768], [1180,820], [1024,768], [1440,800]]) {
      await host.setViewportSize({ width, height });
      await own(host).click();
      await settled(host);
      const box = await own(host).boundingBox();
      assert.equal(box.width, 120); assert.equal(box.height, 170);
      const caption = await host.locator('[data-seat="1"] [data-avatar]').boundingBox();
      const table = await host.locator('.table').boundingBox();
      assert.ok(caption.y + caption.height <= table.y, 'top captions clear the table');
      await capture(host, `voting-${width}-${height}`);
      await own(host).click();
      await settled(host);
    }
    const layout = await host.evaluate(() => window.roomLayout);
    assert.equal(layout.overflow, null, JSON.stringify(layout.overflow));
    assert.deepEqual(layout.motions.sort(), ['closing', 'opening'], 'checked real animation frames in both directions');
    await host.reload();
    await host.locator('#game').waitFor({ state: 'visible' });
    assert.equal(await own(host).getAttribute('value'), '34');
    assert.equal(await deck(host).getAttribute('data-deck-open'), 'false');
    const roomUrl = host.url();
    const roomId = new URL(roomUrl).searchParams.get('id');
    for (let i = 0; i < 6; i++) {
      const context = await browser.newContext();
      const response = await context.request.post(`${base}/api/rooms/${roomId}/join`, {
        headers: { Origin: base }, data: { name: i === 0 ? 'A very long participant name that wraps' : `Player ${i + 3}` },
      });
      assert.equal(response.status(), 200);
    }
    await host.waitForFunction(() => document.querySelectorAll('#participants li[aria-hidden=false]').length === 8);
    for (const [width, height] of [[1440,900], [1280,720]]) {
      await host.setViewportSize({ width, height });
      await capture(host, `full-room-${width}`);
    }
    const extra = await browser.newPage();
    await extra.goto(roomUrl);
    await extra.locator('#name').fill('Ninth player');
    await extra.locator('button[type=submit]').click();
    await extra.locator('#form-error').waitFor({ state: 'visible' });
    assert.match(await extra.locator('#form-error').textContent(), /full/i);
    await guest.goto(`${base}/room?id=invalid`);
    await guest.locator('#unavailable').waitFor({ state: 'visible' });
    await capture(guest, 'unavailable-1440');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('form errors keep InlineAlert structure and permit retry', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route('**/api/rooms', route => route.fulfill({ status: 503, json: { message: 'Please retry.' } }));
    await page.goto(base);
    await page.locator('#show-create').click();
    await page.locator('#name').fill('Daring Dolphin');
    await page.locator('button[type=submit]').filter({ hasText: 'Create room' }).click();
    await page.locator('#form-error').waitFor({ state: 'visible' });
    assert.match(await page.locator('#form-error [data-inline-alert-title]').textContent(), /Please retry/);
    assert.equal(await page.locator('#form-error img').count(), 1);
    assert.equal(await page.locator('#name').inputValue(), 'Daring Dolphin', 'failed submissions preserve the edited name');
    assert.equal(await page.locator('button[type=submit]').filter({ hasText: 'Create room' }).isEnabled(), true);
  } finally { await browser.close(); }
});
