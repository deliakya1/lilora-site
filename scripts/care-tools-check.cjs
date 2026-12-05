const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { chromium } = require("playwright-core");
const { languages, prefix, htmlLang } = require("./locale-registry.cjs");

const origin = process.env.CARE_TOOLS_ORIGIN || "http://127.0.0.1:4173";
const slugs = { leaf: "yellow-leaf-checker", light: "grow-light-calculator", cutting: "pothos-propagation-checker" };

// Each rule is exercised, including conflicting observations and the unknown-soil answer.
const examples = {
  leaf: [
    [{ pattern: "pests", soil: "wet" }, "pests"],
    [{ pattern: "older", soil: "wet" }, "wet"],
    [{ pattern: "several", soil: "dry" }, "dry"],
    [{ pattern: "older", soil: "unknown" }, "unknown"],
    [{ pattern: "older", soil: "moist" }, "older"],
    [{ pattern: "several", soil: "moist" }, "changes"],
  ],
  cutting: [
    [{ stem: "leaf", roots: "long" }, "leaf"],
    [{ stem: "soft", roots: "long" }, "soft"],
    [{ stem: "firm", roots: "none" }, "none"],
    [{ stem: "firm", roots: "short" }, "short"],
    [{ stem: "firm", roots: "long" }, "long"],
  ],
};

async function openWithDelayedScript(page, url) {
  let resume;
  const hold = new Promise(resolve => { resume = resolve; });
  const path = "**/assets/care-tools.js";
  await page.route(path, async route => { await hold; await route.continue(); });
  try {
    await page.goto(url, { waitUntil: "commit" });
    const method = page.locator("#tool-method");
    await method.waitFor();
    // A remote document can be parsed before its render-blocking styles arrive.
    await page.waitForFunction(() => [...document.querySelectorAll('link[rel="stylesheet"]')].every(link => link.sheet));
    await method.evaluate(async element => {
      element.getBoundingClientRect();
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
    });
    const before = await method.boundingBox();
    resume();
    await page.waitForLoadState("load");
    const after = await method.boundingBox();
    assert.ok(Math.abs(after.y - before.y) <= 1, url + " must reserve its form height before JavaScript loads");
  } finally {
    resume();
    await page.unroute(path);
  }
}

async function checkLanguage(browser, lang) {
  const copy = JSON.parse(readFileSync(`pages/tools/${lang}.json`, "utf8"));
  const path = prefix(lang) + "tools/";
  const context = await browser.newContext({ locale: htmlLang(lang), viewport: { width: 320, height: 760 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const offlineJS = await browser.newContext({ javaScriptEnabled: false, locale: htmlLang(lang) });
  try {
    await context.addInitScript(() => localStorage.setItem("lilora.cookie-preferences.v2", JSON.stringify({ version: 2, analytics: false, savedAt: Date.now() })));
    const requests = [], errors = [];
    const page = await context.newPage(), fallback = await offlineJS.newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", req => { if (["xhr", "fetch"].includes(req.resourceType()) || new URL(req.url()).origin !== origin) requests.push(req.url()); });
    await page.goto(origin + path);
    assert.deepEqual(await page.locator(".tool-card").evaluateAll(links => links.map(link => link.getAttribute("href"))), Object.values(slugs).map(slug => path + slug + "/"));
    const thumbnails = await page.locator(".tool-card img").evaluateAll(images => Promise.all(images.map(async image => {
      image.loading = "eager";
      await image.decode();
      return new URL(image.currentSrc).pathname;
    })));
    assert.ok(thumbnails.every(path => path.endsWith("-360.webp")), "small mobile cards use the small images");
    assert.equal(await page.locator(`.mobile-nav a[href="${path}"]`).count(), 1);
    for (const [key, slug] of Object.entries(slugs)) {
      const url = origin + path + slug + "/";
      if (lang === "en") await openWithDelayedScript(page, url);
      else await page.goto(url);
      await fallback.goto(url);
      assert.ok(await page.locator(".tool-heading img").evaluate(async image => { await image.decode(); return image.currentSrc.endsWith("-360.webp"); }));
      const form = page.locator(".tool-panel form"), submit = form.locator("[type=submit]");
      const result = page.locator(".tool-result");
      assert.equal(await fallback.locator(".tool-panel form").isVisible(), false);
      assert.equal(await fallback.locator("[data-tool-fallback]").isVisible(), true);
      assert.equal(await fallback.locator("#tool-method h2").textContent(), copy[key].methodTitle);
      if (key !== "light") {
        await fallback.locator(".tool-reference summary").focus();
        await fallback.keyboard.press("Enter");
        assert.equal(await fallback.locator("[data-outcome]:visible").count(), examples[key].length);
      } else {
        assert.equal(await fallback.locator(".tool-example p").textContent(), copy.light.example);
      }
      await submit.click();
      assert.ok(await form.locator("[aria-invalid=true]").count());
      assert.equal(await page.evaluate(() => document.activeElement.name), key === "light" ? "ppfd" : key === "leaf" ? "pattern" : "stem");
      if (key === "light") {
        await form.locator("[data-fill-example]").click();
        const number = n => new Intl.NumberFormat(htmlLang(lang), { maximumSignificantDigits: 4 }).format(n);
        const expected = n => number(n) + " mol·m⁻²·d⁻¹";
        assert.equal(await result.locator("h3").textContent(), expected(6.48));
        for (const [ppfd, hours, total] of [["100", "12,5", 4.5], ["１２５．５", "8", 3.6144], ["0", "24", 0], ["150", "0", 0]]) {
          await form.locator("#ppfd").fill(ppfd);
          await form.locator("#hours").fill(hours);
          assert.equal(await result.isVisible(), false);
          await form.locator("#hours").press("Enter");
          assert.equal(await result.locator("h3").textContent(), expected(total), url);
        }
        for (const [name, value] of [["hours", "24.1"], ["hours", "-1"], ["ppfd", "1,2.3"]]) {
          await form.locator("#hours").fill("12");
          await form.locator("#" + name).fill(value);
          await submit.click();
          assert.equal(await form.locator("#" + name + "-error").isVisible(), true);
          assert.equal(await result.isVisible(), false);
        }
      } else {
        for (const [values, answer] of examples[key]) {
          for (const [name, value] of Object.entries(values)) await form.locator(`input[name="${name}"][value="${value}"]`).check();
          assert.equal(await result.isVisible(), false);
          await submit.click();
          assert.equal(await result.locator("h3").textContent(), copy[key].results[answer][0], url);
          assert.equal(await result.locator("[data-advice]").textContent(), copy[key].results[answer][1], url);
          assert.equal(await result.locator("h3").evaluate(el => document.activeElement === el), true);
        }
      }
      assert.equal(page.url(), url);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    assert.deepEqual(requests, [], lang);
    assert.deepEqual(errors, [], lang);
  } finally {
    await context.close();
    await offlineJS.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    for (const lang of languages) await checkLanguage(browser, lang);
    console.log(`Verified all three tools in ${languages.length} languages, including keyboard input, validation, local calculations and no-JavaScript references.`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
