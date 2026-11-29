const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { languages, prefix, htmlLang } = require('./locale-registry.cjs');

const origin = 'http://127.0.0.1:4173';
const guide = 'guides/indoor-plant-light-guide/';
const finder = 'plants/finder/';
const lightCheck = '[data-light-check]';
const result = outcome => `[data-light-check-outcome="${outcome}"]`;
const cookieBanner = '.cookie-banner';

async function check(browser, lang) {
  const base = prefix(lang);
  const context = await browser.newContext({ locale: htmlLang(lang), viewport: { width: 320, height: 760 } });
  const network = [];
  try {
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(origin + '/')) return route.continue();
      network.push(url);
      return route.fulfill({ status: 200, body: '' });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + base + guide + '?test=private-answer');
    const form = page.locator('[data-light-check-form]');
    const submit = form.getByRole('button', { name: /./ });
    const choice = (name, value) => form.locator(`input[name="${name}"][value="${value}"]`);
    const events = () => page.evaluate(() => (window.dataLayer || []).map(args => Array.from(args)));

    await page.locator(cookieBanner + ' [data-action="reject"]').click();
    await submit.click();
    assert.equal(await form.evaluate(el => el.checkValidity()), false, `${lang}: incomplete questions stay in the form`);
    assert.equal(await page.locator('[data-light-check-results]').isVisible(), false);

    await choice('sun', 'none').check();
    await choice('daylight', 'bright').check();
    await submit.click();
    const medium = page.locator(result('medium'));
    assert.equal(await medium.isVisible(), true, `${lang}: indirect daylight yields the expected result`);
    assert.equal(await medium.getByRole('heading').evaluate(el => el === document.activeElement), true, `${lang}: focus follows the result`);
    assert.deepEqual(await events(), [], `${lang}: light check respects denial`);
    assert.equal(network.filter(url => url.includes('googletagmanager')).length, 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    const finderLink = medium.locator('[data-light-check-finder]');
    const destination = origin + base + finder + '#light=medium';
    assert.equal(await finderLink.getAttribute('href'), base + finder + '#light=medium');
    await finderLink.click();
    await page.waitForURL(destination);
    assert.equal(await page.locator('[data-finder-form] input[name="light"][value="medium"]').isChecked(), true);
    assert.equal(await page.locator('[data-finder-form] input[name="level"]:checked').count(), 0);
    assert.equal(await page.locator('[data-finder-results]').isVisible(), false);

    await page.goto('about:blank');
    await page.goto(origin + base + finder + '#light=unknown');
    assert.equal(await page.locator('[data-finder-form] input[name="light"]:checked').count(), 0);

    if (lang === 'en') {
      await page.goto(origin + base + guide + '?test=private-answer');
      await page.locator('.cookie-settings').click();
      await page.locator('.cookie-dialog [data-action="accept"]').click();
      await page.locator('#lilora-google-tag').waitFor({ state: 'attached' });
      await choice('sun', 'none').focus();
      await page.keyboard.press('Space');
      await choice('daylight', 'unsure').check();
      await submit.click();
      const unsure = page.locator(result('unsure'));
      assert.equal(await unsure.isVisible(), true);
      assert.equal(await unsure.locator('[data-light-check-finder]').count(), 0);
      await choice('daylight', 'bright').check();
      await submit.click();
      const store = page.locator('[data-light-check-results] [data-analytics-cta="light-check"]');
      const storeUrl = new URL(await store.getAttribute('href'));
      assert.equal(storeUrl.hostname, 'apps.apple.com');
      assert.match(storeUrl.pathname, /id6818604360\/?$/);
      for (const link of [store, finderLink]) {
        await link.evaluate(el => el.addEventListener('click', event => event.preventDefault(), { once: true }));
        await link.click();
      }
      await page.locator(lightCheck).evaluate(el => el.dispatchEvent(new CustomEvent('lilora:light-check', { bubbles: true, detail: { action: 'untracked' } })));
      const recorded = (await events()).filter(([, event]) => event?.startsWith?.('light_check_'));
      assert.deepEqual(recorded.map(([, name]) => name), ['light_check_start', 'light_check_complete', 'light_check_complete', 'light_check_store_click', 'light_check_finder_click']);
      for (const [, name, params] of recorded) {
        assert.deepEqual(params, {
          language: 'en', page_path: '/' + guide, page_type: 'guide',
          ...(name === 'light_check_store_click' ? { cta_placement: 'light-check' } : {}),
        });
      }
      assert.equal((await events()).filter(([, name]) => name === 'app_store_click').length, 1);
      assert.equal(network.filter(url => url.includes('googletagmanager')).length, 1);
    }
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    for (const lang of languages) await check(browser, lang);
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(origin + '/tr/' + guide);
      assert.equal(await page.locator('[data-light-check-form]').isVisible(), false);
      assert.equal(await page.locator('[data-light-check-fallback]').isVisible(), true);
      assert.equal(await page.locator('[data-light-check-fallback] a[href="/tr/plants/finder/"]').count(), 1);
    } finally {
      await context.close();
    }
    console.log(`Light check passed in ${languages.length} languages, including consent, keyboard input and no-JavaScript fallback.`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
