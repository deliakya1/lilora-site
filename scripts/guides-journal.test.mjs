import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { articlePath, escape } from "./layout.mjs";

// Prompt 06: eight care guides and four journal posts in all supported languages.
import { languages, prefix, htmlLang, languageOptions, descriptionRange, isCJK, languageOfPath } from './locale-registry.mjs';
const pieces = {
  "overwatering-vs-underwatering": "guide",
  "root-rot": "guide",
  "houseplant-pests": "guide",
  "houseplant-humidity": "guide",
  "fertilizing-houseplants": "guide",
  "propagating-cuttings": "guide",
  "winter-houseplant-care": "guide",
  "potting-mix-and-drainage": "guide",
  "check-before-you-water": "post",
  "autumn-plant-reset": "post",
  "moving-house-with-plants": "post",
  "keeping-a-plant-care-journal": "post",
};
const institutional =
  /(extension|\.edu\/|\.edu$|rhs\.org\.uk|missouribotanicalgarden\.org|efsa\.europa\.eu|ucanr\.edu|uconn\.edu|unl\.edu)/;
const articles = JSON.parse(readFileSync("editorial/articles.json", "utf8"));
const source = (slug, lang) =>
  readFileSync(`content/articles/${slug}/${lang}.md`, "utf8");
const built = (article, lang) =>
  readFileSync("." + articlePath(article, lang) + "index.html", "utf8");
const words = (text) => text.split(/\s+/).filter(Boolean).length;

test("all twelve pieces exist in every supported language with the right type", () => {
  for (const [slug, type] of Object.entries(pieces)) {
    const article = articles.find((a) => a.slug === slug);
    assert.ok(article, slug);
    assert.equal(article.type, type, slug);
    for (const lang of languages) {
      assert.ok(article[lang], `${slug}/${lang}`);
      assert.ok(article[lang].description.length <= 165, `${slug}/${lang} description length`);
      assert.ok(article[lang].sections.length >= 6, `${slug}/${lang} sections`);
      assert.ok(article[lang].answer.length > (isCJK(lang) ? 50 : 100), `${slug}/${lang} short answer`);
      assert.ok(
        (isCJK(lang) ? article[lang].sections.map(s => s.html.replace(/<[^>]+>/g, "")).join("").length >= 800 : words(article[lang].sections.map(s => s.html.replace(/<[^>]+>/g, " ")).join(" ")) >= 400),
        `${slug}/${lang} body length`,
      );
      assert.ok(
        article[lang].sections.some((s) => /<h3>/.test(s.html) && s.html.match(/<h3>/g).length >= 3),
        `${slug}/${lang} FAQ with at least three questions`,
      );
    }
  }
});

test("each piece cites at least three institutional sources inline in every language", () => {
  for (const slug of Object.keys(pieces)) {
    const article = articles.find((a) => a.slug === slug);
    const listed = article.sources.map((s) => s.url);
    assert.ok(listed.length >= 3, slug);
    for (const url of listed) assert.match(url, institutional, `${slug}: ${url}`);
    for (const lang of languages) {
      const cited = new Set(
        [...source(slug, lang).matchAll(/\]\((https?:\/\/[^\s)]+)\)/g)].map((m) => m[1]),
      );
      assert.ok(cited.size >= 3, `${slug}/${lang} inline citations`);
      for (const url of cited) assert.ok(listed.includes(url), `${slug}/${lang}: unlisted source ${url}`);
    }
  }
});

test("internal links resolve, stay in language where possible, and reach at least three guides", () => {
  for (const slug of Object.keys(pieces)) {
    for (const lang of languages) {
      const links = [...source(slug, lang).matchAll(/\]\((\/[^\s)]*)\)/g)].map((m) => m[1]);
      const guides = new Set(links.filter((l) => /\/(guides|blog)\/[a-z-]+\/$/.test(l)));
      assert.ok(guides.size >= 3, `${slug}/${lang}: ${guides.size} internal article links`);
      for (const link of links) {
        assert.ok(existsSync("." + link.split("#")[0] + (link.endsWith("/") ? "index.html" : "")), `${slug}/${lang}: ${link}`);
        const home = prefix(lang);
        if (languageOfPath(link) !== lang && /\/(guides|blog)\//.test(link)) {
          assert.fail(`${slug}/${lang}: ${link} must use the available ${lang} translation`);
        }
      }
    }
  }
});

