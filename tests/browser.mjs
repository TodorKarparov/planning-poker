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
    const guestContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 2 });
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
    assert.equal(await host.locator('#consensus-icon').isVisible(), false);
    await host.locator('#host-action').click();
    for (const page of [host, guest]) {
      await hand(page).locator('button[data-card="3"]').click();
      await page.waitForFunction(() => document.querySelector('#own').value === '3');
    }
    await host.locator('#host-action').click();
    await guest.locator('#consensus-icon').waitFor();
    const party = guest.locator('#consensus-icon img');
    assert.equal(await party.getAttribute('src'), '/assets/consensus.svg');
    await party.evaluate(image => image.decode());
    assert.equal(await party.evaluate(image => getComputedStyle(image).borderRadius), '0px', 'the party hat must not be clipped');
    assert.equal(await guest.locator('#summary-text').textContent(), 'Everyone voted 3!');
    assert.equal(await guest.locator('#table-art').isVisible(), false);
    await guest.locator('.table').screenshot({ path: `${output}/consensus-2x.png` });
    await host.locator('#host-action').click();
    await host.waitForFunction(() => document.querySelector('#game').dataset.phase === 'voting');
    assert.equal(await host.locator('#consensus-icon').isVisible(), false);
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

test('PR feedback: grouped invite fields, stable copy buttons, room menu and balanced spacing', { timeout: 60000 }, async () => {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await context.newPage();
    await page.goto(base);
    await page.locator('#show-create').click();
    await page.locator('#name').fill('Curious Capybara');
    assert.equal(await page.locator('#name-label').evaluate(el => getComputedStyle(el).fontWeight), '400');
    await page.locator('button[type=submit]').filter({ hasText: 'Create room' }).click();
    await page.locator('#game').waitFor({ state: 'visible' });
    const roomUrl = page.url();
    assert.equal(await page.locator('.team-avatar img').getAttribute('src'), '/assets/team-panda.svg');
    assert.equal(await page.locator('link[rel="icon"]').getAttribute('href'), '/assets/team-panda.svg');
    assert.match(await page.locator('#table-art').getAttribute('src'), /\.svg$/);
    assert.equal(await page.locator('#summary').evaluate(el => getComputedStyle(el).fontWeight), '400');
    for (const [width, height] of [[1440,900], [1280,720], [1366,768], [1180,820], [1024,768], [1440,800], [1600,1000], [1920,1080]]) {
      await page.setViewportSize({ width, height });
      await capture(page, `feedback-room-${width}-${height}`);
      const card = await own(page).boundingBox();
      const invite = await page.locator('#invite').boundingBox();
      assert.equal(invite.y, 32, '32px above header controls');
      assert.equal(height - card.y - card.height, 32, '32px below own card even on tall screens');
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [id, border] of [['table-link', 'rgb(198, 191, 233)'], ['link', 'rgb(212, 210, 212)']]) {
      if (id === 'link') {
        await page.locator('#invite').click();
        assert.equal(await page.locator('#link').evaluate(el => el.scrollLeft), 0, 'opening shows the start of the URL');
        assert.equal(await page.locator('#share .link-bar').evaluate(el => getComputedStyle(el).outlineStyle), 'none', 'opening does not focus the text field');
        assert.equal(await page.locator('[data-copy="link"]').evaluate(el => el === document.activeElement), true, 'copy is immediately keyboard accessible');
      }
      const input = page.locator(`#${id}`);
      const group = input.locator('..');
      const button = page.locator(`[data-copy="${id}"]`);
      await input.blur();
      const style = await group.evaluate(el => {
        const groupStyle = getComputedStyle(el), buttonStyle = getComputedStyle(el.querySelector('button'));
        return { border: groupStyle.borderColor, borderWidth: groupStyle.borderWidth, radius: groupStyle.borderRadius, buttonRadius: buttonStyle.borderRadius };
      });
      assert.equal(style.border, border);
      assert.equal(style.borderWidth, '1px');
      assert.equal(style.radius, style.buttonRadius);
      const before = await button.boundingBox();
      if (id === 'link') {
        const panel = await page.locator('#share').boundingBox();
        const field = await group.boundingBox();
        assert.equal(panel.height, 134, 'reference dropdown height');
        assert.equal(field.x - panel.x, 24);
        assert.equal(field.y - panel.y, 56);
        assert.equal(field.width, 456);
        assert.equal(field.height, 54);
        assert.equal(before.width, 134, 'reference copy button width');
        assert.equal(before.x + before.width, field.x + field.width, 'button ends flush with the field');
      }
      await capture(page, `feedback-${id}-default`);
      await page.locator(id === 'link' ? '#share' : '.table').screenshot({ path: `${output}/feedback-${id}-detail.png` });
      await input.focus();
      assert.equal(await input.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
      assert.equal(await group.evaluate(el => getComputedStyle(el).borderColor), border, 'border stays around the whole group on focus');
      assert.equal(await group.evaluate(el => getComputedStyle(el).outlineStyle), 'solid', 'keyboard focus remains visible around the group');
      await capture(page, `feedback-${id}-focus`);
      await button.click();
      await page.waitForFunction(id => document.querySelector(`[data-copy="${id}"]`).textContent === 'Copied!', id);
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), roomUrl);
      assert.deepEqual(await button.boundingBox(), before, 'copy confirmation does not move or resize the button');
      await capture(page, `feedback-${id}-copied`);
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#share').isVisible(), false);
    await page.locator('.welcome-team').click();
    assert.equal(page.url(), roomUrl, 'room identity no longer navigates away');
    assert.equal(await page.locator('#room-menu').isVisible(), true);
    await capture(page, 'feedback-room-menu');
    await page.locator('#summary').click();
    assert.equal(await page.locator('#room-menu').isVisible(), false, 'outside click dismisses room options');
    await page.locator('.welcome-team').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.welcome-team').evaluate(el => el === document.activeElement), true, 'Escape restores trigger focus');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('#room-menu a').evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('Enter');
    await page.waitForURL(`${base}/`);
  } finally { await browser.close(); }
});
