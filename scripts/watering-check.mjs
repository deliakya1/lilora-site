import { readFileSync } from "node:fs";
import { appStoreBadge } from "./app-store.mjs";
import { escape, locales, prefix } from "./layout.mjs";

export const wateringCheckCopyPath = "content/articles/watering-houseplants/watering-check.json";
const copy = JSON.parse(readFileSync(wateringCheckCopyPath, "utf8"));

export const wateringCheckTitle = (language) => copy[language].title;

const field = (name, { question, hint, options }) => `<fieldset class="watering-check-question">
  <legend>${escape(question)}</legend>${hint ? `\n  <p id="watering-check-${name}-hint">${escape(hint)}</p>` : ""}
  <div class="watering-check-options">
    ${Object.entries(options).map(([value, label]) => `<label><input type="radio" name="${name}" value="${value}" required${hint ? ` aria-describedby="watering-check-${name}-hint"` : ""}><span>${escape(label)}</span></label>`).join("\n    ")}
  </div>
</fieldset>`;

export function wateringCheck(language) {
  const t = copy[language];
  const base = prefix(language);
  const outcomes = Object.entries(t.outcomes).map(([value, { title, description }]) => `<div data-watering-check-outcome="${value}" hidden>
    <h3 tabindex="-1">${escape(title)}</h3>
    <p>${escape(description)}</p>
  </div>`).join("\n  ");
  return `<section class="watering-check" id="watering-check" aria-labelledby="watering-check-title" data-watering-check>
    <link rel="stylesheet" href="/assets/watering-check.css">
    <h2 id="watering-check-title">${escape(t.title)}</h2>
    <p>${escape(t.intro)}</p>
    <p data-watering-check-fallback>${escape(t.fallback)}</p>
    <form data-watering-check-form hidden>
      ${field("moisture", t.moisture)}
      ${field("preference", t.preference)}
      ${field("drainage", t.drainage)}
      <button class="button" type="submit">${escape(t.submit)}</button>
    </form>
    <div class="watering-check-result" data-watering-check-results hidden>
      ${outcomes}
      <div class="watering-check-handoff">
        <p>${escape(t.record)}</p>
        <div>
          ${appStoreBadge(language, locales[language], "watering-check")}
          <a href="${base}plant-watering-reminder/" data-watering-check-reminder>${escape(t.reminderLink)}</a>
        </div>
      </div>
    </div>
    <script defer src="/assets/watering-check.js"></script>
  </section>`;
}