test("no English body under another language", () => {
  const english = /\b(the|and|with|your|water|plant|leaves|before|should|when)\b/gi;
  for (const slug of Object.keys(pieces)) {
    for (const lang of languages.filter((l) => l !== "en")) {
      const text = source(slug, lang)
        .replace(/<span lang="en">[^<]*<\/span>/g, "")
        .replace(/<strong lang="en">[^<]*<\/strong>/g, "")
        .replace(/\[[^\]]*\]\([^)]*\)/g, "")
        .replace(/<[^>]+>/g, " ");
      const hits = (text.match(english) || []).length;
      assert.ok((isCJK(lang) ? (text.match(english) || []).join("").length / Math.max(text.replace(/[^\p{L}]/gu, "").length, 1) : hits / words(text)) < 0.01, `${slug}/${lang}: ${hits} English function words`);
      const page = built(articles.find((a) => a.slug === slug), lang);
      assert.match(page, new RegExp(`<html lang="${htmlLang(lang)}"`));
    }
  }
});

test("every article image has alt text, size, a visible credit and a CREDITS.md record", () => {
  const credits = readFileSync("assets/images/articles/CREDITS.md", "utf8");
  for (const slug of Object.keys(pieces)) {
    for (const lang of languages) {
      const md = source(slug, lang);
      for (const [figure] of md.matchAll(/<figure[^>]*><img[^>]+>[\s\S]*?<\/figure>/g)) {
        const img = figure.match(/<img[^>]+>/)[0];
        const src = img.match(/src="([^"]+)"/)[1];
        assert.match(img, /alt="[^"]{20,}"/, `${slug}/${lang} alt`);
        assert.match(img, /width="\d+" height="\d+"/, `${slug}/${lang} size`);
        assert.ok(existsSync("." + src), src);
        assert.ok(credits.includes(src), `${src} missing from CREDITS.md`);
        assert.ok(credits.includes(slug), `${slug} missing from CREDITS.md`);
        assert.match(figure, /<figcaption[^>]*>[^<]+<a href="\/(?:[a-z]{2}(?:-[a-z]+)?\/)?editorial\/#imagery">/, `${slug}/${lang} credit`);
      }
    }
  }
});

test("new pieces avoid banned brand words and filler conclusions", () => {
  const banned = /\b(unlock|seamless|effortless|elevate|empower|supercharge|revolutioni[sz]e|journey|magic|game-changer|let's dive in|in today's busy world|ai-powered|in conclusion)\b/i;
  for (const slug of Object.keys(pieces)) assert.doesNotMatch(source(slug, "en"), banned, slug);
});

test("hubs and sitemap include every new page", () => {
  const sitemap = languages.map((l) => readFileSync(`sitemap-${l}.xml`, "utf8")).join("\n");
  for (const slug of Object.keys(pieces)) {
    const article = articles.find((a) => a.slug === slug);
    for (const lang of languages) {
      const path = articlePath(article, lang);
      assert.ok(sitemap.includes(`<loc>https://lilora.app${path}</loc>`), path);
      const hub = prefix(lang).slice(1) + (article.type === "post" ? "blog" : "guides") + "/index.html";
      assert.ok(readFileSync(hub, "utf8").includes(`href="${path}"`), `${hub}: ${path}`);
    }
  }
});

test("field illustrations keep their responsive files, translated descriptions and credit", () => {
  const imageCopy = JSON.parse(readFileSync("content/field-images.json", "utf8"));
  for (const article of articles.filter(item => item.fieldImage)) {
    const stem = "/assets/images/field/" + article.fieldImage;
    for (const width of [360, 720, 1200]) assert.ok(existsSync("." + stem + "-" + width + ".webp"));
    for (const lang of languages) {
      const figure = built(article, lang).match(/<figure class="field-figure">([\s\S]*?)<\/figure>/)?.[1];
      assert.ok(figure, article.slug + "/" + lang);
      assert.ok(imageCopy[lang][article.fieldImage]);
      assert.ok(figure.includes(`alt="${escape(imageCopy[lang][article.fieldImage])}"`));
      assert.ok(figure.includes(`href="${prefix(lang)}editorial/#imagery"`));
      for (const width of [360, 720, 1200]) assert.ok(figure.includes(`${stem}-${width}.webp ${width}w`));
    }
  }
});
