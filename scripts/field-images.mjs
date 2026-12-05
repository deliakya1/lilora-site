import { readFileSync } from "node:fs";
import { escape, prefix } from "./layout.mjs";

const descriptions = JSON.parse(readFileSync("content/field-images.json", "utf8"));
const widths = [360, 720, 1200];
const sizes = {
  lead: "(min-width: 1280px) 600px, (min-width: 800px) 48vw, calc(100vw - 40px)",
  card: "(min-width: 1100px) 372px, (min-width: 641px) 44vw, calc(100vw - 40px)",
  mini: "(max-width: 640px) 96px, 120px",
  document: "(min-width: 800px) 360px, (min-width: 641px) 32vw, calc(100vw - 40px)",
  compact: "(min-width: 641px) 240px, 112px",
  toolThumb: "(max-width: 640px) 82px, (min-width: 1200px) 392px, 34vw",
  toolCard: "(max-width: 640px) 28vw, (min-width: 1200px) 375px, 30vw",
};

export const fieldImagePath = (key, width = 1200) => `/assets/images/field/${key}-${width}.webp`;

export function fieldImage(key, lang, placement, decorative = false) {
  const description = descriptions[lang][key];
  if (!description || !sizes[placement]) throw new Error(`Unknown field image or placement: ${key}/${lang}/${placement}`);
  const candidates = widths.map((width) => `${fieldImagePath(key, width)} ${width}w`).join(", ");
  const loading = ["mini", "card", "toolCard"].includes(placement) ? 'loading="lazy" decoding="async"' : 'fetchpriority="high"';
  const alternative = decorative ? 'alt="" aria-hidden="true"' : `alt="${escape(description)}"`;
  return `<img src="${fieldImagePath(key)}" srcset="${candidates}" sizes="${sizes[placement]}" width="1200" height="800" ${alternative} ${loading}>`;
}

export function fieldFigure(key, lang, placement = "lead") {
  return `<figure class="field-figure">${fieldImage(key, lang, placement)}<figcaption><a href="${prefix(lang)}editorial/#imagery">${escape(descriptions[lang].credit)}</a></figcaption></figure>`;
}
