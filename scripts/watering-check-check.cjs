const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { languages, prefix, htmlLang } = require('./locale-registry.cjs');

const origin = 'http://127.0.0.1:4173';
const guide = 'guides/watering-houseplants/';
const tool = '[data-watering-check]';
const formSelector = '[data-watering-check-form]';
const resultsSelector = '[data-watering-check-results]';

async function check(browser, lang) {
  const base = prefix(lang);
  const context = await browser.newContext({ locale: htmlLang(lang), viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true });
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
    const url = origin + base + guide + '?test=private-answer';
    await page.goto(url);
    await page.locator('.cookie-banner [data-action="reject"]').click();

    const form = page.locator(formSelector);
    const results = page.locator(resultsSelector);
    const submit = form.getByRole('button', { name: /./ });
    const events = () => page.evaluate(() => (window.dataLayer || []).map(args => Array.from(args)));
    const choice = (name, value) => form.locator(`input[name="${name}"][value="${value}"]`);

    const checkAnswer = async (answers, expected) => {
      for (const [name, value] of Object.entries(answers)) {
        await choice(name, value).check();
      }
      await submit.click();
      const visible = results.locator('[data-watering-check-outcome]:visible');
      assert.equal(await visible.count(), 1, `${lang}: one result is visible`);
      assert.equal(await visible.getAttribute('data-watering-check-outcome'), expected);
      const heading = visible.getByRole('heading');
      assert.equal(await heading.evaluate(el => document.activeElement === el), true);
      await page.waitForFunction(() => {
        const heading = document.activeElement.getBoundingClientRect();
        const bar = document.querySelector('.mobile-download').getBoundingClientRect();
        return heading.top >= bar.bottom && heading.top < window.innerHeight / 2;
      });
      assert.equal(page.url(), url);
    };

    await submit.click();
    assert.equal(await form.evaluate(el => el.checkValidity()), false);
    assert.equal(await results.isVisible(), false);
    await checkAnswer({ moisture: 'damp', preference: 'partial', drainage: 'open' }, 'wait');
    const reminder = results.locator('[data-watering-check-reminder]');
    assert.equal(await reminder.getAttribute('href'), base + 'plant-watering-reminder/');
    const store = results.locator('[data-analytics-cta="watering-check"]');
    const storeUrl = new URL(await store.getAttribute('href'));
    assert.equal(storeUrl.hostname, 'apps.apple.com');
    assert.match(storeUrl.pathname, /id6818604360\/?$/);
    assert.deepEqual(await events(), [], `${lang}: the tool works after analytics rejection`);
    assert.equal(network.filter(url => url.includes('googletagmanager')).length, 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, `${lang}: no mobile overflow`);

    if (lang === 'en') {
      await checkAnswer({ moisture: 'wet', preference: 'partial', drainage: 'closed' }, 'wet');
      await checkAnswer({ moisture: 'unknown', preference: 'partial', drainage: 'open' }, 'test');
      await checkAnswer({ moisture: 'dry', preference: 'partial', drainage: 'unknown' }, 'drainage');
      await checkAnswer({ moisture: 'dry', preference: 'partial', drainage: 'closed' }, 'drainage');
      await checkAnswer({ moisture: 'dry', preference: 'unknown', drainage: 'open' }, 'preference');
      await checkAnswer({ moisture: 'dry', preference: 'thorough', drainage: 'open' }, 'deeper');
      await checkAnswer({ moisture: 'dry', preference: 'moist', drainage: 'open' }, 'water');
      await checkAnswer({ moisture: 'dry', preference: 'partial', drainage: 'open' }, 'water');
      await choice('moisture', 'wet').focus();
      await page.keyboard.press('Space');
      assert.equal(await choice('moisture', 'wet').isChecked(), true);
      assert.equal(await results.isVisible(), false, 'changing an answer hides the old result');

      await page.goto(url, { waitUntil: 'load' });
      await page.locator('.cookie-settings').click();
      await page.locator('.cookie-dialog [data-action="accept"]').click();
      await page.locator('#lilora-google-tag').waitFor({ state: 'attached' });
      await checkAnswer({ moisture: 'dry', preference: 'partial', drainage: 'open' }, 'water');
      for (const link of [reminder, store]) {
        await link.evaluate(el => el.addEventListener('click', event => event.preventDefault(), { once: true }));
        await link.click();
      }
      await page.locator(tool).evaluate(el => el.dispatchEvent(new CustomEvent('lilora:watering-check', {
        bubbles: true,
        detail: { action: 'untracked', moisture: 'dry' },
      })));
      const recorded = (await events()).filter(([, event]) => event?.startsWith?.('watering_check_'));
      assert.deepEqual(recorded.map(([, name]) => name), [
        'watering_check_start', 'watering_check_complete', 'watering_check_reminder_click', 'watering_check_store_click',
      ]);
      for (const [, name, params] of recorded) {
        assert.deepEqual(params, {
          language: 'en', page_path: '/' + guide, page_type: 'guide',
          ...(name === 'watering_check_store_click' ? { cta_placement: 'watering-check' } : {}),
        });
      }
      assert.equal((await events()).filter(([, name]) => name === 'app_store_click').length, 1);
      assert.equal(network.filter(url => url.includes('googletagmanager')).length, 1);

      await page.goto(url);
      await page.locator('.toc summary').click();
      await page.locator('.toc a[href="#watering-check"]').click();
      await page.waitForURL(url + '#watering-check');
      await page.waitForFunction(() => {
        const title = document.querySelector('#watering-check-title').getBoundingClientRect();
        const bar = document.querySelector('.mobile-download').getBoundingClientRect();
        return title.top >= bar.bottom && title.top < window.innerHeight / 2;
      });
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
      assert.equal(await page.locator(formSelector).isVisible(), false);
      assert.equal(await page.locator('[data-watering-check-fallback]').isVisible(), true);
    } finally {
      await context.close();
    }
    console.log(`Watering check passed in ${languages.length} languages, including all results, consent and keyboard input.`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
