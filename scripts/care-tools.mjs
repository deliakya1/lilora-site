import { readFileSync } from "node:fs";
import { articlePath, escape, htmlLang, languages, locales, organization, origin, prefix } from "./layout.mjs";
import { fieldImage, fieldImagePath } from "./field-images.mjs";
import { finderCopy, finderPath } from "./plant-finder.mjs";
import { lightCheckTitle } from "./light-check.mjs";
import { wateringCheckTitle } from "./watering-check.mjs";

const tools = {
  leaf: {
    slug: "yellow-leaf-checker", image: "yellow-leaf",
    guides: ["yellow-houseplant-leaves", "overwatering-vs-underwatering"],
    fields: { pattern: ["older", "several", "pests"], soil: ["wet", "dry", "moist", "unknown"] },
    sources: [
      ["Iowa State University Extension", "https://yardandgarden.extension.iastate.edu/faq/what-causes-leaves-my-houseplant-turn-yellow-or-brown-and-drop"],
      ["University of Maryland Extension", "https://extension.umd.edu/resource/diagnose-indoor-plant-problems"],
    ],
  },
  light: {
    slug: "grow-light-calculator", image: "grow-lamp",
    guides: ["grow-lights-for-houseplants", "indoor-plant-light-guide"],
    sources: [
      ["University of New Hampshire Extension", "https://extension.unh.edu/resource/supplemental-lighting-run-time-worksheet"],
      ["University of Missouri Extension", "https://extension.missouri.edu/publications/g6987"],
    ],
  },
  cutting: {
    slug: "pothos-propagation-checker", image: "pothos-node",
    guides: ["pothos-cuttings-in-water", "propagating-cuttings"],
    fields: { stem: ["firm", "leaf", "soft"], roots: ["none", "short", "long"] },
    sources: [["Iowa State University Extension", "https://yardandgarden.extension.iastate.edu/how-to/how-propagate-houseplants-stem-tip-cuttings"]],
  },
};
const copy = Object.fromEntries(languages.map(lang => [lang, JSON.parse(readFileSync(`pages/tools/${lang}.json`, "utf8"))]));
const pathFor = (lang, key) => prefix(lang) + "tools/" + (key ? tools[key].slug + "/" : "");
const arrow = '<span aria-hidden="true" class="tool-arrow">→</span>';

export function articleToolLink(slug, lang) {
  const match = Object.entries(tools).find(([, spec]) => spec.guides.includes(slug));
  if (!match) return "";
  const [key] = match;
  return `<a class="article-check-link" href="${pathFor(lang, key)}">${escape(copy[lang][key].title)} <span aria-hidden="true">→</span></a>`;
}

function toolHub(lang) {
  const c = copy[lang], base = prefix(lang);
  const cards = Object.entries(tools).map(([key, spec]) => `<li><a class="tool-card" href="${pathFor(lang, key)}">
    ${fieldImage(spec.image, lang, "toolCard", true)}
    <div class="tool-card-body"><h2>${escape(c[key].title)}</h2><p>${escape(c[key].teaser)}</p>${arrow}</div></a></li>`);
  const existing = [
    [finderPath(lang), finderCopy[lang].title],
    [base + "guides/watering-houseplants/#watering-check", wateringCheckTitle(lang)],
    [base + "guides/indoor-plant-light-guide/#light-check", lightCheckTitle(lang)],
  ];
  return `<div class="wrap care-tools">
    <nav class="breadcrumbs" aria-label="${escape(locales[lang].home)}"><a href="${base}">lilora</a><span>/</span><span aria-current="page">${escape(locales[lang].tools)}</span></nav>
    <header class="tool-hub-hero"><div><h1>${escape(c.hub.title)}</h1><p>${escape(c.hub.description)}</p></div>${fieldImage("care-bench", lang, "lead", true)}</header>
    <ul class="tool-cards">${cards.join("")}</ul>
    <section class="tool-more"><h2>${escape(c.more)}</h2><ul>${existing.map(([href, title]) => `<li><a href="${href}">${escape(title)} ${arrow}</a></li>`).join("")}</ul></section>
  </div>`;
}

function choiceField(name, values, labels, required) {
  return `<fieldset data-field="${name}"><legend>${escape(labels.question)}</legend>
    <div class="tool-options">${values.map(value => `<label><input type="radio" name="${name}" value="${value}" required aria-describedby="${name}-error"><span>${escape(labels[value])}</span></label>`).join("")}</div>
    <p class="tool-error" id="${name}-error" hidden>${escape(required)}</p></fieldset>`;
}

function numberField(name, label, hint, error, example) {
  return `<div class="tool-number" data-field="${name}">
    <label for="${name}">${escape(label)}</label><p id="${name}-hint">${escape(hint)}</p>
    <input id="${name}" name="${name}" type="text" inputmode="decimal" required maxlength="16" placeholder="${example}" aria-describedby="${name}-hint ${name}-error">
    <p class="tool-error" id="${name}-error" hidden>${escape(error)}</p></div>`;
}

