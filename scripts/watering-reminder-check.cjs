const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright-core');
const { languages, prefix, htmlLang } = require('./locale-registry.cjs');

const origin = 'http://127.0.0.1:4173';
const { url: store } = JSON.parse(readFileSync('config/app-store.json', 'utf8'));
const hero = 'a[data-analytics-cta="watering-reminder-hero"]';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    for (const language of languages) {
      const base = prefix(language);
      const guide = base + 'guides/watering-houseplants/';
      const path = base + 'plant-watering-reminder/';
      const context = await browser.newContext({
        viewport: { width: 320, height: 667 },
        locale: htmlLang(language),
        javaScriptEnabled: false,
        isMobile: true,
        hasTouch: true,
      });
      try {
        const page = await context.newPage();
        await page.goto(origin + base);
        const homepageLink = page.locator('a[data-analytics-cta="home-watering-reminder"]');
        assert.equal(await homepageLink.getAttribute('href'), path, language);
        await homepageLink.click();
        assert.equal(new URL(page.url()).pathname, path, language);

        const download = page.locator(hero);
        assert.equal(await download.getAttribute('href'), store, language);
        const box = await download.boundingBox();
        assert.ok(box && box.height >= 44 && box.y + box.height <= 667, language);
        assert.equal(await page.locator('.mobile-download').count(), 0, language);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), language);

        const guideLink = page.locator(`main a[href="${guide}#watering-check"]`);
        await guideLink.click();
        assert.equal(new URL(page.url()).pathname, guide, language);
        assert.equal(new URL(page.url()).hash, '#watering-check', language);
        assert.equal(await page.locator('#watering-check').isVisible(), true, language);
        const jump = page.locator('header .article-check-link');
        assert.equal(await jump.getAttribute('href'), '#watering-check', language);
        assert.ok((await jump.boundingBox()).height >= 44, language);

        await page.goto(origin + base + 'guides/');
        assert.equal(
          await page.locator('.hub-hero a.article-check-link').getAttribute('href'),
          guide + '#watering-check',
          language,
        );
      } finally {
        await context.close();
      }
    }

    for (const language of languages) {
      const context = await browser.newContext({
        viewport: { width: 320, height: 568 },
        locale: 'en-US',
        isMobile: true,
        hasTouch: true,
      });
      try {
        const page = await context.newPage();
        for (const [path, action] of [[prefix(language), 'home-hero'],
          [prefix(language) + 'plant-watering-reminder/', 'watering-reminder-hero']]) {
          await page.goto(origin + path);
          await page.locator('.cookie-banner').waitFor();
          await page.evaluate(() => document.fonts.ready);
          const badge = page.locator(`a[data-analytics-cta="${action}"] img`);
          const clearOfConsent = await badge.evaluate(image => {
            const rect = image.getBoundingClientRect();
            const y = rect.top + rect.height / 2;
            return rect.width > 0 && rect.height >= 40 &&
              image === document.elementFromPoint(rect.left + rect.width / 2, y);
          });
          assert.ok(clearOfConsent, `${path}: download badge is reachable on first visit`);
        }
      } finally {
        await context.close();
      }
    }

    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await desktop.goto(origin + '/plant-watering-reminder/');
    await desktop.evaluate(() => document.fonts.ready);
    assert.equal(await desktop.locator('main img[src*="/app-store/qr/"]').first().isVisible(), true);
    console.log('Watering reminder funnel verified in ten languages without JavaScript, with first-visit consent on a short phone, and on desktop.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
