import { readFileSync } from "node:fs";
import { appStoreBadge } from "./app-store.mjs";
import { escape, locales, prefix } from "./layout.mjs";
import { finderCopy, finderPath } from "./plant-finder.mjs";

export const lightCheckCopyPath = "content/articles/indoor-plant-light-guide/light-check.json";
export const lightCheckImage = "/assets/images/guides/light-check-window.webp";
const copy = JSON.parse(readFileSync(lightCheckCopyPath, "utf8"));
const optionGroup = (name, [question, options]) => `<fieldset class="light-check-question">
    <legend>${escape(question)}</legend>
    <div class="light-check-choices">
      ${Object.entries(options).map(([value, label]) =>
        `<label><input type="radio" name="${name}" value="${value}" required><span>${escape(label)}</span></label>`
      ).join("\n      ")}
    </div>
  </fieldset>`;

export const lightCheckTitle = (language) => copy[language].title;

export function lightCheck(language) {
  const t = copy[language];
  const loc = locales[language];
  const [alt, credit, creditLink] = t.image;
  const finder = finderPath(language);
  const observe = `<a href="#section-2">${escape(t.observe)}</a>`;
  const grow = `<a href="${prefix(language)}blog/grow-lights-for-houseplants/">${escape(t.grow)}</a>`;
  const nextSteps = {
    bright: `<a href="${finder}#light=bright" data-light-check-finder>${escape(t.find)}</a>`,
    medium: `<a href="${finder}#light=medium" data-light-check-finder>${escape(t.find)}</a>`,
    low: `<a href="${finder}#light=low" data-light-check-finder>${escape(t.find)}</a>`,
    brief: observe,
    dark: grow,
    unsure: observe,
  };
  const outcomes = Object.entries(t.outcomes).map(([value, [title, description]]) => `<div data-light-check-outcome="${value}" hidden>
      <h3 tabindex="-1">${escape(title)}</h3>
      <p>${escape(description)}</p>
      ${nextSteps[value]}
    </div>`).join("\n        ");
  return `<section class="light-check" id="light-check" aria-labelledby="light-check-title" data-light-check>
      <link rel="stylesheet" href="/assets/light-check.css">
      <div class="light-check-intro">
        <div>
          <h2 id="light-check-title">${escape(t.title)}</h2>
          <p>${escape(t.intro)}</p>
        </div>
        <figure>
          <img src="${lightCheckImage}" width="1200" height="800" alt="${escape(alt)}" loading="lazy" decoding="async">
          <figcaption>${escape(credit)} <a href="${prefix(language)}editorial/#imagery">${escape(creditLink)}</a></figcaption>
        </figure>
      </div>
      <div class="light-check-fallback" data-light-check-fallback>
        <p>${escape(t.fallback)}</p>
        <ul>
          <li>${observe}</li>
          <li><a href="${finder}">${escape(finderCopy[language].title)}</a></li>
        </ul>
      </div>
      <form data-light-check-form hidden>
        ${optionGroup("sun", t.sun)}
        ${optionGroup("daylight", t.daylight)}
        <button class="button" type="submit">${escape(t.submit)}</button>
      </form>
      <div class="light-check-results" data-light-check-results hidden>
        ${outcomes}
        <div class="light-check-record">
          <p>${escape(t.record)}</p>
          ${appStoreBadge(language, loc, "light-check")}
        </div>
      </div>
      <script defer src="/assets/light-check.js"></script>
    </section>`;
}