function toolDetail(lang, key, articles) {
  const common = copy[lang], c = common[key], spec = tools[key], t = locales[lang];
  const isLight = key === "light";
  const fields = isLight
    ? numberField("ppfd", c.ppfd, c.ppfdHint, c.ppfdError, "150") + numberField("hours", c.hours, c.hoursHint, c.hoursError, "12")
    : Object.entries(spec.fields).map(([name, values]) => choiceField(name, values, c[name], common.required)).join("");
  const reference = isLight
    ? `<div class="tool-example"><strong>${escape(common.example)}</strong><p>${escape(c.example)}</p></div>`
    : `<details class="tool-reference"><summary>${escape(common.compare)}</summary><dl>${Object.entries(c.results).map(([id, [title, advice]]) => `<div data-outcome="${id}"><dt>${escape(title)}</dt><dd>${escape(advice)}</dd></div>`).join("")}</dl></details>`;
  const guides = spec.guides.map(slug => articles.find(article => article.slug === slug));
  return `<div class="wrap care-tools tool-${key}">
    <nav class="breadcrumbs" aria-label="${escape(t.home)}"><a href="${prefix(lang)}">lilora</a><span>/</span><a href="${pathFor(lang)}">${escape(t.tools)}</a></nav>
    <header class="tool-heading"><div><h1>${escape(c.heading)}</h1><p>${escape(c.description)}</p></div>${fieldImage(spec.image, lang, "toolThumb")}</header>
    <div class="tool-workspace">
      <section class="tool-panel" aria-labelledby="tool-form-title" data-care-tool="${key}">
        <h2 id="tool-form-title">${escape(isLight ? common.measurements : common.observations)}</h2>
        <noscript><p data-tool-fallback>${escape(common.fallback)} <a href="#tool-method">${escape(c.methodTitle)}</a></p></noscript>
        <form><fieldset class="tool-controls" aria-labelledby="tool-form-title" disabled>${fields}<div class="tool-actions"><button class="button tool-submit" type="submit">${escape(c.action)} ${arrow}</button>${isLight ? `<button class="tool-demo" type="button" data-fill-example>${escape(c.tryExample)}</button>` : ""}</div></fieldset></form>
        <div class="tool-result" hidden><p class="tool-result-label">${escape(isLight ? c.resultLabel : common.result)}</p>
          <h3 tabindex="-1"></h3><p data-advice>${isLight ? escape(c.resultNote) : ""}</p></div>
      </section>
      <section class="tool-method" id="tool-method"><h2>${escape(c.methodTitle)}</h2><p>${escape(c.method)}</p>${reference}
        <h3>${escape(t.sources)}</h3><ul>${spec.sources.map(([title, url]) => `<li><a href="${url}">${escape(title)}</a></li>`).join("")}</ul>
      </section>
    </div>
    <section class="tool-more"><h2>${escape(t.related)}</h2><ul>${guides.map(a => `<li><a href="${articlePath(a, lang)}">${escape(a[lang].title)} ${arrow}</a></li>`).join("")}</ul></section>
    <script src="/assets/care-tools.js" defer></script>
  </div>`;
}

export function renderCareTools(render, breadcrumbs, articles) {
  for (const lang of languages) {
    const c = copy[lang], t = locales[lang];
    for (const key of [null, ...Object.keys(tools)]) {
      const spec = tools[key], entry = key ? c[key] : c.hub;
      const path = pathFor(lang, key);
      const pageImage = fieldImagePath(spec?.image || "care-bench");
      const entity = {
        "@context": "https://schema.org", "@type": key ? "WebApplication" : "CollectionPage",
        name: entry.title, description: entry.description, url: origin + path, inLanguage: htmlLang(lang), publisher: organization,
      };
      if (key) Object.assign(entity, {
        applicationCategory: "LifestyleApplication", operatingSystem: "Any", isAccessibleForFree: true,
        citation: spec.sources.map(([, url]) => url),
      });
      else entity.mainEntity = {
        "@type": "ItemList",
        itemListElement: Object.keys(tools).map((id, index) => ({
          "@type": "ListItem", position: index + 1, name: c[id].title, url: origin + pathFor(lang, id),
        })),
      };
      render({
        lang, path, title: entry.title, description: entry.description, images: [origin + pageImage],
        alternates: Object.fromEntries(languages.map(l => [l, pathFor(l, key)])),
        schema: [entity, breadcrumbs([[t.home, prefix(lang)], [c.hub.title, pathFor(lang)], ...(key ? [[entry.title, path]] : [])])],
        sources: [`pages/tools/${lang}.json`, "scripts/care-tools.mjs", "scripts/field-images.mjs", "assets/care-tools.css", "content/field-images.json", pageImage.slice(1), ...(key ? ["assets/care-tools.js"] : [])],
        stylesheet: "/assets/care-tools.css", showMobileDownload: false,
        body: key ? toolDetail(lang, key, articles) : toolHub(lang),
      });
    }
  }
}
